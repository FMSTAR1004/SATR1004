/* ══════════════════════════════════════════════════════════════
   프로리그 대회 - 🎮 일반 탭
   - 조별리그(그룹)와 무관하게, 이 대회 소속으로 자유롭게 1:1 경기를 기록.
   - tn.normalMatches = [{_id, a, b, winner, d, map}]
   - 저장 시 applyGameResult(...,'프로리그대회')를 그대로 재사용해서, 스트리머
     상세 팝업의 대전기록 탭 · 스트리머 리포트 · 대전기록 탭의 "프로리그 대회"
     섹션 등 기존에 '프로리그대회' 모드를 읽는 모든 화면에 자동으로 반영된다
     (조별리그/대진표 경기와 동일한 파이프라인을 타므로 별도 연동 작업 불필요).
   ══════════════════════════════════════════════════════════════ */

let proCompNormalState = { tnId: null, mi: null };

function _openProCompNormalShareCard(tnId, mi) {
  const tn = _findTourneyById(tnId);
  if (!tn) return;
  const m = (tn.normalMatches||[])[mi];
  if (!m || !m.winner) return;
  const aWin = m.winner === 'A';
  const shareObj = {
    a: m.a || '', b: m.b || '',
    sa: aWin ? 1 : 0, sb: aWin ? 0 : 1,
    d: m.d || '', n: `${tn.name}`,
    _subLabel: '일반',
    sets: [{
      scoreA: aWin ? 1 : 0, scoreB: aWin ? 0 : 1,
      winner: m.winner,
      games: [{ playerA: m.a || '', playerB: m.b || '', winner: m.winner, map: m.map || '' }]
    }],
    _noUnivIcon: false, _usePlayerPhoto: true, _matchType: 'pro'
  };
  if (typeof window._openShareMatchObjCard === 'function') window._openShareMatchObjCard(shareObj);
}

let _pnmA = '', _pnmB = '', _pnmGames = [];

function proCompNormalMatches(tn) {
  if (!tn) return `<div style="padding:30px;text-align:center;color:var(--gray-l)">대회를 선택하세요.</div>`;
  if (!tn.normalMatches) tn.normalMatches = [];
  const all = tn.normalMatches;

  let h = `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">
    <div style="font-family:'Noto Sans KR',sans-serif;font-weight:900;font-size:var(--fs-md);color:var(--blue)">🏅 ${tn.name} <span style="font-size:var(--fs-sm);color:var(--gray-l);font-weight:800">(일반)</span></div>
    <span style="font-size:var(--fs-caption);color:var(--gray-l)">조별리그와 무관하게 자유롭게 기록하는 경기입니다 · 스트리머 전적/리포트에 그대로 반영됩니다</span>
  </div>`;

  // (요청사항) 끝장전과 동일한 입력 방식: A/B 스트리머를 먼저 고정하고, 그 둘 사이의
  // 게임을 여러 개 리스트로 추가해 한 번에 저장한다 (세션 단위 저장).
  if (isLoggedIn) {
    h += _pnmBuilderHTML(tn);
  }

  if (!all.length) {
    h += `<div style="padding:50px 20px;text-align:center;background:var(--surface);border-radius:12px;border:2px dashed var(--border2)">
      <div style="font-size:38px;margin-bottom:10px">🎮</div>
      <div style="font-size:var(--fs-md);font-weight:700;margin-bottom:6px">아직 일반 경기 기록이 없습니다</div>
      <div style="color:var(--gray-l)">위에서 스트리머를 선택해 경기를 추가해보세요</div>
    </div>`;
    return h;
  }

  const sorted = all.map((m, mi) => ({ m, mi })).sort((x, y) =>
    proCompSortDir === 'asc' ? (x.m.d || '').localeCompare(y.m.d || '') : (y.m.d || '').localeCompare(x.m.d || '')
  );

  sorted.forEach(({ m, mi }) => {
    const pa = players.find(p => p.name === m.a);
    const pb = players.find(p => p.name === m.b);
    const _gcByUniv = (name, p) => { const u = p && p.univ ? gc(p.univ) : ''; return (u && u !== '#6b7280') ? u : gc(name || ''); };
    const ca = _gcByUniv(m.a, pa), cb = _gcByUniv(m.b, pb);
    // (신규기능) 수동 세션 입력(_games[])이면 게임별 승수를 합산해 스코어로 보여준다.
    const _games = Array.isArray(m._games) ? m._games : null;
    const scoreA = _games ? _games.filter(g => g.winner === 'A').length : (m.winner === 'A' ? 1 : 0);
    const scoreB = _games ? _games.filter(g => g.winner === 'B').length : (m.winner === 'B' ? 1 : 0);
    const isDone = _games ? _games.length > 0 : !!m.winner;
    const aWin = isDone && scoreA > scoreB, bWin = isDone && scoreB > scoreA;
    const winnerVal = aWin ? 'A' : (bWin ? 'B' : '');
    const _detailPayload = encodeURIComponent(JSON.stringify({
      title: '프로리그 대회 일반',
      subtitle: `${tn.name || ''} · 일반`,
      p1: m.a, p2: m.b, p1Score: scoreA, p2Score: scoreB,
      winner: aWin ? m.a : (bWin ? m.b : ''), date: m.d || '', games: _games || [m]
    }));
    const _actions = [
      isDone ? { t: '🎴 공유카드', d: '공유용 카드 생성', kind: 'accent', on: () => _openProCompNormalShareCard(tn.id, mi) } : null,
      isLoggedIn ? { t: '✏️ 수정', d: '경기 결과 수정', kind: 'normal', on: () => proCompEditNormalMatch(tn.id, mi) } : null,
      isLoggedIn ? { t: '🗑️ 삭제', d: '경기 삭제', kind: 'danger', on: () => proCompDelNormalMatch(tn.id, mi) } : null
    ].filter(Boolean);
    const _menu = _actions.length ? _compActionMenuHTML(_actions) : '';
    h += _proCompH2HCardHTML({
      p1: m.a, p2: m.b, p1Col: ca, p2Col: cb,
      p1Score: scoreA, p2Score: scoreB,
      winner: winnerVal ? (winnerVal === 'A' ? m.a : m.b) : '',
      date: m.d || '', games: _games || [m],
      badges: [
        `<span style="font-size:var(--fs-caption);color:var(--gray-l)">${m.d ? m.d.slice(2).replace(/-/g, '/') : '미정'}</span>`,
        `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:99px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff">🎮 일반</span>`,
        _games && _games.length > 1 ? `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:99px;background:#f1f5f9;color:#475569">${_games.length}게임</span>` : '',
        !_games && m.map ? `<span style="font-size:var(--fs-caption);color:var(--gray-l)">🗺️ ${m.map}</span>` : '',
        !isDone ? `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:99px;background:#fff7ed;color:#c2410c">예정</span>` : ''
      ],
      detailOnClick: `window.openProCompRecordDetailPopup('${_detailPayload}')`,
      actionHtml: _menu
    });
  });
  return h;
}

/* ── 인라인 입력 빌더 (끝장전/중장전과 동일한 방식: A/B 고정 후 게임 여러 개 추가) ── */
function _pnmBuilderHTML(tn) {
  const pAObj = players.find(p => p.name === _pnmA) || {};
  const pBObj = players.find(p => p.name === _pnmB) || {};
  const aCol = gc(pAObj.univ) || '#2563eb', bCol = gc(pBObj.univ) || '#dc2626';
  let h = `<div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:14px;margin-bottom:14px">
    <div style="font-weight:700;font-size:var(--fs-base);margin-bottom:10px">🎮 일반 경기 추가</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start">
      <div style="flex:1;min-width:140px">
        <div style="font-size:var(--fs-caption);font-weight:700;color:${aCol};margin-bottom:4px">🔵 A 스트리머</div>
        ${_pnmA ? `<div style="display:flex;align-items:center;gap:6px;padding:8px;background:${aCol}18;border:2px solid ${aCol};border-radius:8px">
          ${getPlayerPhotoHTML(_pnmA,'28px')}<span style="font-weight:800;color:${aCol}">${_pnmA}</span>
          <span style="font-size:10px;color:var(--gray-l)">${pAObj.univ||''}</span>
          <button onclick="_pnmA='';_pnmGames=[];render()" style="margin-left:auto;background:none;border:none;color:#94a3b8;cursor:pointer;font-size:var(--fs-sm)">✕</button>
        </div>` : _matchPlayerPoolHTML('A', 'pnm')}
      </div>
      <div style="font-size:16px;font-weight:800;color:var(--gray-l);padding-top:20px">VS</div>
      <div style="flex:1;min-width:140px">
        <div style="font-size:var(--fs-caption);font-weight:700;color:${bCol};margin-bottom:4px">🔴 B 스트리머</div>
        ${_pnmB ? `<div style="display:flex;align-items:center;gap:6px;padding:8px;background:${bCol}18;border:2px solid ${bCol};border-radius:8px">
          ${getPlayerPhotoHTML(_pnmB,'28px')}<span style="font-weight:800;color:${bCol}">${_pnmB}</span>
          <span style="font-size:10px;color:var(--gray-l)">${pBObj.univ||''}</span>
          <button onclick="_pnmB='';_pnmGames=[];render()" style="margin-left:auto;background:none;border:none;color:#94a3b8;cursor:pointer;font-size:var(--fs-sm)">✕</button>
        </div>` : _matchPlayerPoolHTML('B', 'pnm')}
      </div>
      <div>
        <div style="font-size:var(--fs-caption);font-weight:700;color:var(--gray-l);margin-bottom:3px">📅 날짜</div>
        <input type="date" id="pnm-date" value="${new Date().toISOString().slice(0,10)}" style="width:140px">
      </div>
    </div>
    <div id="pnm-games" style="margin-top:10px"></div>
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;align-items:center">
      <button class="btn btn-b btn-sm" onclick="pnmAddGame()">+ 게임 추가</button>
      <button class="btn btn-p btn-sm" onclick="openPnmPasteModal('${tn.id}')">📋 자동인식</button>
      <button class="btn btn-g btn-sm" onclick="proCompNormalSessionSave('${tn.id}')">💾 저장</button>
    </div>
  </div>`;
  return h;
}

function pnmAddGame() {
  _pnmGames.push({ winner: '', map: '' });
  _pnmRender();
}

function _pnmRender() {
  const cont = document.getElementById('pnm-games');
  if (!cont) return;
  const a = _pnmA || 'A선수', b = _pnmB || 'B선수';
  cont.innerHTML = _pnmGames.map((g, i) => `
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--border)">
      <span style="font-size:var(--fs-caption);color:var(--gray-l);min-width:40px">${i+1}게임</span>
      <select onchange="_pnmGames[${i}].winner=this.value" style="flex:1;min-width:120px">
        <option value="">승자 선택</option>
        <option value="A"${g.winner==='A'?' selected':''}>🔵 ${a} 승</option>
        <option value="B"${g.winner==='B'?' selected':''}>🔴 ${b} 승</option>
      </select>
      <input type="text" value="${g.map||''}" placeholder="맵명" style="flex:1;min-width:80px;padding:4px 8px;border:1px solid var(--border2);border-radius:5px;font-size:var(--fs-sm)" oninput="_pnmGames[${i}].map=this.value">
      <button class="btn btn-r btn-xs" onclick="_pnmGames.splice(${i},1);_pnmRender()">×</button>
    </div>`).join('');
}

function proCompNormalSessionSave(tnId) {
  const tn = _findTourneyById(tnId);
  if (!tn) return;
  if (!_pnmA || !_pnmB) return alert('A, B 스트리머를 모두 선택하세요.');
  if (!_pnmGames.length) return alert('게임을 1개 이상 추가하세요.');
  if (_pnmGames.some(g => !g.winner)) return alert('모든 게임의 승자를 선택하세요.');
  const d = document.getElementById('pnm-date')?.value || new Date().toISOString().slice(0,10);
  if (!tn.normalMatches) tn.normalMatches = [];
  const mid = 'pcn_' + Date.now().toString(36) + Math.random().toString(36).slice(2,5);
  const games = _pnmGames.map(g => ({ ...g }));
  tn.normalMatches.push({ _id: mid, a: _pnmA, b: _pnmB, d, _games: games });
  games.forEach((g, idx) => {
    if (!g.winner) return;
    const win = g.winner === 'A' ? _pnmA : _pnmB;
    const lose = g.winner === 'A' ? _pnmB : _pnmA;
    applyGameResult(win, lose, d, g.map || '', `${mid}_s0_g${idx}`, '', '', '프로리그대회');
  });
  _pnmGames = []; _pnmA = ''; _pnmB = '';
  save(); render();
}

function proCompEditNormalMatch(tnId, mi) {
  const tn = _findTourneyById(tnId);
  if (!tn || !tn.normalMatches || !tn.normalMatches[mi]) return;
  proCompNormalState = { tnId, mi };
  _openProCompNormalModal(tn, tn.normalMatches[mi]);
}

/* ── 자동인식 전용 모달 (A/B 고정 없이 여러 명의 서로 다른 경기를 한 번에 붙여넣기) ── */
function openPnmPasteModal(tnId) {
  const tn = _findTourneyById(tnId);
  if (!tn) return;
  const modal = document.createElement('div');
  modal.id = 'proNormalMatchModal';
  modal.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:20px;box-sizing:border-box';
  modal.innerHTML = `<div style="background:var(--white);border-radius:var(--r2);padding:24px;width:460px;max-width:97vw;box-shadow:0 8px 40px rgba(0,0,0,.3);margin:auto">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
      <div style="font-weight:900;font-size:var(--fs-md)">🎮 일반 경기 자동인식</div>
      <button class="btn btn-w btn-sm" onclick="document.getElementById('proNormalMatchModal').remove()">✕ 닫기</button>
    </div>
    <details style="margin-bottom:12px">
      <summary style="font-size:12px;font-weight:700;color:#7c3aed;cursor:pointer;padding:6px 10px;background:#f5f3ff;border-radius:8px;border:1px solid #ddd6fe;list-style:none;display:flex;align-items:center;gap:5px">📌 사용법 보기</summary>
      <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:0 0 8px 8px;padding:10px 14px;font-size:12px;color:#5b21b6;line-height:1.9;margin-top:-1px">
        형식: <span style="font-family:monospace;background:#ede9fe;padding:1px 6px;border-radius:4px">홍길동 이순신 [맵]</span> (승자 패자 순, 맵은 선택)<br>
        <span style="font-family:monospace;background:#ede9fe;padding:1px 6px;border-radius:4px">홍길동🆚이순신 도미</span> 같은 형태도 인식됩니다<br>
        <b>한 줄 = 경기 1건</b>: 서로 다른 선수들의 여러 경기를 한 번에 붙여넣을 수 있고, 같은 두 선수가 여러 줄이어도 합치지 않고 각각 독립된 경기로 저장됩니다<br>
        <span style="color:#7c3aed;font-size:11px">💡 이름/맵 인식 실패 시 후보 버튼으로 직접 선택 · ⇄ 버튼으로 승패 교체 가능</span>
      </div>
    </details>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding:10px 12px;background:var(--surface);border:1px solid var(--border);border-radius:8px">
      <label style="font-size:12px;font-weight:700;color:var(--text2)">📅 날짜</label>
      <input type="date" id="pnm_paste_date" value="${new Date().toISOString().slice(0,10)}" style="border:1px solid var(--border2);border-radius:7px;padding:5px 10px;font-size:13px">
    </div>
    <div style="position:relative">
      <textarea id="pnm_auto_txt" placeholder="경기 결과 붙여넣기...&#10;예: 홍길동 이순신 도미&#10;&#10;여러 줄 = 여러 경기 (한 줄에 경기 1건)"
        style="width:100%;min-height:140px;font-size:13px;border:1.5px solid #ddd6fe;border-radius:10px;padding:12px 36px 12px 12px;resize:vertical;font-family:'Noto Sans KR',monospace;line-height:1.8;box-sizing:border-box"
        oninput="proCompNormalAutoPreview('${tn.id}')" onpaste="setTimeout(()=>proCompNormalAutoPreview('${tn.id}'),0)"></textarea>
      <button onclick="document.getElementById('pnm_auto_txt').value='';proCompNormalAutoPreview('${tn.id}')"
        style="position:absolute;top:8px;right:8px;background:var(--border2);border:none;border-radius:5px;width:22px;height:22px;font-size:13px;cursor:pointer;color:var(--text3);display:flex;align-items:center;justify-content:center">✕</button>
    </div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
      <span id="pnm_auto_badge" style="display:none;font-size:12px;font-weight:700;padding:3px 10px;border-radius:20px;background:#dcfce7;color:#16a34a;border:1px solid #bbf7d0"></span>
    </div>
    <div id="pnm_auto_preview" style="margin-top:8px"></div>
    <div id="pnm_auto_save" style="display:none;margin-top:10px">
      <button class="btn btn-g" style="width:100%" onclick="proCompNormalAutoApply('${tn.id}')">✅ 일반 경기로 저장</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

/* ── 기존 경기 수정 전용 모달 (단순 A/B/승자/날짜/맵 폼) ── */
function _openProCompNormalModal(tn, m) {
  const pList = (typeof players !== 'undefined' ? players : []).map(p => p.name).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ko'));
  const pOpts = (sel) => `<option value="">선수 선택</option>` + pList.map(n => `<option value="${n}"${sel === n ? ' selected' : ''}>${n}</option>`).join('');
  const modal = document.createElement('div');
  modal.id = 'proNormalMatchModal';
  modal.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:20px;box-sizing:border-box';
  modal.innerHTML = `<div style="background:var(--white);border-radius:var(--r2);padding:24px;width:340px;max-width:95vw;box-shadow:0 8px 40px rgba(0,0,0,.3);margin:auto">
    <div style="font-weight:900;font-size:var(--fs-md);margin-bottom:16px">🎮 일반 경기 수정</div>
    <div style="margin-bottom:10px">
      <label style="font-size:var(--fs-sm);font-weight:700;color:var(--text3)">A 선수</label>
      <select id="pnm_a" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);margin-top:4px;box-sizing:border-box">${pOpts(m ? m.a : '')}</select>
    </div>
    <div style="margin-bottom:10px">
      <label style="font-size:var(--fs-sm);font-weight:700;color:var(--text3)">B 선수</label>
      <select id="pnm_b" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);margin-top:4px;box-sizing:border-box">${pOpts(m ? m.b : '')}</select>
    </div>
    <div style="margin-bottom:10px">
      <label style="font-size:var(--fs-sm);font-weight:700;color:var(--text3)">날짜</label>
      <input id="pnm_d" type="date" value="${m ? (m.d || '') : new Date().toISOString().slice(0, 10)}" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);margin-top:4px;box-sizing:border-box">
    </div>
    <div style="margin-bottom:16px">
      <label style="font-size:var(--fs-sm);font-weight:700;color:var(--text3)">맵(선택)</label>
      <input id="pnm_map" value="${m ? (m.map || '') : ''}" placeholder="선택입력" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);margin-top:4px;box-sizing:border-box">
    </div>
    <div style="margin-bottom:16px">
      <label style="font-size:var(--fs-sm);font-weight:700;color:var(--text3)">승자 (확정 경기만 선택)</label>
      <div style="display:flex;gap:8px;margin-top:6px">
        <button id="pnm_winA" class="btn ${m && m.winner === 'A' ? 'btn-b' : 'btn-w'}" style="flex:1" onclick="document.getElementById('pnm_winA').className='btn btn-b';document.getElementById('pnm_winB').className='btn btn-w';document.getElementById('pnm_winNone').className='btn btn-w'">A 승</button>
        <button id="pnm_winB" class="btn ${m && m.winner === 'B' ? 'btn-b' : 'btn-w'}" style="flex:1" onclick="document.getElementById('pnm_winB').className='btn btn-b';document.getElementById('pnm_winA').className='btn btn-w';document.getElementById('pnm_winNone').className='btn btn-w'">B 승</button>
        <button id="pnm_winNone" class="btn ${!m || !m.winner ? 'btn-b' : 'btn-w'}" style="flex:1" onclick="document.getElementById('pnm_winNone').className='btn btn-b';document.getElementById('pnm_winA').className='btn btn-w';document.getElementById('pnm_winB').className='btn btn-w'">미정</button>
      </div>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-b" style="flex:1" onclick="proCompSaveNormalMatch()">확인</button>
      <button class="btn btn-w" style="flex:1" onclick="document.getElementById('proNormalMatchModal').remove()">취소</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

/* ── 자동 인식 (조별리그의 proCompAutoPreview/proCompAutoApply와 동일 로직, 그룹 없이 대회 단위) ── */
function proCompNormalAutoPreview(tnId) {
  const raw = (document.getElementById('pnm_auto_txt')||{}).value||'';
  const badge = document.getElementById('pnm_auto_badge');
  const previewEl = document.getElementById('pnm_auto_preview');
  const saveDiv = document.getElementById('pnm_auto_save');
  if (!previewEl) return;
  if (!raw.trim()) {
    previewEl.innerHTML = '';
    if (badge) badge.style.display = 'none';
    if (saveDiv) saveDiv.style.display = 'none';
    window._pcnAutoResults = null;
    return;
  }
  const lines = typeof splitPasteLines === 'function' ? splitPasteLines(raw) : raw.trim().split('\n');
  const results = [];
  const aliasMap = (()=>{ try{ return JSON.parse(localStorage.getItem('su_player_alias_map')||'{}')||{}; }catch(e){ return {}; } })();
  const nfc = (s)=> (s&&s.normalize) ? s.normalize('NFC') : String(s||'');
  const normKey = (s)=> nfc(String(s||'')).replace(/\s+/g,'').toLowerCase();
  const stripRace = (s)=> String(s||'').trim().replace(/\s*[TZPNtzpn]$/,'').trim();
  const resolveAlias = (name0)=>{
    const name = stripRace(name0);
    if(!name) return '';
    if(aliasMap && (name in aliasMap)) return String(aliasMap[name]||'') || name;
    const nk = normKey(name);
    for(const k in (aliasMap||{})){
      if(normKey(k)===nk) return String(aliasMap[k]||'') || name;
    }
    return name;
  };
  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (/^\[(?:승|패)\]/.test(trimmed)) return;
    if (/\((?:승|패)\)\s*\d+\s*[：:]\s*\d+\s*\((?:승|패)\)/.test(trimmed)) return;
    let lineForParse = line;
    let lineDate = '';
    try{
      const cols = String(line||'').split('\t').map(x=>x.trim());
      if(cols.length>=4 && /^\d{4}-\d{2}-\d{2}$/.test(cols[0]||'')){
        lineDate = cols[0]||'';
        const wn = cols[1]||'', ln = cols[2]||'', mp = cols[3]||'';
        lineForParse = `${wn} ${ln} ${mp}`.trim();
      }
    }catch(e){}
    const parsed = parsePasteLine(lineForParse);
    if (!parsed) return;
    const wn2 = resolveAlias(parsed.winName);
    const ln2 = resolveAlias(parsed.loseName);
    const wMatch = findPlayerByPartialName(wn2);
    const lMatch = findPlayerByPartialName(ln2);
    results.push({
      winName: wn2, loseName: ln2,
      map: parsed.map || '-',
      wPlayer: wMatch.player, lPlayer: lMatch.player,
      wCandidates: wMatch.candidates||[], lCandidates: lMatch.candidates||[],
      wSimilar: wMatch.similar||[], lSimilar: lMatch.similar||[],
      _lineDate: lineDate || ''
    });
  });
  const prev = window._pcnAutoResults;
  if (prev && prev.length === results.length) {
    results.forEach((r, i) => {
      const p = prev[i];
      if (!p || p.winName !== r.winName || p.loseName !== r.loseName) return;
      if (p.wPlayer && !r.wPlayer) { r.wPlayer = p.wPlayer; r.wCandidates = p.wCandidates; }
      if (p.lPlayer && !r.lPlayer) { r.lPlayer = p.lPlayer; r.lCandidates = p.lCandidates; }
      if (p.map && p.map !== '-') r.map = p.map;
    });
  }
  window._pcnAutoResults = results;
  _renderPcNormalAutoPreview(tnId);
}

function _renderPcNormalAutoPreview(tnId) {
  const results = window._pcnAutoResults || [];
  const badge = document.getElementById('pnm_auto_badge');
  const previewEl = document.getElementById('pnm_auto_preview');
  const saveDiv = document.getElementById('pnm_auto_save');
  if (!previewEl) return;
  const savable = results.filter(r => r.wPlayer && r.lPlayer);
  if (badge) {
    badge.style.display = results.length ? 'inline' : 'none';
    badge.textContent = `✅ ${savable.length}/${results.length}건 인식`;
    badge.style.background = savable.length === results.length ? '#dcfce7' : '#fef9c3';
    badge.style.color = savable.length === results.length ? '#16a34a' : '#b45309';
    badge.style.borderColor = savable.length === results.length ? '#bbf7d0' : '#fcd34d';
  }
  if (saveDiv) saveDiv.style.display = savable.length ? '' : 'none';
  if (!results.length) {
    previewEl.innerHTML = '<div style="font-size:var(--fs-caption);color:#dc2626;text-align:center;padding:8px">인식된 경기 없음</div>';
    return;
  }
  const allMaps = [...new Set([...maps.filter(m=>m&&m!=='-'), ...results.map(r=>r.map).filter(m=>m&&m!=='-')])].sort();
  const tId = JSON.stringify(tnId);
  const buildCell = (i, ok, ambig, player, rawName, cands, similar, role) => {
    if (ok) return `<button onclick="proCompNormalPcPick(${i},${JSON.stringify(role)},${JSON.stringify(player.name)},${tId})" style="font-size:var(--fs-sm);font-weight:900;color:${role==='w'?'#1d4ed8':'#991b1b'};background:${role==='w'?'#dbeafe':'#fee2e2'};border:1.5px solid ${role==='w'?'#93c5fd':'#fca5a5'};border-radius:7px;padding:2px 8px;cursor:pointer;white-space:nowrap">${player.name}</button>`;
    if (ambig) return `<div><span style="color:#b45309;font-size:10px;font-weight:700">${rawName}</span><div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:2px">${cands.map(c=>`<button onclick="proCompNormalPcPick(${i},${JSON.stringify(role)},${JSON.stringify(c.name)},${tId})" style="padding:2px 6px;border-radius:4px;border:1.5px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:10px;cursor:pointer">${c.name}</button>`).join('')}</div></div>`;
    return `<div><span style="color:#dc2626;font-size:var(--fs-caption);font-weight:700">${rawName||'?'}</span>${similar.length?`<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:2px">${similar.map(c=>`<button onclick="proCompNormalPcPick(${i},${JSON.stringify(role)},${JSON.stringify(c.name)},${tId})" style="padding:2px 6px;border-radius:4px;border:1.5px solid #c4b5fd;background:#faf5ff;color:#6d28d9;font-size:10px;cursor:pointer">${c.name}</button>`).join('')}</div>`:''}</div>`;
  };
  let h = `<div style="overflow-x:auto;border-radius:8px;border:1px solid var(--border)"><table style="width:100%;border-collapse:collapse;font-size:var(--fs-caption)">
    <thead><tr style="background:var(--surface)">
      <th style="padding:5px 8px;text-align:left;font-weight:700;color:var(--text3)">승자</th>
      <th style="padding:5px 3px;width:28px"></th>
      <th style="padding:5px 8px;text-align:left;font-weight:700;color:var(--text3)">패자</th>
      <th style="padding:5px 6px;text-align:left;font-weight:700;color:var(--text3)">맵</th>
      <th style="padding:5px 4px;width:28px"></th>
    </tr></thead><tbody>`;
  results.forEach((r, i) => {
    const wOk = !!r.wPlayer, lOk = !!r.lPlayer, ok = wOk && lOk;
    const wAmbig = !wOk && r.wCandidates.length > 1;
    const lAmbig = !lOk && r.lCandidates.length > 1;
    const wCell = buildCell(i, wOk, wAmbig, r.wPlayer, r.winName, r.wCandidates, r.wSimilar, 'w');
    const lCell = buildCell(i, lOk, lAmbig, r.lPlayer, r.loseName, r.lCandidates, r.lSimilar, 'l');
    const mapOpts = `<option value="-">-</option>` + allMaps.map(m=>`<option value="${m}" ${m===r.map?'selected':''}>${m}</option>`).join('') + `<option value="__c__">직접입력</option>`;
    const mapSel = `<select onchange="if(this.value==='__c__'){const v=prompt('맵 이름:');if(v){window._pcnAutoResults[${i}].map=v;_renderPcNormalAutoPreview(${tId})}}else{window._pcnAutoResults[${i}].map=this.value}" style="width:65px;border:1px solid var(--border2);border-radius:5px;padding:2px 3px;font-size:10px">${mapOpts}</select>`;
    const flipBtn = `<button onclick="proCompNormalPcFlip(${i},${tId})" title="승패 교체" style="padding:2px 5px;border-radius:4px;border:1px solid #ddd6fe;background:#f5f3ff;font-size:var(--fs-sm);cursor:pointer">⇄</button>`;
    const status = ok
      ? `<span style="background:#dcfce7;color:#16a34a;border:1px solid #bbf7d0;font-size:10px;font-weight:700;padding:1px 4px;border-radius:6px">✓</span>`
      : (wAmbig||lAmbig)
        ? `<span style="background:#fef9c3;color:#b45309;border:1px solid #fcd34d;font-size:10px;font-weight:700;padding:1px 4px;border-radius:6px">?</span>`
        : `<span style="background:#fee2e2;color:#dc2626;border:1px solid #fecaca;font-size:10px;font-weight:700;padding:1px 4px;border-radius:6px">✗</span>`;
    h += `<tr style="background:${ok?'#f8faff':(wAmbig||lAmbig)?'#fffbeb':'#fff8f8'};border-bottom:1px solid #f0f0f0">
      <td style="padding:5px 6px">${wCell}</td>
      <td style="padding:5px 3px;text-align:center">${flipBtn}</td>
      <td style="padding:5px 6px">${lCell}</td>
      <td style="padding:5px 5px">${mapSel}</td>
      <td style="padding:5px 4px;text-align:center">${status}</td>
    </tr>`;
  });
  h += `</tbody></table></div>`;
  previewEl.innerHTML = h;
}

function proCompNormalPcPick(i, role, name, tnId) {
  const r = (window._pcnAutoResults||[])[i];
  if (!r) return;
  const p = players.find(pl => pl.name === name);
  if (!p) return;
  if (role === 'w') { r.wPlayer = p; r.wCandidates = [p]; }
  else { r.lPlayer = p; r.lCandidates = [p]; }
  _renderPcNormalAutoPreview(tnId);
}

function proCompNormalPcFlip(i, tnId) {
  const r = (window._pcnAutoResults||[])[i];
  if (!r) return;
  [r.winName, r.loseName] = [r.loseName, r.winName];
  [r.wPlayer, r.lPlayer] = [r.lPlayer, r.wPlayer];
  [r.wCandidates, r.lCandidates] = [r.lCandidates, r.wCandidates];
  [r.wSimilar, r.lSimilar] = [r.lSimilar, r.wSimilar];
  _renderPcNormalAutoPreview(tnId);
}

// (요청사항) 같은 두 선수의 경기는 여러 줄이어도 매치 1건으로 합쳐서 저장 — 조별리그 자동인식과 동일
function proCompNormalAutoApply(tnId) {
  const tn = _findTourneyById(tnId);
  if (!tn) return;
  if (!tn.normalMatches) tn.normalMatches = [];
  const savable = (window._pcnAutoResults||[]).filter(r => r.wPlayer && r.lPlayer);
  if (!savable.length) return alert('저장 가능한 경기가 없습니다.');
  const defDate = (document.getElementById('pnm_paste_date')||{}).value || new Date().toISOString().slice(0,10);

  // (버그픽스) 이 탭은 "한 줄 = 경기 1건"이 원칙이라, 같은 두 선수의 경기가 여러 줄
  // 있어도(예: 다른 날짜/다른 맵) 합치지 않고 각 줄을 독립된 경기로 저장한다.
  // (조별리그 자동인식은 같은 대결의 여러 세트를 한 매치로 합치는 게 맞지만,
  // 일반 탭은 서로 다른 개별 경기를 기록하는 용도라 다르게 동작해야 한다.)
  let added = 0;
  savable.forEach(r => {
    const aName = r.wPlayer.name, bName = r.lPlayer.name;
    const mapVal = r.map && r.map !== '-' ? r.map : '';
    const dVal = (r._lineDate && /^\d{4}-\d{2}-\d{2}$/.test(r._lineDate)) ? r._lineDate : defDate;
    const mid = 'pcn_' + (Date.now()+added).toString(36) + Math.random().toString(36).slice(2,5);
    tn.normalMatches.push({ a: aName, b: bName, winner: 'A', d: dVal, map: mapVal, _id: mid });
    applyGameResult(aName, bName, dVal, mapVal, mid, '', '', '프로리그대회');
    added++;
  });
  save();
  const el = document.getElementById('proNormalMatchModal');
  if (el) el.remove();
  render();
  setTimeout(() => alert(`${added}건의 경기가 추가되었습니다.`), 100);
}

function proCompSaveNormalMatch() {
  const { tnId, mi } = proCompNormalState;
  const tn = _findTourneyById(tnId);
  if (!tn) return;
  if (!tn.normalMatches) tn.normalMatches = [];
  const aRaw = document.getElementById('pnm_a').value.trim();
  const bRaw = document.getElementById('pnm_b').value.trim();
  if (!aRaw || !bRaw || aRaw === bRaw) { alert('서로 다른 A, B 선수를 모두 선택하세요.'); return; }
  const aInfo = (typeof window.resolvePlayerName === 'function') ? window.resolvePlayerName(aRaw) : { name: aRaw };
  const bInfo = (typeof window.resolvePlayerName === 'function') ? window.resolvePlayerName(bRaw) : { name: bRaw };
  const aVal = aInfo.name || aRaw, bVal = bInfo.name || bRaw;
  const winA = document.getElementById('pnm_winA').classList.contains('btn-b');
  const winB = document.getElementById('pnm_winB').classList.contains('btn-b');
  const winVal = winA ? 'A' : winB ? 'B' : '';
  const dVal = document.getElementById('pnm_d').value;
  const mapVal = document.getElementById('pnm_map').value.trim();

  if (mi === -1) {
    const newMid = 'pcn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    tn.normalMatches.push({ _id: newMid, a: aVal, b: bVal, winner: winVal, d: dVal, map: mapVal });
    if (winVal) applyGameResult(winVal === 'A' ? aVal : bVal, winVal === 'A' ? bVal : aVal, dVal, mapVal, newMid, '', '', '프로리그대회');
  } else {
    const m = tn.normalMatches[mi];
    if (!m) return;
    if (!m._id) m._id = 'pcn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    if (m._id) _revertProMatch(m._id);
    m.a = aVal; m.b = bVal; m.d = dVal; m.map = mapVal; m.winner = winVal;
    if (winVal) applyGameResult(winVal === 'A' ? aVal : bVal, winVal === 'A' ? bVal : aVal, dVal, mapVal, m._id, '', '', '프로리그대회');
  }
  const el = document.getElementById('proNormalMatchModal');
  if (el) el.remove();
  save(); render();
}

function proCompDelNormalMatch(tnId, mi) {
  if (!confirm('경기를 삭제하시겠습니까?')) return;
  const tn = _findTourneyById(tnId);
  if (!tn || !tn.normalMatches || !tn.normalMatches[mi]) return;
  const m = tn.normalMatches[mi];
  // (버그픽스) 세션형(_games) 기록은 top-level winner가 없어서 기존 조건(m.winner && m._id)이
  // 항상 거짓이 되어 롤백을 건너뛰었다 — _id만 있으면 항상 롤백을 시도하도록 수정.
  if (m._id) _revertProMatch(m._id);
  tn.normalMatches.splice(mi, 1);
  save(); render();
}
