// ══════════════════════════════════════════════════════════
// board2-briefing-data.js — 브리핑 데이터 집계/계산 헬퍼
// board2-briefing.js 에서 분리됨
// 의존: constants.js (players, univCfg 등 전역)
// ══════════════════════════════════════════════════════════

// ─── 순수 계산 헬퍼 (board2-briefing.js의 거대 함수에서 분리) ─────
// [REFACTOR] _b2WeeklyBriefingView()가 약 2200줄짜리 단일 함수라 유지보수가 어렵습니다.
// 전체를 한번에 쪼개는 건 서로 얽힌 지역변수가 많아 위험이 커서, 우선 외부 상태에
// 의존하지 않는 "순수 함수"만 안전하게 여기로 옮겼습니다. (동작 변화 없음)

// 연승/연패 스트릭 — 기간 내 최근 경기부터 거슬러 올라가며 연속 결과 카운트
function _b2CalcStreak(hist, want) {
  const sorted = [...hist].sort((a, b) => {
    const da = parseInt(String(a.date||'').replace(/[-\.\/]/g,''))||0;
    const db = parseInt(String(b.date||'').replace(/[-\.\/]/g,''))||0;
    return db!==da ? db-da : (b.time||0)-(a.time||0);
  });
  let streak = 0;
  for (const h of sorted) {
    if (h.result === want) streak++;
    else break;
  }
  return streak;
}

// 대학 랭킹 정렬 기준: 승 수 → 승률 → 총 전적 → 활동 인원 → 이름
function _b2RankSortUnivs(a, b) {
  return (b.tw - a.tw) ||
    ((b.wr ?? -1) - (a.wr ?? -1)) ||
    (b.tg - a.tg) ||
    (b.active.length - a.active.length) ||
    String(a.u?.name || '').localeCompare(String(b.u?.name || ''), 'ko', { sensitivity: 'base' });
}

// 현재 기간 대학 통계(list)에 순위(rank)와 이전 기간(prevList) 대비 순위 변동(rankDelta)을 붙여서 반환
function _b2BuildRankedUnivs(list, prevList) {
  const prevRankMap = {};
  (prevList || [])
    .filter(ud => ud.tg > 0)
    .slice()
    .sort(_b2RankSortUnivs)
    .forEach((ud, idx) => { prevRankMap[ud.u.name] = idx + 1; });
  return (list || [])
    .filter(ud => ud.tg > 0)
    .slice()
    .sort(_b2RankSortUnivs)
    .map((ud, idx) => {
      const rank = idx + 1;
      const prevRank = prevRankMap[ud.u.name] || null;
      const rankDelta = prevRank ? (prevRank - rank) : null;
      return { ...ud, rank, prevRank, rankDelta };
    });
}

// MVP/최악 카드 HTML 빌더 (풀배경 사진형) — board2-briefing.js의 거대 함수에서 분리.
// opts: { isMonthly, mvpLabel, mvpFxStyleAttr, mvpFxDesign, mvpFxOp }
function _b2BuildMvpCardHtml(s, rank, isWorst, extraClass, opts) {
  if (!s) return '';
  const o = opts || {};
  const isMonthly = !!o.isMonthly;
  const mvpLabel = o.mvpLabel || 'MVP';
  const mvpFxStyleAttr = o.mvpFxStyleAttr;
  const mvpFxDesign = o.mvpFxDesign;
  const mvpFxOp = o.mvpFxOp;

  const mp = s.p;
  const tc  = typeof getTierBtnColor==='function'&&mp.tier?getTierBtnColor(mp.tier):'#475569';
  const tt  = typeof getTierBtnTextColor==='function'&&mp.tier?(getTierBtnTextColor(mp.tier)||'#fff'):'#fff';
  const photo = mp.photo ? (typeof toHttpsUrl==='function'?toHttpsUrl(mp.photo):mp.photo) : '';
  const initial = String(mp.name||'-').trim().slice(0,1);
  const nameEsc = String(mp.name||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");

  const cardClass = isWorst ? 'b2w2-mvp-worst' : (rank===1 ? 'b2w2-mvp-first' : 'b2w2-mvp-second');
  const _isMini = extraClass === 'b2w2-mvp-card-mini';
  const badgeText = _isMini
    ? (isWorst ? '3등' : (rank===1 ? '1등' : '2등'))
    : (isWorst ? (isMonthly?'이달의 최악':'이번주 최악') : (rank===1 ? mvpLabel : (isMonthly?'이달의 2위':'이번주 2위')));
  const badgeEmoji = isWorst ? '💀' : (rank===1 ? '🏆' : '🥈');

  const winColor   = 'b2w2-mvp-sv-win';
  const lossColor  = 'b2w2-mvp-sv-loss';
  const rateColor  = 'b2w2-mvp-sv-rate';

  const _statItem = (val, label, colorClass) =>
    `<span class="b2w2-mvp-stat"><b class="b2w2-mvp-sv ${colorClass}">${val}</b><i class="b2w2-mvp-sl">${label}</i></span>`;
  const _sep = `<span class="b2w2-mvp-statline-sep"></span>`;

  const statsHtml = isWorst
    ? `${_statItem(s.losses,'패',lossColor)}${_sep}${_statItem(s.wins,'승',winColor)}${_sep}${_statItem((s.winRate??0)+'%','승률',rateColor)}`
    : `${_statItem(s.wins,'승',winColor)}${_sep}${_statItem(s.losses,'패',lossColor)}${_sep}${_statItem((s.winRate??0)+'%','승률',rateColor)}`;

  return `<div class="b2w2-mvp-card ph-swap ${cardClass}${extraClass ? ' '+extraClass : ''}" data-fx="${mvpFxStyleAttr}" data-design="${mvpFxDesign}" style="--b2mvp-fx-op:${mvpFxOp}" onclick="openPlayerModal('${nameEsc}')">
    ${photo
      ? `<img class="b2w2-mvp-bg" src="${photo}" alt="${mp.name||''}"
           onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      : ''}
    <div class="b2w2-mvp-bg-fallback" style="${photo?'display:none':''}">${initial}</div>
    ${(typeof _phSwap2ndHTML==='function' && mp.secondProfileFile && mp.extraPhotosEnabled!==false) ? _phSwap2ndHTML(mp.secondProfileFile, {style:'object-position:center top'}) : ''}
    <div class="b2w2-mvp-overlay"></div>
    <div class="b2w2-mvp-top-badge">${mvpFxDesign==='ribbon' ? badgeText : `${badgeEmoji} ${badgeText}`}</div>
    <div class="b2w2-mvp-bottom">
      <div class="b2w2-mvp-id">
        <div class="b2w2-mvp-name">${mp.name||'-'}</div>
        <div class="b2w2-mvp-meta">
          <span class="b2w2-mvp-univ">${String(mp.univ||'무소속')}</span>
          ${mp.tier?`<span class="b2w2-mvp-tier" style="background:${tc};color:${tt}">${mp.tier}</span>`:''}
        </div>
      </div>
      <div class="b2w2-mvp-statline">
        ${statsHtml}
        <div class="b2w2-mvp-statline-form">${_b2WeeklyForm(s.hist)}</div>
      </div>
    </div>
  </div>`;
}

// ─── 데이터 집계 헬퍼 ─────────────────────────
// [PERF] _b2WeeklyAggregate는 브리핑(현재/이전 기간)과 대학별 화면 등에서
// render()가 다시 호출될 때마다 미니게임/CK/대회/개인전/끝장전 등 모든 경기 배열을
// 처음부터 다시 훑습니다. 실제로 선수 목록·기간·저장 데이터가 바뀌지 않았다면
// 결과가 동일하므로, (선수 이름 목록 + 기간 + 마지막 저장 시각) 서명이 같으면
// 캐시된 결과를 재사용하도록 했습니다. (players-tier-rank.js의 _tierRecByNameCache와 동일한 접근)
const _b2WeeklyAggregateCache = [];
const _B2_WEEKLY_AGG_CACHE_MAX = 4;
function _b2WeeklyAggregate(players, dateFrom, dateTo, opts) {
  const _inclPro = !!(opts && opts.includeProLeague);
  let cacheKey = null;
  try {
    let saveSig = '';
    try { saveSig = String(localStorage.getItem('su_last_save_time') || ''); } catch(e) {}
    // 선수 수만 비교하면 "같은 인원, 다른 구성"을 같다고 오판할 수 있어 이름을 이어붙여 서명으로 사용합니다.
    const namesSig = players.map(p => p && p.name).join(',');
    cacheKey = `${dateFrom}|${dateTo}|${_inclPro?'PRO':'NOPRO'}|${saveSig}|${namesSig}`;
    const hit = _b2WeeklyAggregateCache.find(e => e.key === cacheKey);
    if (hit) return hit.result;
  } catch(e) { cacheKey = null; }

  const result = _b2WeeklyAggregateCompute(players, dateFrom, dateTo, opts);

  if (cacheKey) {
    _b2WeeklyAggregateCache.push({ key: cacheKey, result });
    if (_b2WeeklyAggregateCache.length > _B2_WEEKLY_AGG_CACHE_MAX) _b2WeeklyAggregateCache.shift();
  }
  return result;
}

function _b2WeeklyAggregateCompute(players, dateFrom, dateTo, opts) {
  // 2026-08-06: 통계탭 "이번 달/지난달 MVP(남자)"는 프로리그 기록도 포함해 집계한다.
  const includeProLeague = !!(opts && opts.includeProLeague);
  const dateNum = s => parseInt(String(s || '').replace(/[-\.\/]/g, '')) || 0;
  const fromN = dateNum(dateFrom), toN = dateNum(dateTo);
  const inRange = d => { const dn = dateNum(d); return dn >= fromN && dn <= toN; };
  const isOff   = mode => { const m = String(mode||'').trim(); return m && !['스폰서','스크리미지','연습',''].includes(m); };
  // 브리핑 집계 제외 모드: 개인전 / 끝장전 / 프로리그 기록은 반영하지 않음
  const isBriefingExcluded = mode => {
    const m = String(mode||'').trim();
    if (m.indexOf('프로리그') !== -1) return !includeProLeague;
    return m.indexOf('개인전') !== -1 || m.indexOf('끝장전') !== -1
      || m.indexOf('시빌워') !== -1 || m.indexOf('내전') !== -1;
  };

  // ── 외부 소스에서 플레이어별 경기 목록 구성 ──────────────────
  // key: playerName → [{date,result,oppRace,mode}]
  const extMap = {};
  // 실제 경기 수(선수별 참가 횟수 합산이 아니라, 게임 1건당 1로 세는 카운터)
  let gameCount = 0;
  const addExt = (name, date, result, oppRace, mode) => {
    if (!name || !date || !result) return;
    if (!inRange(date)) return;
    if (isBriefingExcluded(mode)) return;
    if (!extMap[name]) extMap[name] = [];
    extMap[name].push({ date, result, oppRace: oppRace||'', mode: mode||'' });
  };
  const _b2CountGame = (date, mode) => {
    if (date && inRange(date) && !isBriefingExcluded(mode)) gameCount++;
  };
  const _b2TeamNames = (side) => {
    if (Array.isArray(side)) {
      return side.map(x => {
        if (x && typeof x === 'object') return String(x.name || '').trim();
        return String(x || '').trim();
      }).filter(Boolean);
    }
    return String(side || '').split(/[,+，]/).map(x => x.trim()).filter(Boolean);
  };
  const _b2AddTeamGameExt = (game, date, modeLabel) => {
    if (!game || !date || !game.winner) return;
    const teamA = (Array.isArray(game.teamA) && game.teamA.length)
      ? _b2TeamNames(game.teamA)
      : (game.a1 || game.a2)
        ? [game.a1, game.a2].filter(Boolean)
        : _b2TeamNames(game.playerA);
    const teamB = (Array.isArray(game.teamB) && game.teamB.length)
      ? _b2TeamNames(game.teamB)
      : (game.b1 || game.b2)
        ? [game.b1, game.b2].filter(Boolean)
        : _b2TeamNames(game.playerB);
    if (teamA.length >= 2 && teamB.length >= 2) {
      const winTeam = game.winner === 'A' ? teamA : teamB;
      const loseTeam = game.winner === 'A' ? teamB : teamA;
      winTeam.forEach(name => addExt(name, date, '승', '', modeLabel));
      loseTeam.forEach(name => addExt(name, date, '패', '', modeLabel));
      _b2CountGame(date, modeLabel);
      return true;
    }
    return false;
  };

  // 개인전 (indM)
  try { (typeof indM!=='undefined'&&Array.isArray(indM)?indM:[]).forEach(m=>{
    if (!m || !m.d || !m.wName || !m.lName) return;
    const wp = players.find(p=>p.name===m.wName), lp = players.find(p=>p.name===m.lName);
    addExt(m.wName, m.d, '승', lp?.race||'', m.mode||'개인전');
    addExt(m.lName, m.d, '패', wp?.race||'', m.mode||'개인전');
  }); } catch(e){}

  // 끝장전 (gjM)
  try { (typeof gjM!=='undefined'&&Array.isArray(gjM)?gjM:[]).forEach(m=>{
    if (!m || !m.d || !m.wName || !m.lName) return;
    if (m._proLabel) return;
    const wp = players.find(p=>p.name===m.wName), lp = players.find(p=>p.name===m.lName);
    addExt(m.wName, m.d, '승', lp?.race||'', m.mode||'끝장전');
    addExt(m.lName, m.d, '패', wp?.race||'', m.mode||'끝장전');
  }); } catch(e){}

  // 티어대회 (ttM)
  try { (typeof ttM!=='undefined'&&Array.isArray(ttM)?ttM:[]).forEach(m=>{
    if (!m || !m.d) return;
    (m.sets||[]).forEach(s=>{
      (s.games||[]).forEach(g=>{
        if (_b2AddTeamGameExt(g, m.d, '티어대회')) return;
        if (!g || !g.playerA || !g.playerB || !g.winner) return;
        const pA = players.find(p=>p.name===g.playerA), pB = players.find(p=>p.name===g.playerB);
        const wA = g.winner==='A', wB = g.winner==='B';
        addExt(g.playerA, m.d, wA?'승':'패', pB?.race||'', '티어대회');
        addExt(g.playerB, m.d, wB?'승':'패', pA?.race||'', '티어대회');
        _b2CountGame(m.d, '티어대회');
      });
    });
  }); } catch(e){}

  // 팀전 (miniM/univM/ckM/proM) - 게임 단위 개인 전적 집계
  const _scanTeamMatches = (arr, modeLabel) => {
    try { (Array.isArray(arr)?arr:[]).forEach(m=>{
      if (!m || !m.d) return;
      // 시빌워(내전)는 브리핑 MVP/집계에서 제외 (miniM 배열을 미니대전과 공유)
      if (String(m.type||'') === 'civil') return;
      (m.sets||[]).forEach(s=>{
        (s.games||[]).forEach(g=>{
          if (!g || !g.winner) return;
          if (_b2AddTeamGameExt(g, m.d, modeLabel)) return;
          // 개인전 형식 (playerA/B)
          if (g.playerA && g.playerB) {
            const pA=players.find(p=>p.name===g.playerA), pB=players.find(p=>p.name===g.playerB);
            addExt(g.playerA, m.d, g.winner==='A'?'승':'패', pB?.race||'', modeLabel);
            addExt(g.playerB, m.d, g.winner==='B'?'승':'패', pA?.race||'', modeLabel);
            _b2CountGame(m.d, modeLabel);
          }
        });
      });
    }); } catch(e){}
  };
  _scanTeamMatches(typeof miniM!=='undefined'?miniM:[], '미니대전');
  _scanTeamMatches(typeof univM!=='undefined'?univM:[], '대학대전');
  _scanTeamMatches(typeof ckM!=='undefined'?ckM:[], '대학CK');

  // 대회 (tourneys) - 조별/브라켓/일반
  try { (typeof tourneys!=='undefined'&&Array.isArray(tourneys)?tourneys:[]).forEach(tn=>{
    // 조별리그
    (tn.groups||[]).forEach(grp=>{
      (grp.matches||[]).forEach(m=>{
        if (!m || !m.d) return;
        (m.sets||[]).forEach(s=>{
          (s.games||[]).forEach(g=>{
            if (_b2AddTeamGameExt(g, m.d, '대회')) return;
            if (!g || !g.playerA || !g.playerB || !g.winner) return;
            const pA=players.find(p=>p.name===g.playerA), pB=players.find(p=>p.name===g.playerB);
            addExt(g.playerA, m.d, g.winner==='A'?'승':'패', pB?.race||'', '대회');
            addExt(g.playerB, m.d, g.winner==='B'?'승':'패', pA?.race||'', '대회');
            _b2CountGame(m.d, '대회');
          });
        });
      });
    });
    // 브라켓
    Object.values((tn.bracket||{}).matchDetails||{}).forEach(m=>{
      if (!m || !m.d) return;
      (m.sets||[]).forEach(s=>{
        (s.games||[]).forEach(g=>{
          if (_b2AddTeamGameExt(g, m.d, '대회')) return;
          if (!g || !g.playerA || !g.playerB || !g.winner) return;
          const pA=players.find(p=>p.name===g.playerA), pB=players.find(p=>p.name===g.playerB);
          addExt(g.playerA, m.d, g.winner==='A'?'승':'패', pB?.race||'', '대회');
          addExt(g.playerB, m.d, g.winner==='B'?'승':'패', pA?.race||'', '대회');
          _b2CountGame(m.d, '대회');
        });
      });
    });
    // 일반 경기
    (tn.normalMatches||[]).forEach(m=>{
      if (!m || !m.d) return;
      (m.sets||[]).forEach(s=>{
        (s.games||[]).forEach(g=>{
          if (_b2AddTeamGameExt(g, m.d, '대회')) return;
          if (!g || !g.playerA || !g.playerB || !g.winner) return;
          const pA=players.find(p=>p.name===g.playerA), pB=players.find(p=>p.name===g.playerB);
          addExt(g.playerA, m.d, g.winner==='A'?'승':'패', pB?.race||'', '대회');
          addExt(g.playerB, m.d, g.winner==='B'?'승':'패', pA?.race||'', '대회');
          _b2CountGame(m.d, '대회');
        });
      });
    });
  }); } catch(e){}

  const _result = players.map(p => {
    // p.history (직접 기록) + 외부 소스 경기 합산
    const phist = (Array.isArray(p.history) ? p.history : [])
      .filter(h => inRange(h.date || h.d || '') && !isBriefingExcluded(h.mode || h.label || h.type || h.kind || h.cat || ''));
    const extHist = (extMap[p.name] || []).filter(h => !isBriefingExcluded(h.mode || ''));

    // 중복 제거: p.history에 이미 있는 날짜+결과+oppRace 조합은 외부에서 제외
    const histKeys = new Set(phist.map(h => `${h.date||h.d||''}|${h.result||''}`));
    const extFiltered = extHist.filter(h => !histKeys.has(`${h.date||''}|${h.result||''}`));

    const hist = [...phist, ...extFiltered];
    const wins   = hist.filter(h => h.result === '승').length;
    const losses = hist.filter(h => h.result === '패').length;
    const total  = wins + losses;
    const offH   = hist.filter(h => isOff(h.mode));
    const spH    = hist.filter(h => !isOff(h.mode));
    // 종족별 상대 전적
    const vsRace = { P:{w:0,l:0}, T:{w:0,l:0}, Z:{w:0,l:0} };
    hist.forEach(h => {
      const r = String(h.oppRace||'').trim().toUpperCase();
      if (vsRace[r]) { h.result==='승' ? vsRace[r].w++ : vsRace[r].l++; }
    });
    return {
      p, wins, losses, total, winRate: total ? Math.round(wins/total*100) : null,
      offWins: offH.filter(h=>h.result==='승').length, offLosses: offH.filter(h=>h.result==='패').length,
      spWins:  spH.filter(h=>h.result==='승').length,  spLosses:  spH.filter(h=>h.result==='패').length,
      vsRace, hist
    };
  });
  // 배열 자체는 기존과 동일하게 동작(map/filter/reduce 그대로 사용 가능)하면서,
  // 실제 경기 수(참가 횟수 합산이 아닌 게임 1건=1)만 별도 속성으로 함께 반환
  _result.gameCount = gameCount;
  return _result;
}

// ─── 대학 생성/해체 시점 인식(시간 인식 필터) ──────────────────
// (2026-08-24) 지금까지 브리핑의 과거 기간(지난달/지난주/특정 기간) 조회가
// "지금 이 순간" 해체·숨김 상태만 보고 대학을 걸러내서, 최근 생긴 대학이
// 아직 생기기 전인 과거 기간에도 나타나거나, 반대로 해체 전(과거엔 활동 중이던)
// 기간에서도 해체된 대학이 통째로 안 보이는 문제가 있었다. 아래 두 헬퍼는
// "이 기간(from~to)에 이 대학이 실제로 존재했는가"를 판단해서, 각 기간별로
// 다른 대학 목록/선수 목록을 구성할 수 있게 한다.
// - u.createdDate: 대학 생성일(YYYY-MM-DD). 없으면 "원래부터 있었다"로 간주(과거 데이터 보존).
// - u.dissolvedDate: 해체일(YYYY-MM-DD). 있으면 그 날짜 이후 기간부터 제외, 그 이전 기간엔 그대로 포함.
//   해체는 됐는데 날짜를 모르면(구버전 데이터) 안전하게 기존 동작대로 항상 제외.
// - u.hidden(수동 숨김)은 생성/해체와 무관한 관리자 선택이라 시점 상관없이 항상 제외(기존 동작 유지).
function _univExistedInRange(u, from, to) {
  if (!u) return false;
  if (u.createdDate && u.createdDate > to) return false;
  // (2026-08-24 수정) confirmDissolve()가 해체 처리할 때 u.hidden도 함께 true로
  // 만들어서, 아래에서 그냥 "u.hidden이면 무조건 제외"부터 먼저 체크해버리면
  // 해체된 대학은 해체 "이전" 기간에도 전부 걸러지는 버그가 있었다(그래서 과거
  // 달을 조회해도 해체된 대학이 순위에 안 나옴). 해체는 dissolved+dissolvedDate로
  // 시점을 따로 판단하고, "순수 수동 숨김"(해체 아닌 채로 hidden만 켠 경우)만
  // 시점과 무관하게 항상 제외한다.
  if (u.dissolved) {
    if (u.dissolvedDate) {
      if (u.dissolvedDate < from) return false;
      return true;
    }
    return false; // 해체는 됐는데 날짜를 모르면 안전하게 항상 제외
  }
  if (u.hidden) return false;
  return true;
}
// 주어진 기간(from~to)에 "실제로 존재했던" 대학만 담은 목록.
function _b2VisUnivsForRange(from, to) {
  return (typeof univCfg !== 'undefined' ? univCfg : []).filter(u => _univExistedInRange(u, from, to));
}
// 주어진 기간(from~to) 기준으로 무소속이 아닌 한 소속 대학이 그 기간에 존재했어야
// 집계 대상에 포함되는 선수 목록. (무소속은 대학 존재 여부와 무관하게 항상 포함)
function _b2VisPlayersForRange(players, from, to) {
  const _byName = {};
  (typeof univCfg !== 'undefined' ? univCfg : []).forEach(u => { if (u && u.name) _byName[u.name] = u; });
  return (players || []).filter(p => {
    if (p.hidden || p.retired || p.hideFromBoard) return false;
    const uname = String(p?.univ || '').trim();
    if (!uname || uname === '무소속') return true;
    const u = _byName[uname];
    if (!u) return true; // univCfg에 없는 이름은 걸러낼 근거가 없으니 통과(기존 동작과 동일하게 데이터 유실 방지)
    return _univExistedInRange(u, from, to);
  });
}

// ─── 유니브 집계 ──────────────────────────────
// (2026-08-24) 과거 기간을 조회할 때 게임 하나하나가 실제로 어느 대학 소속으로
// 뛴 것인지 판단하기 위한 헬퍼. p.transferLog(이동 이력)가 있으면 그 날짜를 보고
// "이 날짜엔 어느 대학이었는지"를 역산하고, 이동 기록이 아예 없는 선수(대부분)는
// 예전처럼 그냥 현재 소속(p.univ)을 그대로 쓴다 — 그래서 이 기능이 생기기 전부터
// 쌓여있던 과거 경기 기록의 동작은 바뀌지 않는다(이동 기록이 없으니 역산할 게 없음).
function _getPlayerUnivAtDate(p, date) {
  const log = Array.isArray(p && p.transferLog) ? p.transferLog : [];
  if (!log.length || !date) return p ? p.univ : '';
  const sorted = [...log].filter(e=>e&&e.date).sort((a,b) => a.date.localeCompare(b.date));
  let result = null;
  for (const ev of sorted) {
    if (ev.date <= date) result = ev.to;
    else break;
  }
  if (result !== null) return result;
  // 기록된 첫 이동보다도 이전 날짜면, 그 첫 이동의 "이전 소속"(from)을 그 시점 소속으로 간주.
  return sorted[0].from || p.univ;
}

function _b2WeeklyUnivStats(players, dateFrom, dateTo, univList, sortBy) {
  const stats = _b2WeeklyAggregate(players, dateFrom, dateTo);
  const isOffMode = mode => { const m = String(mode||'').trim(); return m && !['스폰서','스크리미지','연습',''].includes(m); };
  const result = univList.map(u => {
    // (2026-08-24) 예전엔 s.p.univ(선수의 "현재" 소속) 하나로 그 선수의 기간 전체
    // 전적을 통째로 이 대학 것으로 집계했다 — 그래서 기간 도중 이적한 선수의
    // "이적 전" 경기까지 전부 새 대학 전적으로 잘못 잡혔다. 이제 개별 경기 날짜마다
    // _getPlayerUnivAtDate로 그 시점 실제 소속을 다시 계산해서, 경기 단위로 정확한
        // 대학에 귀속시킨다(이적 기록이 없는 선수는 기존과 동일하게 동작).
    const members = [];
    stats.forEach(s => {
      const relevantHist = (s.hist||[]).filter(h => _getPlayerUnivAtDate(s.p, h.date||h.d||'') === u.name);
      if (!relevantHist.length) return;
      const wins = relevantHist.filter(h=>h.result==='승').length;
      const losses = relevantHist.filter(h=>h.result==='패').length;
      const total = wins + losses;
      const offH = relevantHist.filter(h=>isOffMode(h.mode));
      const spH  = relevantHist.filter(h=>!isOffMode(h.mode));
      const vsRace = { P:{w:0,l:0}, T:{w:0,l:0}, Z:{w:0,l:0} };
      relevantHist.forEach(h => {
        const r = String(h.oppRace||'').trim().toUpperCase();
        if (vsRace[r]) { h.result==='승' ? vsRace[r].w++ : vsRace[r].l++; }
      });
      members.push({
        p: s.p, wins, losses, total, winRate: total?Math.round(wins/total*100):null,
        offWins: offH.filter(h=>h.result==='승').length, offLosses: offH.filter(h=>h.result==='패').length,
        spWins: spH.filter(h=>h.result==='승').length, spLosses: spH.filter(h=>h.result==='패').length,
        vsRace, hist: relevantHist
      });
    });
    const active  = members.filter(s => s.total > 0);
    const tw = active.reduce((a,s)=>a+s.wins,0);
    const tl = active.reduce((a,s)=>a+s.losses,0);
    const tg = tw + tl;
    const raceCount = { P:{w:0,l:0}, T:{w:0,l:0}, Z:{w:0,l:0} };
    active.forEach(s => { ['P','T','Z'].forEach(r => { raceCount[r].w+=s.vsRace[r].w; raceCount[r].l+=s.vsRace[r].l; }); });
    return { u, members, active, tw, tl, tg, wr: tg ? Math.round(tw/tg*100) : null, raceCount };
  });
  // 실제 경기 수(대학별 참가 횟수 합산이 아닌, 게임 1건=1로 센 값)를 함께 전달
  result.gameCount = stats.gameCount || 0;
  // sortBy: 'winrate' → 승률순(경기수 0인 대학은 맨 뒤로), 그 외(기본) → 전적순
  if (sortBy === 'winrate') {
    return result.sort((a,b) => (b.wr ?? -1) - (a.wr ?? -1) || b.tg - a.tg);
  }
  return result.sort((a,b) => b.tg - a.tg);
}

// ─── MVP 선정 ─────────────────────────────────
function _b2WeeklyMVP(univStats) {
  let best = null, bestScore = -1;
  univStats.forEach(ud => {
    ud.active.forEach(s => {
      if (s.total < 3) return; // 최소 3경기
      if (String(s.p?.gender||'').trim() !== 'F') return;
      const score = s.wins * 3 + (s.total > 0 ? (s.wins/s.total)*10 : 0) + (s.offWins * 2);
      if (score > bestScore) { bestScore = score; best = s; }
    });
  });
  return best;
}
// ─── MVP 2위 선정 ─────────────────────────────
function _b2WeeklyMVP2(univStats, mvp1) {
  let best = null, bestScore = -1;
  const mvp1Name = mvp1?.p?.name || null;
  univStats.forEach(ud => {
    ud.active.forEach(s => {
      if (s.total < 3) return;
      if (String(s.p?.gender||'').trim() !== 'F') return;
      if (mvp1Name && s.p?.name === mvp1Name) return; // MVP 1위 제외
      const score = s.wins * 3 + (s.total > 0 ? (s.wins/s.total)*10 : 0) + (s.offWins * 2);
      if (score > bestScore) { bestScore = score; best = s; }
    });
  });
  return best;
}
// ─── 이번주 최악(최다 패배) 선정 ──────────────
function _b2WeeklyWorst(univStats) {
  let worst = null, worstScore = -1;
  univStats.forEach(ud => {
    ud.active.forEach(s => {
      if (s.total < 2) return; // 최소 2경기
      if (String(s.p?.gender||'').trim() !== 'F') return;
      // 패배 수 우선, 동률이면 낮은 승률
      const score = s.losses * 3 + (s.total > 0 ? ((s.total - s.wins)/s.total)*10 : 0);
      if (score > worstScore) { worstScore = score; worst = s; }
    });
  });
  return worst;
}

// ─── 대학별 MVP ───────────────────────────────
function _b2WeeklyUnivMVP(active) {
  const candidates = (Array.isArray(active) ? active : [])
    .filter(s => s && s.total > 0)
    .map(s => {
      const netWins = (s.wins || 0) - (s.losses || 0);
      const winRate = s.total > 0 ? (s.winRate ?? Math.round((s.wins || 0) / s.total * 100)) : null;
      const offTotal = (s.offWins || 0) + (s.offLosses || 0);
      return {
        ...s,
        netWins,
        offTotal,
        aceQualified: (s.total >= 3) && ((winRate ?? 0) >= 50) && (netWins >= 1),
        aceScore: netWins * 100 + (winRate ?? 0) * 2 + offTotal * 4 + (s.wins || 0)
      };
    });
  const sorter = (a, b) =>
    (b.aceScore - a.aceScore) ||
    (b.netWins - a.netWins) ||
    ((b.winRate ?? -1) - (a.winRate ?? -1)) ||
    (b.offTotal - a.offTotal) ||
    (b.total - a.total) ||
    (b.wins - a.wins);
  const qualified = candidates.filter(s => s.aceQualified).sort(sorter);
  if (qualified.length) return qualified[0];
  return null;
}

// ─── MVP 수상 기록 저장/조회 (주간/월간 MVP 횟수 · 시점 · 소속 추적) ──
const _B2_MVP_HISTORY_KEY = 'su_mvp_history_v1';
function _b2MvpHistoryLoad() {
  try {
    const raw = localStorage.getItem(_B2_MVP_HISTORY_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}
function _b2MvpHistorySave(arr) {
  try {
    localStorage.setItem(_B2_MVP_HISTORY_KEY, JSON.stringify(Array.isArray(arr) ? arr : []));
  } catch (e) {}
}
// 과거 UTC 변환 버그(하루씩 밀림) + type:from:to 키로 인한 중복 적립 버그로
// 이미 저장된 기록은 날짜가 틀어져 있어 신뢰할 수 없다. 1회에 한해 초기화하고
// 이후로는 고쳐진 로직으로 다시 쌓이게 한다.
// v4: 1월 1일부터 전체 주간/월간을 소급 계산해 새로 채우면서, v3 이후에도 남아있던
// 하루씩 밀린 구식 레코드(예: month:2026-06-30, month:2026-05-31)를 한 번 더 정리한다.
const _B2_MVP_HISTORY_MIGRATION_FLAG = 'su_mvp_history_reset_v4';
(function _b2MvpHistoryMigrateOnce() {
  try {
    if (localStorage.getItem(_B2_MVP_HISTORY_MIGRATION_FLAG)) return;
    localStorage.removeItem(_B2_MVP_HISTORY_KEY);
    localStorage.setItem(_B2_MVP_HISTORY_MIGRATION_FLAG, '1');
  } catch (e) {}
})();
// preset(thisWeek/lastWeek/thisMonth/lastMonth) 또는 'week'/'month'를 직접 넘겨서
// 실제 집계 기간(dateFrom~dateTo)의 MVP를 기록/갱신한다. 같은 기간(type+from)은 항상
// 최신 결과로 덮어써서 진행 중인 이번주/이번달의 MVP가 바뀌어도 최종적으로 정확한
// 값이 남도록 한다. 소급 계산(1월부터 전체 주/달)도 이 함수를 그대로 사용한다.
function _b2SyncMvpHistory(preset, dateFrom, dateTo, mvpStat) {
  const type = (preset === 'week' || preset === 'thisWeek' || preset === 'lastWeek') ? 'week'
    : (preset === 'month' || preset === 'thisMonth' || preset === 'lastMonth') ? 'month'
    : null;
  if (!type || !dateFrom || !dateTo) return;
  // 기간 시작일(from)만으로 키를 잡는다. 진행 중인 이번주/이번달은 매일 to가 바뀌므로,
  // to까지 키에 넣으면 같은 주/달인데도 하루마다 새 레코드가 쌓이는 버그가 있었다.
  const key = `${type}:${dateFrom}`;
  const arr = _b2MvpHistoryLoad();
  const idx = arr.findIndex(e => e && e.key === key);
  if (!mvpStat || !mvpStat.p || !mvpStat.p.name) {
    if (idx >= 0) { arr.splice(idx, 1); _b2MvpHistorySave(arr); }
    return;
  }
  const entry = {
    key, type, from: dateFrom, to: dateTo,
    name: String(mvpStat.p.name || '').trim(),
    univ: String(mvpStat.p.univ || '').trim() || '무소속',
    wins: mvpStat.wins || 0,
    losses: mvpStat.losses || 0,
    updatedAt: Date.now()
  };
  if (idx >= 0) arr[idx] = entry; else arr.push(entry);
  if (arr.length > 500) arr.splice(0, arr.length - 500);
  _b2MvpHistorySave(arr);
}
// 특정 선수의 MVP 수상 이력 조회 (주간/월간/인기투표 횟수 + 시점별 소속 목록, 최신순)
function _b2GetPlayerMvpStats(playerName) {
  const nm = String(playerName || '').trim();
  if (!nm) return { weekCount: 0, monthCount: 0, popularCount: 0, entries: [] };
  const raw = _b2MvpHistoryLoad()
    .filter(e => e && String(e.name || '').trim() === nm);
  // 방어적 중복 제거: 저장 로직이 바뀌기 전에 쌓인 레코드나 여러 경로에서 동시에
  // 기록된 레코드가 남아 있어도, 같은 기간(type+from)은 항상 최신 것 하나만 노출한다.
  const byPeriod = new Map();
  raw.forEach(e => {
    const pk = `${e.type}:${String(e.from || '').slice(0, 10)}`;
    const prev = byPeriod.get(pk);
    if (!prev || (e.updatedAt || 0) >= (prev.updatedAt || 0)) byPeriod.set(pk, e);
  });
  const mine = [...byPeriod.values()]
    .sort((a, b) => String(b.from || '').localeCompare(String(a.from || '')));
  return {
    weekCount: mine.filter(e => e.type === 'week').length,
    monthCount: mine.filter(e => e.type === 'month').length,
    popularCount: mine.filter(e => e.type === 'popular').length,
    entries: mine
  };
}
// 시즌 시작일(2026-01-01)부터 현재까지의 모든 "주간"(월~일 7일 단위) 구간을 생성한다.
function _b2GenAllWeekRanges(seasonStartStr){
  const seasonStart = new Date(seasonStartStr + 'T00:00:00');
  const day = seasonStart.getDay();
  const diffToMon = (day === 0 ? -6 : 1 - day);
  const firstMon = new Date(seasonStart);
  firstMon.setDate(seasonStart.getDate() + diffToMon);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ranges = [];
  const cur = new Date(firstMon);
  let guard = 0;
  while (cur <= now && guard < 600) { // 넉넉히 600주(약 11년)까지 방어
    const sun = new Date(cur);
    sun.setDate(cur.getDate() + 6);
    // _b2GenAllMonthRanges의 isCurrent 처리와 동일: 오늘이 포함된 "진행 중인 주"는
    // 아직 일요일이 지나지 않았으므로 미래 날짜(일요일)가 아니라 오늘까지만 집계 구간으로
    // 잡는다. 이걸 빠뜨리면 이번주가 끝나지도 않았는데 이미 확정된 주(월~일 전체)처럼
    // MVP 이력에 저장되어, 이후 매일 경기가 추가될 때마다 "이미 끝난 것처럼 보였던"
    // 같은 기간의 MVP가 다른 선수로 조용히 바뀌는 것처럼 보이는 원인이 된다.
    const isCurrentWeek = today >= cur && today <= sun;
    const to = isCurrentWeek ? today : sun;
    ranges.push({ from: _b2FmtLocalYMD(cur), to: _b2FmtLocalYMD(to) });
    cur.setDate(cur.getDate() + 7);
    guard++;
  }
  return ranges;
}
// 시즌 시작월(2026-01)부터 현재까지의 모든 "월간"(1월/2월/3월... 달력 기준) 구간을 생성한다.
// 진행 중인 이번 달은 월초~오늘까지, 이미 지난 달은 1일~말일 전체로 잡는다.
function _b2GenAllMonthRanges(seasonStartStr){
  const seasonStart = new Date(seasonStartStr + 'T00:00:00');
  const now = new Date();
  const ranges = [];
  let y = seasonStart.getFullYear(), m = seasonStart.getMonth();
  let guard = 0;
  while ((y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) && guard < 200) {
    const isCurrent = (y === now.getFullYear() && m === now.getMonth());
    const from = new Date(y, m, 1);
    const to = isCurrent ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(y, m + 1, 0);
    ranges.push({ from: _b2FmtLocalYMD(from), to: _b2FmtLocalYMD(to) });
    m++; if (m > 11) { m = 0; y++; }
    guard++;
  }
  return ranges;
}
const _B2_MVP_SEASON_START = '2026-01-01';
// 브리핑 탭에 들어가지 않아도 스트리머탭/상세팝업에서 바로 전체 MVP 현황을 볼 수 있도록,
// 2026년 1월 1일부터 현재까지의 모든 주간/월간 MVP를 그 자리에서 즉시 계산해 기록을 최신화한다.
// (기존에는 이번주·저번주·이번달·지난달, 총 4개 구간만 계산해서 상세 팝업에 최근 기록만 보였음)
// 지금의 생성 로직(_b2GenAllWeekRanges/_b2GenAllMonthRanges)으로는 절대 나올 수 없는
// 키를 가진 레코드를 정리한다. 예전 UTC 변환 버그 시절 하루 밀려 저장된
// "month:2026-06-30", "month:2026-05-31" 같은 유령 레코드가 대표적인 예 —
// 새 로직이 "month:2026-06-01"/"month:2026-07-01"로 다시 채워도 옛 키는 아무도
// 지우지 않아 팝업 MVP 기록에 날짜가 이상한 항목으로 계속 남아있었다.
function _b2PruneStaleMvpHistory(validKeys) {
  try {
    const arr = _b2MvpHistoryLoad();
    const kept = arr.filter(e => e && validKeys.has(e.key));
    if (kept.length !== arr.length) _b2MvpHistorySave(kept);
  } catch (e) {}
}
let _b2MvpHistoryFreshAt = 0;
function _b2EnsureMvpHistoryFresh(force){
  try{
    const now = Date.now();
    if(!force && _b2MvpHistoryFreshAt && (now - _b2MvpHistoryFreshAt) < 60000) return; // 1분 내 재계산 스킵
    if(typeof players === 'undefined' || !Array.isArray(players)) return;
    if(typeof _b2WeeklyUnivStats !== 'function' || typeof _b2WeeklyMVP !== 'function') return;
    const weekRanges = _b2GenAllWeekRanges(_B2_MVP_SEASON_START);
    const monthRanges = _b2GenAllMonthRanges(_B2_MVP_SEASON_START);
    const validKeys = new Set();
    // (2026-08-24) 예전엔 vis/univList를 "지금 이 순간" 기준으로 딱 1번만 계산해서
    // 모든 주/월에 똑같이 재사용했다 — 그래서 최근 생긴 대학이 과거 주/월 MVP에도
    // 나오거나, 해체된 대학이 해체 이전 주/월에서도 통째로 빠지는 문제가 있었다.
    // 이제 각 기간(r.from~r.to)마다 그 시점 기준으로 다시 계산한다.
    weekRanges.forEach(r => {
      validKeys.add(`week:${r.from}`);
      const rVis = _b2VisPlayersForRange(players, r.from, r.to);
      const rUnivList = _b2VisUnivsForRange(r.from, r.to).filter(u => u.name && u.name !== '무소속');
      const stats = _b2WeeklyUnivStats(rVis, r.from, r.to, rUnivList);
      const mvp = _b2WeeklyMVP(stats);
      _b2SyncMvpHistory('week', r.from, r.to, mvp);
    });
    monthRanges.forEach(r => {
      validKeys.add(`month:${r.from}`);
      validKeys.add(`popular:${r.from}`);
      const rVis = _b2VisPlayersForRange(players, r.from, r.to);
      const rUnivList = _b2VisUnivsForRange(r.from, r.to).filter(u => u.name && u.name !== '무소속');
      const stats = _b2WeeklyUnivStats(rVis, r.from, r.to, rUnivList);
      const mvp = _b2WeeklyMVP(stats);
      _b2SyncMvpHistory('month', r.from, r.to, mvp);
    });
    _b2PruneStaleMvpHistory(validKeys);
    _b2MvpHistoryFreshAt = now;
    try { _b2EnsurePopularMvpHistoryFresh(); } catch (e) {}
  }catch(e){}
}
try {
  window._b2EnsureMvpHistoryFresh = _b2EnsureMvpHistoryFresh;
  window._b2GenAllWeekRanges = _b2GenAllWeekRanges;
  window._b2GenAllMonthRanges = _b2GenAllMonthRanges;
} catch (e) {}
try {
  window._b2MvpHistoryLoad = _b2MvpHistoryLoad;
  window._b2SyncMvpHistory = _b2SyncMvpHistory;
  window._b2GetPlayerMvpStats = _b2GetPlayerMvpStats;
} catch (e) {}

// ─── 이달의 인기 MVP(투표) 수상 기록 ──────────────────────────
// 브리핑탭 투표(js/board2-briefing-mvp-vote.js)에서 쌓인 표를 바탕으로, "이미 끝난"
// 달의 최다 득표자를 그 달의 "인기 MVP"로 확정해 기존 MVP 이력(_B2_MVP_HISTORY_KEY)에
// type:'popular'로 함께 저장한다. 진행 중인 이번 달은 아직 투표가 끝나지 않았으므로
// 확정하지 않는다(매일 득표가 바뀔 수 있어서, 확정된 달만 기록에 남긴다).
function _b2SyncPopularMvpHistory(monthFrom, monthTo, winnerName, winnerUniv, votes) {
  const key = `popular:${monthFrom}`;
  const arr = _b2MvpHistoryLoad();
  const idx = arr.findIndex(e => e && e.key === key);
  if (!winnerName) {
    if (idx >= 0) { arr.splice(idx, 1); _b2MvpHistorySave(arr); }
    return;
  }
  const entry = {
    key, type: 'popular', from: monthFrom, to: monthTo,
    name: String(winnerName || '').trim(),
    univ: String(winnerUniv || '').trim() || '무소속',
    votes: votes || 0,
    updatedAt: Date.now()
  };
  if (idx >= 0) arr[idx] = entry; else arr.push(entry);
  if (arr.length > 500) arr.splice(0, arr.length - 500);
  _b2MvpHistorySave(arr);
}
function _b2EnsurePopularMvpHistoryFresh() {
  try {
    if (typeof voteData === 'undefined' || !voteData) return;
    if (typeof _b2GenAllMonthRanges !== 'function' || typeof _b2FmtLocalYMD !== 'function') return;
    const monthRanges = _b2GenAllMonthRanges(_B2_MVP_SEASON_START);
    const today = _b2FmtLocalYMD(new Date());
    const _pl = (typeof players !== 'undefined' && Array.isArray(players)) ? players : [];
    monthRanges.forEach(r => {
      if (r.to === today) return; // 진행 중인 이번 달은 아직 확정하지 않음(투표 계속 바뀔 수 있음)
      const monthKey = r.from.slice(0, 7);
      const counts = voteData['mvp_' + monthKey];
      if (!counts || typeof counts !== 'object') { _b2SyncPopularMvpHistory(r.from, r.to, null); return; }
      let winner = null, winnerVotes = 0;
      Object.entries(counts).forEach(([name, n]) => {
        const v = Number(n) || 0;
        if (v > winnerVotes) { winner = name; winnerVotes = v; }
      });
      if (!winner || winnerVotes <= 0) { _b2SyncPopularMvpHistory(r.from, r.to, null); return; }
      const p = _pl.find(x => x && String(x.name || '').trim() === winner);
      _b2SyncPopularMvpHistory(r.from, r.to, winner, p ? p.univ : '', winnerVotes);
    });
  } catch (e) {}
}
try {
  window._b2SyncPopularMvpHistory = _b2SyncPopularMvpHistory;
  window._b2EnsurePopularMvpHistoryFresh = _b2EnsurePopularMvpHistoryFresh;
} catch (e) {}

// ─── MVP 아카이브 리스트 렌더 (브리핑 탭의 'MVP 아카이브' 모드에서 사용) ──
// 시즌 시작부터 지금까지 쌓인 su_mvp_history_v1 전체 기록을, 종류(주간/월간)와
// 대학 필터에 맞춰 카드 그리드로 그려준다. 기존 "대학별 에이스" 카드(b2w2-ace-*)
// 스타일을 그대로 재사용해 새 CSS 없이 톤을 맞췄다.
function _b2RenderMvpArchiveBody(entries, typeFilter, univFilter, univList) {
  const fmtD = s => String(s || '').slice(0, 10).replace(/-/g, '.');
  const filtered = (Array.isArray(entries) ? entries : []).filter(e => {
    if (typeFilter !== 'all' && e.type !== typeFilter) return false;
    if (univFilter !== '전체' && String(e.univ || '').trim() !== univFilter) return false;
    return true;
  });
  const _typeBtn = (key, label) => `<button type="button" class="b2w2-preset${typeFilter===key?' on':''}" onclick="_b2SetMvpArchiveType('${key}')">${label}</button>`;
  const filterBar = `
    <div class="b2w2-hdr">
      <span style="font-size:16px">🏆</span>
      <span style="font-size:14px;font-weight:900;color:var(--text1)">MVP 아카이브</span>
      <div class="b2w2-presetrow" style="margin:0">
        ${_typeBtn('all','전체')}
        ${_typeBtn('week','주간만')}
        ${_typeBtn('month','월간만')}
      </div>
      <select class="b2w2-sel" onchange="_b2SetMvpArchiveUniv(this.value)">
        <option value="전체"${univFilter==='전체'?' selected':''}>🏫 전체 대학</option>
        ${(univList || []).map(u => {
          const _n = (typeof escAttr === 'function' ? escAttr(u.name) : String(u.name || ''));
          const _nh = (typeof window.escHTML === 'function' ? window.escHTML(u.name) : String(u.name || ''));
          return `<option value="${_n}"${univFilter===u.name?' selected':''}>${_nh}</option>`;
        }).join('')}
      </select>
      <span style="font-size:var(--fs-caption);color:var(--text3);margin-left:auto">총 ${filtered.length}건</span>
      <button type="button" class="b2w2-preset" onclick="(function(){const bodies=[...document.getElementsByClassName('b2w2-mvp-arch-body')];const chevs=[...document.getElementsByClassName('b2w2-mvp-arch-chev')];const anyOpen=bodies.some(b=>b.style.display!=='none');bodies.forEach(b=>{b.style.display=anyOpen?'none':'';});chevs.forEach(c=>{c.textContent=anyOpen?'▶':'▼';});})()">전체 펼치기/접기</button>
    </div>`;

  if (!filtered.length) {
    return `${filterBar}<div class="b2w2-empty"><div style="font-size:28px;margin-bottom:8px">🏆</div>조건에 맞는 MVP 기록이 없습니다.<div style="font-size:var(--fs-caption);margin-top:4px">필터를 변경해보세요</div></div>`;
  }

  const _renderCard = (e) => {
    const col = (typeof gc === 'function' ? (gc(e.univ) || '#64748b') : '#64748b');
    const total = (e.wins || 0) + (e.losses || 0);
    const winRate = total > 0 ? Math.round((e.wins / total) * 1000) / 10 : 0;
    const nameEsc = String(e.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const player = (typeof players !== 'undefined' && Array.isArray(players))
      ? players.find(p => String(p?.name || '').trim() === String(e.name || '').trim())
      : null;
    const photo = player?.photo ? (typeof toHttpsUrl === 'function' ? toHttpsUrl(player.photo) : player.photo) : '';
    const nameSafe = (typeof window.escHTML === 'function' ? window.escHTML(e.name || '') : String(e.name || ''));
    const univSafe = (typeof window.escHTML === 'function' ? window.escHTML(e.univ || '') : String(e.univ || ''));
    const isMonth = e.type === 'month';
    // 주간(파랑) / 월간(골드)로 종류를 한눈에 구분
    const typeBg = isMonth ? 'var(--b2w-gold-soft)' : 'var(--b2w-tag-accent-bg)';
    const typeBorder = isMonth ? 'rgba(184,134,44,.35)' : 'var(--b2w-tag-accent-border)';
    const typeColor = isMonth ? 'var(--b2w-gold)' : 'var(--b2w-accent)';
    return `
      <div class="b2w2-ace-card" style="border-color:${col}22">
        <div class="b2w2-ace-head">
          <div class="b2w2-ace-univ">
            <span class="b2w2-ace-dot" style="background:${col}"></span>
            <span class="b2w2-ace-univ-name">${univSafe}</span>
          </div>
          <span class="b2w2-ace-rank" style="background:${typeBg};border-color:${typeBorder};color:${typeColor};font-weight:900">${isMonth ? '월간' : '주간'} MVP</span>
        </div>
        <div class="b2w2-ace-player">
          <div class="b2w2-ace-player-main">
            <div class="b2w2-ace-photo" style="--_c:${col}">
              ${photo ? `<img src="${photo}" alt="${nameSafe}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ''}
              <div class="b2w2-ace-photo-fallback" style="${photo?'display:none':''}">${String(e.name||'-').trim().slice(0,1)}</div>
            </div>
            <div style="min-width:0">
              <div class="b2w2-ace-player-name" onclick="openPlayerModal('${nameEsc}')">${nameSafe}</div>
              <div class="b2w2-ace-player-sub">
                <span>${e.wins||0}승 ${e.losses||0}패</span>
                <span style="color:${winRate>=60?'var(--green)':winRate>=50?'var(--b2w-accent)':'var(--gray)'}">승률 ${winRate}%</span>
              </div>
            </div>
          </div>
        </div>
        <div class="b2w2-ace-badges">
          <span class="b2w2-ace-badge">${fmtD(e.from)} ~ ${fmtD(e.to)}</span>
        </div>
      </div>`;
  };

  // 기록이 아무리 쌓여도 감당되도록 월별로 묶어서 접이식 섹션으로 보여준다.
  // 최근 2개월은 펼친 채로 시작하고, 그 이전 달은 헤더만 보이다가 클릭하면 펼쳐진다 —
  // "더보기"를 계속 눌러야 하는 방식 대신, 원하는 달을 바로 찾아 열어보는 방식.
  const _groups = new Map();
  filtered.forEach(e => {
    const ym = String(e.from || '').slice(0, 7); // 'YYYY-MM'
    if (!_groups.has(ym)) _groups.set(ym, []);
    _groups.get(ym).push(e);
  });
  const _ymKeys = [..._groups.keys()].sort((a, b) => b.localeCompare(a));
  const sections = _ymKeys.map((ym, idx) => {
    const list = _groups.get(ym);
    const weekN = list.filter(e => e.type === 'week').length;
    const monthN = list.filter(e => e.type === 'month').length;
    const [y, m] = ym.split('-');
    const label = `${y}년 ${parseInt(m, 10)}월`;
    const isOpen = idx < 2; // 최근 2개월은 기본으로 펼침
    const bodyId = `b2w2-mvp-arch-${ym}`;
    const chevId = `b2w2-mvp-arch-chev-${ym}`;
    return `
      <div class="b2w2-card" style="margin-bottom:10px">
        <div class="b2w2-card-head" onclick="(function(){const b=document.getElementById('${bodyId}');const c=document.getElementById('${chevId}');if(!b)return;const show=b.style.display==='none';b.style.display=show?'':'none';if(c)c.textContent=show?'▼':'▶';})()">
          <div class="b2w2-card-title">
            <span class="b2w2-card-dot" style="background:var(--b2w-accent)"></span>
            <div>
              <div class="b2w2-card-name" style="font-size:var(--fs-md)">${label}</div>
              <div class="b2w2-card-sub">
                <span style="color:var(--b2w-accent);font-weight:800">주간 ${weekN}건</span>
                <span style="color:var(--b2w-gold);font-weight:800">월간 ${monthN}건</span>
              </div>
            </div>
          </div>
          <span id="${chevId}" class="b2w2-card-chevron b2w2-mvp-arch-chev">${isOpen ? '▼' : '▶'}</span>
        </div>
        <div id="${bodyId}" class="b2w2-card-body b2w2-mvp-arch-body" style="${isOpen ? '' : 'display:none'}">
          <section class="b2w2-ace-list">${list.map(_renderCard).join('')}</section>
        </div>
      </div>`;
  }).join('');

  const cards = sections;

  return `${filterBar}<div style="margin-top:14px">${cards}</div>`;
}
try { window._b2RenderMvpArchiveBody = _b2RenderMvpArchiveBody; } catch (e) {}

// ─── 티어 뱃지 툴팁(순위 설명) ─────────────────
function _b2TierRankTooltip(tier) {
  try {
    const list = (typeof TIERS !== 'undefined' && Array.isArray(TIERS) && TIERS.length) ? TIERS : ['G','K','JA','J','S','0티어','1티어','2티어','3티어','4티어','5티어','6티어','7티어','8티어','유스','미정'];
    const idx = list.indexOf(tier);
    const order = list.join(' > ');
    if (idx === -1) return `티어 순위: ${order}`;
    return `티어 순위(높음→낮음): ${order}\n현재 "${tier}" = 상위 ${idx + 1}번째 등급`;
  } catch (e) { return ''; }
}
try { window._b2TierRankTooltip = _b2TierRankTooltip; } catch (e) {}

// ─── 최근 폼 렌더 ─────────────────────────────
function _b2WeeklyForm(hist) {
  const sorted = [...hist].sort((a,b)=>{
    const da=parseInt(String(a.date||'').replace(/[-\.\/]/g,''))||0;
    const db=parseInt(String(b.date||'').replace(/[-\.\/]/g,''))||0;
    return da!==db?da-db:(a.time||0)-(b.time||0);
  }).slice(-5);
  const SLOTS = 5;
  const pad = SLOTS - sorted.length; // 컬럼 정렬을 위해 폭은 5칸 고정하되, 경기 없는 슬롯은
  // (2026-08-24) 회색 점으로 채우지 않고 투명하게 비워 "실제 있는 경기만" 보이게 한다.
  let out = '';
  for (let i = 0; i < pad; i++) {
    out += `<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;background:transparent;flex-shrink:0"></span>`;
  }
  out += sorted.map(h => {
    const c = h.result==='승'?'var(--win-col,#dc2626)':h.result==='패'?'var(--lose-col,#2563eb)':'#94a3b8';
    const t = h.result==='승'?'W':h.result==='패'?'L':'-';
    return `<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;background:${c};font-size:9px;color:#fff;font-weight:900;flex-shrink:0">${t}</span>`;
  }).join('');
  return out;
}

// ─── 대학별 전적 순위표 ────────────────────────
function _b2WeeklyBarChart(univStats) {
  const visible = univStats.filter(ud => ud.tg > 0).slice(0, 10);
  if (!visible.length) return '';
  const maxGames = Math.max(...visible.map(ud => ud.tg), 1);
  const MEDAL = ['gold', 'silver', 'bronze'];

  const rows = visible.map((ud, i) => {
    const color = (gc ? gc(ud.u.name) : '#64748b') || '#64748b';
    const totalPct = Math.max(4, Math.round(ud.tg / maxGames * 100));
    const winPct   = ud.tg > 0 ? Math.round(ud.tw / ud.tg * 100) : 0;
    const lossPct  = Math.max(0, 100 - winPct);
    const wr = ud.wr !== null ? `${ud.wr}%` : '-';
    const wrColor = ud.wr===null?'#94a3b8':ud.wr>=60?'#10b981':ud.wr>=40?'#f59e0b':'#ef4444';
    const rankCls = MEDAL[i] || 'plain';
    const nameEsc = (typeof window.escHTML==='function'?window.escHTML(ud.u.name):String(ud.u.name||''));
    const nameAttr = ud.u.name.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    const logo = typeof gUI==='function' ? gUI(ud.u.name,'20px') : '';
    return `
      <div class="b2w2-rank-row" style="--rank-c:${color}" onclick="if(typeof openUnivModal==='function')openUnivModal('${nameAttr}')">
        <div class="b2w2-rank-badge ${rankCls}">${i+1}</div>
        <span class="b2w2-rank-logo">${logo}</span>
        <div class="b2w2-rank-main">
          <div class="b2w2-rank-top">
            <span class="b2w2-rank-name">${nameEsc}</span>
            <span class="b2w2-rank-wr" style="color:${wrColor}">${wr}</span>
          </div>
          <div class="b2w2-rank-track">
            <div class="b2w2-rank-track-fill" style="width:${totalPct}%">
              <div class="b2w2-rank-bar-win" style="width:${winPct}%;background:linear-gradient(90deg, color-mix(in srgb, ${color} 75%, white) 0%, ${color} 55%, color-mix(in srgb, ${color} 70%, black) 100%)"></div>
              <div class="b2w2-rank-bar-loss" style="width:${lossPct}%;background:linear-gradient(90deg, color-mix(in srgb, ${color} 75%, white) 0%, ${color} 55%, color-mix(in srgb, ${color} 70%, black) 100%)"></div>
            </div>
          </div>
          <div class="b2w2-rank-bottom">
            <span style="color:${color};font-weight:800">${ud.tw}승</span>
            <span style="opacity:.65">${ud.tl}패</span>
            <span class="b2w2-rank-dot">·</span>
            <span>${ud.tg}전</span>
            <span class="b2w2-rank-dot">·</span>
            <span>${ud.active.length}명</span>
          </div>
        </div>
      </div>`;
  }).join('');

  return `<div class="b2w2-rank-list">${rows}</div>`;
}

// ─── 종족별 통계 렌더 ─────────────────────────
function _b2WeeklyRaceStats(raceCount) {
  const races = [
    { key:'P', label:'프로토스', ico:'P', color:'#8b5cf6' },
    { key:'T', label:'테란',     ico:'T', color:'#3b82f6' },
    { key:'Z', label:'저그',     ico:'Z', color:'#f59e0b' }
  ];
  const rows = races.map(({ key, label, ico, color }) => {
    const { w, l } = raceCount[key];
    const t = w + l;
    const wr = t ? Math.round(w/t*100) : null;
    const wrColor = wr===null ? '#94a3b8' : wr>=60 ? '#10b981' : wr>=40 ? '#f59e0b' : '#ef4444';
    return `<div class="b2w2-race-row" style="--race-c:${color}">
      <div class="b2w2-race-cell b2w2-race-cell-main">
        <span style="font-size:var(--fs-base);width:20px;text-align:center;flex-shrink:0;font-weight:900;color:${color}">${ico}</span>
        <span style="font-size:var(--fs-caption);font-weight:800;color:var(--text2);white-space:nowrap">${label}</span>
      </div>
      <div class="b2w2-race-cell"><span class="b2w2-race-pill win">${w}</span></div>
      <div class="b2w2-race-cell"><span class="b2w2-race-pill loss">${l}</span></div>
      <div class="b2w2-race-cell"><span class="b2w2-race-count">${t}</span></div>
      <div class="b2w2-race-cell"><span class="b2w2-race-rate" style="color:${wrColor};border-color:${color}2e;background:${color}10">${wr!==null?`${wr}%`:'-'}</span></div>
    </div>`;
  }).join('');
  return `<div class="b2w2-race-table">
    <div class="b2w2-race-head">
      <span>상대 종족</span>
      <span>승</span>
      <span>패</span>
      <span>총전</span>
      <span>승률</span>
    </div>
    ${rows}
  </div>`;
}

// ─── 이전주 비교 배지 ─────────────────────────
function _b2WeeklyDelta(curr, prev) {
  if (prev === null || curr === null) return '';
  const d = curr - prev;
  // (2026-08-24) d===0일 때 "100% ━ 100%"처럼 같은 숫자를 대시로 이어붙여
  // 보여주던 걸, 증가/감소 케이스처럼 "vs 전주" 접미사를 붙이고 숫자 반복 대신
  // "변동없음" 문구로 바꿔서 세 상태(증가·감소·동일) 표기를 하나의 형식으로 통일.
  if (d === 0) return `<span style="font-size:10px;color:var(--text3);margin-left:4px">━ 변동없음</span><span style="font-size:10px;color:var(--text3);margin-left:2px">vs 전주</span>`;
  const arrow = d > 0 ? '▲' : '▼';
  const col   = d > 0 ? '#10b981' : '#ef4444';
  return `<span style="font-size:10px;font-weight:800;color:${col};margin-left:4px">${arrow}${Math.abs(d)}%</span><span style="font-size:10px;color:var(--text3);margin-left:2px">vs 전주</span>`;
}

// ═══════════════════════════════════════════════
//  메인 렌더 함수
// ═══════════════════════════════════════════════
