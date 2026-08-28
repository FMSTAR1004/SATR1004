/**
 * 스타대학 데이터센터 — 통합 서버 (Node 18+)
 *
 * 기능:
 *  1. 정적 파일 서빙 (HTTP/1.1 + 캐싱 헤더 최적화 + gzip/brotli 압축)
 *  2. POST /api/aibot            → Groq Chat Completions 프록시
 *  3. GET  /api/health           → 헬스체크
 *
 * 압축:
 *  - js/css/html/json/svg 등 텍스트 계열만 압축 대상 (이미지/폰트/wasm은 원본 스트리밍)
 *  - Accept-Encoding에 따라 br(우선) → gzip → 무압축 순으로 협상
 *  - 압축 결과는 파일별로 메모리에 캐싱, 파일 mtime/size가 바뀔 때만 재계산
 *    (재배포 시 dist/ 파일명 자체가 해시로 바뀌므로 자동으로 새로 계산됨)
 *
 * 캐싱 전략:
 *  - dist/js/chunk-*.js, dist/js/lazy-*.js
 *      : Cache-Control: public, max-age=31536000, immutable
 *        (빌드 시 내용이 바뀌면 파일명이 달라지므로 1년 캐시)
 *  - js/*.js?v=xxxxx  (원본 소스, 버전 쿼리스트링 포함)
 *      : Cache-Control: public, max-age=31536000, immutable
 *  - css/*.css?v=xxxxx
 *      : Cache-Control: public, max-age=31536000, immutable
 *  - index.html / index.dist.html
 *      : Cache-Control: no-cache  (항상 최신 확인)
 *  - *.json (데이터 파일)
 *      : Cache-Control: public, max-age=60  (1분)
 *  - 기타
 *      : Cache-Control: public, max-age=3600  (1시간)
 *
 * HTTP/2:
 *  TLS 인증서가 있으면 HTTP/2로 자동 업그레이드.
 *  인증서 없으면 HTTP/1.1로 폴백 (개발 환경).
 *  인증서 경로: SSL_CERT, SSL_KEY 환경변수로 지정.
 *  mkcert 로컬 인증서 예시:
 *    mkcert localhost && SSL_CERT=localhost.pem SSL_KEY=localhost-key.pem node server.js
 *
 * 실행:
 *   node server.js                   # HTTP/1.1, 포트 8005
 *   PORT=3000 node server.js         # 포트 변경
 *   SSL_CERT=cert.pem SSL_KEY=key.pem node server.js  # HTTP/2
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');
const { URL } = require('url');

const brotliCompress = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

// ─────────────────────────────────────────
// 환경 변수
// ─────────────────────────────────────────
const PORT         = Number(process.env.PORT || 8005);
const GROQ_API_KEY = (process.env.GROQ_API_KEY || '').trim();
const MAX_BODY     = Number(process.env.MAX_BODY_BYTES || 1_000_000);
const GROQ_TIMEOUT = Number(process.env.GROQ_TIMEOUT_MS || 15_000);
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean);
const SSL_CERT     = process.env.SSL_CERT || '';
const SSL_KEY      = process.env.SSL_KEY  || '';
const ROOT         = __dirname;  // 정적 파일 루트

// ─────────────────────────────────────────
// MIME 타입
// ─────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.webp': 'image/webp',
  '.txt':  'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function getMime(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

// ─────────────────────────────────────────
// 압축 (gzip / brotli)
//
// Node 기본 http는 자동 압축이 없어서, 지금까지 dist/js/chunk-*.js(수 MB)가
// 무압축 그대로 나가고 있었다. 텍스트 계열(js/css/html/json/svg)만 압축
// 대상으로 삼고, 이미 압축된 바이너리(이미지/폰트/wasm)는 그대로 스트리밍한다.
//
// 매 요청마다 압축하면 CPU 낭비이므로, 파일별로 압축 결과를 메모리에
// 캐싱해두고 mtime이 바뀔 때만(=재배포 시에만) 다시 계산한다.
// (빌드 산출물인 dist/js/*.js, dist/css/*.css처럼 내용이 자주 안 바뀌는
//  파일에겐 사실상 "빌드 시 1회 압축"과 같은 효과.)
// ─────────────────────────────────────────
const COMPRESSIBLE_EXT = new Set([
  '.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.webmanifest',
]);

function isCompressible(filePath) {
  return COMPRESSIBLE_EXT.has(path.extname(filePath).toLowerCase());
}

// filePath → { mtimeMs, size, buffers: { br?: Buffer|Promise, gzip?: Buffer|Promise } }
//
// ⚠️ *Sync 계열(zlib.brotliCompressSync 등)은 절대 쓰지 않는다.
// 실측 결과 chunk-core.js(2.4MB) brotli 품질11 압축에 4초가 걸리는데,
// Node는 싱글 스레드라 그 4초 동안 이벤트 루프가 완전히 멈춰서
// 재배포 직후 첫 요청 하나가 다른 모든 사용자의 요청(API 포함)을 4초간 블로킹한다.
// 비동기 zlib.brotliCompress/gzip은 libuv 스레드풀에서 돌기 때문에
// 메인 이벤트 루프를 막지 않는다.
const compressCache = new Map();

async function getCompressedBuffer(filePath, stat, encoding) {
  let entry = compressCache.get(filePath);
  if (!entry || entry.mtimeMs !== stat.mtimeMs || entry.size !== stat.size) {
    entry = { mtimeMs: stat.mtimeMs, size: stat.size, buffers: {} };
    compressCache.set(filePath, entry);
  }

  // 이미 계산됐거나(Buffer), 계산 중(Promise)이면 그걸 그대로 재사용
  // → 같은 파일에 요청이 몰려도 중복 압축 안 함
  if (entry.buffers[encoding]) return entry.buffers[encoding];

  const job = (async () => {
    const raw = await fs.promises.readFile(filePath);
    if (encoding === 'br') {
      return brotliCompress(raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
        },
      });
    }
    return gzip(raw, { level: zlib.constants.Z_BEST_COMPRESSION });
  })();

  entry.buffers[encoding] = job;
  try {
    const out = await job;
    entry.buffers[encoding] = out; // Promise → Buffer로 교체 (다음부턴 즉시 반환)
    return out;
  } catch (e) {
    delete entry.buffers[encoding]; // 실패 시 캐시에서 제거, 다음 요청에서 재시도
    throw e;
  }
}

// 서버 기동 후 백그라운드에서 dist/ 산출물을 미리 압축해둔다.
// (재배포 직후 "첫 실사용자"가 4초짜리 압축 지연을 떠안지 않도록 하기 위함.
//  이미 계산 중이면 getCompressedBuffer가 알아서 중복 압축을 막아준다.)
async function warmCompressCache() {
  const dirs = ['dist/js', 'dist/css'];
  const jobs = [];
  for (const dir of dirs) {
    const full = path.join(ROOT, dir);
    let names;
    try { names = await fs.promises.readdir(full); } catch { continue; }
    for (const name of names) {
      const filePath = path.join(full, name);
      if (!isCompressible(filePath)) continue;
      jobs.push((async () => {
        try {
          const stat = await fs.promises.stat(filePath);
          // gzip/br을 파일 간에도 병렬로 돌린다 (libuv 스레드풀 기본 4개 활용).
          // 순차 처리 시 chunk 5개 + css까지 총 15~20초 걸리던 걸 단축.
          await Promise.all([
            getCompressedBuffer(filePath, stat, 'gzip'),
            getCompressedBuffer(filePath, stat, 'br'),
          ]);
        } catch (e) {
          console.warn(`  ⚠️  압축 예열 실패: ${dir}/${path.basename(filePath)} — ${e.message}`);
        }
      })());
    }
  }
  await Promise.all(jobs);
  console.log('🔥 dist/ 압축 캐시 예열 완료');
}

// Accept-Encoding 헤더를 보고 브라우저가 지원하는 최선의 인코딩 선택
// (브라우저 지원률: br > gzip 순으로 우선)
function negotiateEncoding(req) {
  const ae = String(req.headers['accept-encoding'] || '');
  if (/\bbr\b/.test(ae)) return 'br';
  if (/\bgzip\b/.test(ae)) return 'gzip';
  return null;
}

// ─────────────────────────────────────────
// 캐싱 헤더 결정
// ─────────────────────────────────────────
function getCacheControl(urlPath) {
  const p = urlPath.split('?')[0];  // 쿼리스트링 제거

  // HTML — 항상 재검증 (새 배포 즉시 반영)
  if (p.endsWith('.html') || p === '/') {
    return 'no-cache';
  }

  // 번들 청크 (dist/js/) — 1년 캐시 + immutable
  // 내용 변경 시 build.mjs가 파일을 새로 생성하므로 안전
  if (p.startsWith('/dist/js/')) {
    return 'public, max-age=31536000, immutable';
  }

  // 버전 쿼리스트링 포함 JS/CSS — 1년 캐시 + immutable
  // ?v=20260629-split 같은 패턴이 있으면 내용 불변으로 간주
  if (/\?v=/.test(urlPath) && (p.endsWith('.js') || p.endsWith('.css'))) {
    return 'public, max-age=31536000, immutable';
  }

  // JSON 데이터 — 짧은 캐시 (1분)
  if (p.endsWith('.json')) {
    return 'public, max-age=60, must-revalidate';
  }

  // 폰트 — 1년
  if (['.woff','.woff2','.ttf'].some(e => p.endsWith(e))) {
    return 'public, max-age=31536000, immutable';
  }

  // 이미지 — 1주일
  if (['.png','.jpg','.jpeg','.gif','.svg','.webp','.ico'].some(e => p.endsWith(e))) {
    return 'public, max-age=604800';
  }

  // 기타 JS/CSS (버전 없음) — 1시간
  if (p.endsWith('.js') || p.endsWith('.css')) {
    return 'public, max-age=3600';
  }

  // 기타
  return 'public, max-age=3600';
}

// ─────────────────────────────────────────
// 정적 파일 서빙
// ─────────────────────────────────────────
async function serveStatic(req, res, urlPath) {
  // 경로 순회 공격 방어
  const cleanPath = path.normalize(urlPath.split('?')[0]);
  if (cleanPath.includes('..')) {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  // / → index.dist.html 우선, 없으면 index.html
  let filePath;
  if (cleanPath === '/' || cleanPath === '') {
    const distHtml = path.join(ROOT, 'index.dist.html');
    filePath = fs.existsSync(distHtml)
      ? distHtml
      : path.join(ROOT, 'index.html');
  } else {
    filePath = path.join(ROOT, cleanPath);
  }

  // 디렉터리 접근 차단
  try {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }
  } catch {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const cacheControl = getCacheControl(urlPath);
  const mime = getMime(filePath);

  // ETag (파일 수정시각 기반 간이 ETag, 압축 여부와 무관하게 원본 기준)
  const stat = fs.statSync(filePath);
  const etag = `"${stat.size}-${stat.mtimeMs.toFixed(0)}"`;

  // 압축 대상 여부 + 클라이언트 지원 인코딩 결정
  const compressible = isCompressible(filePath);
  const encoding = compressible ? negotiateEncoding(req) : null;

  // 조건부 요청 처리 (304 Not Modified)
  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', cacheControl);
    if (compressible) res.setHeader('Vary', 'Accept-Encoding');
    res.end();
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('ETag', etag);

  // 보안 헤더
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  if (compressible) {
    // 캐시(프록시/CDN 포함)가 Accept-Encoding별로 다른 버전을 따로 캐싱하도록
    res.setHeader('Vary', 'Accept-Encoding');
  }

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  if (encoding) {
    // 압축 버전 서빙 (첫 요청 시 압축 후 메모리 캐싱, 이후 재사용)
    let buf;
    try {
      buf = await getCompressedBuffer(filePath, stat, encoding);
    } catch (e) {
      // 압축 실패 시 무압축 폴백
      buf = null;
    }
    if (buf) {
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Content-Length', buf.length);
      res.end(buf);
      return;
    }
  }

  // 압축 미지원/실패 시 원본 스트리밍
  res.setHeader('Content-Length', stat.size);
  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
  stream.on('error', () => {
    try { res.statusCode = 500; res.end('Internal Server Error'); } catch {}
  });
}

// ─────────────────────────────────────────
// CORS 헤더
// ─────────────────────────────────────────
function setCors(req, res) {
  const origin = req.headers.origin ? String(req.headers.origin) : '';
  if (CORS_ORIGINS.length) {
    if (origin && CORS_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS, HEAD');
}

// ─────────────────────────────────────────
// JSON 바디 파싱
// ─────────────────────────────────────────
function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '', bytes = 0;
    req.on('data', c => {
      bytes += c.length || 0;
      if (bytes > MAX_BODY) {
        const e = Object.assign(new Error('Payload too large'), { statusCode: 413 });
        try { req.destroy(); } catch {}
        reject(e); return;
      }
      body += c;
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 })); }
    });
    req.on('error', reject);
  });
}

// ─────────────────────────────────────────
// Groq API 프록시
// ─────────────────────────────────────────
async function groqChat(messages) {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY가 설정되어 있지 않습니다.');
  const ctrl = new AbortController();
  const t = setTimeout(() => { try { ctrl.abort(); } catch {} }, GROQ_TIMEOUT);
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_API_KEY}` },
    body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, temperature: 0.2, max_tokens: 700 }),
    signal: ctrl.signal,
  }).finally(() => clearTimeout(t));
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.error?.message || j.error || j.message)) || `HTTP ${r.status}`);
  return j?.choices?.[0]?.message?.content || '';
}

// ─────────────────────────────────────────
// 요청 핸들러 (HTTP/1.1 & HTTP/2 공용)
// ─────────────────────────────────────────
async function handleRequest(req, res) {
  try {
    const rawUrl = req.url || '/';
    const u = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);

    setCors(req, res);
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }

    // ── API 라우트 ──────────────────────────
    if (req.method === 'POST' && u.pathname === '/api/aibot') {
      const ct = String(req.headers['content-type'] || '');
      if (ct && !ct.includes('application/json')) {
        res.statusCode = 415; res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Content-Type must be application/json' })); return;
      }
      const body = await readJson(req);
      const messages = Array.isArray(body.messages) ? body.messages : [];
      if (!messages.length) {
        res.statusCode = 400; res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'messages가 비어있습니다.' })); return;
      }
      const text = await groqChat(messages);
      res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ text })); return;
    }

    if (req.method === 'GET' && u.pathname === '/api/health') {
      res.statusCode = 200; res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, http2: !!req.stream })); return;
    }

    // ── 정적 파일 ───────────────────────────
    if (req.method === 'GET' || req.method === 'HEAD') {
      await serveStatic(req, res, u.pathname + u.search);
      return;
    }

    res.statusCode = 405; res.end('Method Not Allowed');
  } catch (e) {
    const code = Number(e?.statusCode) || 500;
    try {
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: String(e?.message || e) }));
    } catch {}
  }
}

// ─────────────────────────────────────────
// 서버 기동 (HTTP/2 or HTTP/1.1 자동 선택)
// ─────────────────────────────────────────
function startServer() {
  if (SSL_CERT && SSL_KEY) {
    // HTTP/2 (TLS 필수)
    const http2 = require('http2');
    let cert, key;
    try {
      cert = fs.readFileSync(SSL_CERT);
      key  = fs.readFileSync(SSL_KEY);
    } catch (e) {
      console.error(`[server] SSL 인증서 로드 실패: ${e.message}`);
      console.error('  → HTTP/1.1 모드로 폴백합니다.');
      return startHttp1();
    }

    const server = http2.createSecureServer(
      {
        cert, key,
        allowHTTP1: true,  // HTTP/1.1 클라이언트도 수용
        settings: {
          // HTTP/2 서버 푸시 대신 Early Hints 권장 (푸시는 Chrome에서 제거됨)
          headerTableSize: 4096,
          enablePush: false,
        },
      },
      handleRequest
    );

    server.on('error', e => console.error('[server] HTTP/2 오류:', e));
    server.listen(PORT, () => {
      console.log(`✅ [server] HTTP/2 (TLS) — https://localhost:${PORT}`);
      printCacheInfo();
      warmCompressCache();
    });
  } else {
    startHttp1();
  }
}

function startHttp1() {
  const http = require('http');
  const server = http.createServer(handleRequest);
  server.on('error', e => console.error('[server] 오류:', e));
  server.listen(PORT, () => {
    console.log(`✅ [server] HTTP/1.1 — http://localhost:${PORT}`);
    console.log('   💡 HTTP/2 사용하려면: SSL_CERT=cert.pem SSL_KEY=key.pem node server.js');
    console.log('      (mkcert localhost 로 로컬 인증서 생성 가능)');
    printCacheInfo();
    warmCompressCache();
  });
}

function printCacheInfo() {
  console.log('\n📦 캐싱 전략:');
  console.log('   index.html      → no-cache (항상 최신 확인)');
  console.log('   dist/js/*.js    → 1년 + immutable (번들 청크)');
  console.log('   js/*.js?v=...   → 1년 + immutable (버전 쿼리)');
  console.log('   css/*.css?v=... → 1년 + immutable (버전 쿼리)');
  console.log('   *.json          → 1분 (데이터 파일)');
  console.log('   기타            → 1시간');
  console.log('\n   ETag + 304 Not Modified 지원 ✓');
  console.log('   gzip/brotli 압축 (js/css/html/json/svg) ✓');
}

startServer();
