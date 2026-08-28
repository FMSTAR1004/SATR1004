/* ══════════════════════════════════════════════════════════════
   탭 표시 관리(TabVis) — 탭/하위탭/모드 단위로 PC·모바일 노출 ON/OFF
   - OFF: 로그인(관리자) 상태가 아니면 해당 버튼/요소가 완전히 사라짐(존재 자체를 숨김)
         로그인 상태면 평소처럼 계속 보임(관리자는 항상 접근 가능)
   - 저장: localStorage su_tab_visibility_v1 = { [key]: {pc:1|0, mobile:1|0} }
   - 설정 UI(트리+토글)는 js/settings-render-sec4.js 의 'tabvis' 섹션에서 렌더
   ══════════════════════════════════════════════════════════════ */
(function () {
  if (window.TabVis) return;

  const KEY = 'su_tab_visibility_v1';

  // 트리 레지스트리: 설정 화면에 표시할 계층 구조(탭 > 하위탭 > 하위의하위탭/모드)
  // kind: 'tab' | 'sub' | 'sub2' | 'mode' — 표시용 구분자일 뿐 로직에는 영향 없음.
  // 새 항목을 실제로 숨기려면: (1) 아래 TREE에 등록 + (2) 렌더 코드에서
  //   TabVis.visible('키') 또는 TabVis.gate('키', html) 로 감싸면 됨.
  const TREE = [
    // 특정 메인탭 하위가 아니라 사이트 어디서든(현황판/통계/경기상세/대전기록 등) 열릴 수 있는
    // 상세 팝업이라 특정 탭의 children으로 넣지 않고 독립 그룹으로 둔다 — children으로 넣으면
    // 그 탭 전체를 껐을 때 다른 탭에서 여는 팝업까지 같이 숨겨지는 의도치 않은 연쇄가 생긴다.
    {
      key: 'popup.detail', label: '🪟 상세 팝업창', kind: 'tab', children: [
        { key: 'popup.player', label: '🙋 스트리머 상세 팝업', kind: 'sub' },
        { key: 'popup.univ', label: '🎓 대학 상세 팝업', kind: 'sub' },
        { key: 'popup.matchdetail', label: '🎮 경기 상세 팝업', kind: 'sub' },
        { kind: 'divider', label: '🎴 공유 카드' },
        { key: 'popup.sharecard.player', label: '🙋 스트리머 공유카드', kind: 'sub' },
        { key: 'popup.sharecard.univ', label: '🎓 대학 공유카드', kind: 'sub' },
        { key: 'popup.sharecard.matchdetail', label: '🎮 경기 상세 팝업 공유카드', kind: 'sub' },
      ]
    },
    { key: 'main.total', label: '📋 스트리머', kind: 'tab', children: [
        { key: 'total.mode.gallery', label: '🪪 카드형 보기', kind: 'mode' },
        {
          key: 'total.mode.focus', label: '🧾 상세형 보기', kind: 'mode', children: [
            { key: 'total.mode.focus.hero', label: '🖼️ 기본형', kind: 'mode' },
            { key: 'total.mode.focus.photo', label: '📋 포토형', kind: 'mode' },
          ]
        },
        { key: 'total.mode.table', label: '☰ 리스트형 보기', kind: 'mode' },
        { key: 'total.mode.simple', label: '✨ 심플형 보기', kind: 'mode' },
        { key: 'total.mode.designskin', label: '🎨 디자인/레이아웃/UI 스킨', kind: 'mode' },
      ]
    },
    {
      key: 'main.board2', label: '📊 현황판', kind: 'tab', children: [
        { key: 'b2.weekly', label: '📅 브리핑', kind: 'sub' },
        {
          key: 'b2.live', label: '📺 라이브', kind: 'sub', children: [
            { key: 'b2.live.mode.card', label: '🖼️ 카드형', kind: 'mode' },
            { key: 'b2.live.mode.theater', label: '🎬 시청형', kind: 'mode' },
          ]
        },
        {
          key: 'b2.lineup', label: '🎽 라인업', kind: 'sub', children: [
            { key: 'b2.lineup.mode.default', label: '🖼️ 기본 카드 모드', kind: 'mode' },
            { key: 'b2.lineup.mode.stat', label: '📊 통계카드 모드', kind: 'mode' },
            { key: 'b2.lineup.mode.table', label: '🗂️ 테이블 모드', kind: 'mode' },
            { key: 'b2.lineup.mode.intro', label: '🎬 애니메이션 인트로 재생', kind: 'mode' },
          ]
        },
        {
          key: 'b2.univ', label: '🏟️ 대학별', kind: 'sub', children: [
            { key: 'b2.univ.hoverpopup', label: '스트리머 호버 팝업', kind: 'sub2' },
            { key: 'b2.univ.mode.default', label: '🖼️ 기본 모드', kind: 'mode' },
            { key: 'b2.univ.mode.poster', label: '🖼️ 포스터 모드', kind: 'mode' },
            { key: 'b2.univ.mode.glass', label: '✨ 글래스 모드', kind: 'mode' },
            { key: 'b2.univ.mode.table', label: '📋 테이블 모드', kind: 'mode' },
            { key: 'b2.univ.mode.designskin', label: '🎨 디자인모드 스킨', kind: 'mode' },
          ]
        },
        { key: 'b2.femco', label: '🧩 펨코', kind: 'sub' },
        {
          key: 'b2.free', label: '🚶 무소속', kind: 'sub', children: [
            { key: 'b2.free.mode.default', label: '🖼️ 기본', kind: 'mode' },
            { key: 'b2.free.mode.stat', label: '📊 통계카드', kind: 'mode' },
            { key: 'b2.free.mode.table', label: '🗂️ 테이블', kind: 'mode' },
          ]
        },
        { key: 'b2.players', label: '프로필 보기', kind: 'sub' },
        { key: 'b2.ranking', label: '🥇 랭킹', kind: 'sub' },
        { key: 'b2.heatmap', label: '🗺️ 히트맵', kind: 'sub' },
        { key: 'b2.bubble', label: '🌐 버블맵', kind: 'sub' },
        { key: 'b2.summary', label: '📊 요약', kind: 'sub' },
        { key: 'b2.old', label: '📊 구현황판', kind: 'sub' },
      ]
    },
    {
      key: 'main.tier', label: '🎯 티어 순위표', kind: 'tab', children: [
        { key: 'tier.mode.magazine', label: '📷 매거진/룩북 뷰', kind: 'mode' },
        { key: 'tier.mode.podium', label: '🏆 포디움 뷰', kind: 'mode' },
        { key: 'tier.mode.tiergroup', label: '🎖️ 티어별 그룹 뷰', kind: 'mode' },
        { key: 'tier.mode.compact', label: '📝 컴팩트 뷰', kind: 'mode' },
      ]
    },
    // 대전기록/대회/프로리그대회 "보기모드"(기본/그리드/컴팩트/방송형 등)는
    // 아래 _cfgTabVisSectionHTML()의 "🎛️ 대전기록/대회/프로리그대회 보기모드" 표에서
    // mode.<탭id>.<모드id> 키로 이미 전부 관리되므로 여기서는 중복 등록하지 않음.
    // 여기 children은 대전기록/대회 탭 "내부 서브탭 네비게이션" 자체를 관리한다(history-hist-nav.js/competition-core.js).
    {
      key: 'main.hist', label: '🗂️ 대전 기록', kind: 'tab', children: [
        { kind: 'divider', label: '종합' },
        { key: 'hist.sub.all', label: '전체 통합', kind: 'sub' },
        { key: 'hist.sub.psearch', label: '스트리머별 검색', kind: 'sub' },
        { kind: 'divider', label: '개인' },
        { key: 'hist.sub.ind', label: '🎮 개인전', kind: 'sub' },
        { key: 'hist.sub.gj', label: '⚔️ 끝장전', kind: 'sub' },
        { kind: 'divider', label: '팀경기' },
        { key: 'hist.sub.civil', label: '⚔️ 시빌워', kind: 'sub' },
        { key: 'hist.sub.mini', label: '⚡ 미니대전', kind: 'sub' },
        { key: 'hist.sub.univm', label: '🏟️ 대학대전', kind: 'sub' },
        { key: 'hist.sub.ck', label: '🤝 대학CK', kind: 'sub' },
        { kind: 'divider', label: '대회' },
        { key: 'hist.sub.tourney', label: '🎖️ 대회(토너먼트)', kind: 'sub' },
        { key: 'hist.sub.tiertour', label: '🎯 티어대회', kind: 'sub' },
        { kind: 'divider', label: '프로리그' },
        { key: 'hist.sub.pro', label: '🏅 프로리그 일반', kind: 'sub' },
        { key: 'hist.sub.progj', label: '⚔️ 프로리그 끝장전', kind: 'sub' },
        { key: 'hist.sub.procomp', label: '🏆 프로리그 대회 기록', kind: 'sub' },
      ]
    },
    { key: 'main.ind', label: '⚔️ 개인전/끝장전', kind: 'tab' },
    { key: 'main.univm', label: '🏟️ 대학전', kind: 'tab' },
    {
      key: 'main.comp', label: '🏆 대회/티어', kind: 'tab', children: [
        { key: 'comp.sub.normal', label: '🎮 일반', kind: 'sub' },
        { key: 'comp.sub.league', label: '📅 조별리그 일정', kind: 'sub' },
        { key: 'comp.sub.grprank', label: '📊 조별 순위', kind: 'sub' },
        { key: 'comp.sub.tour', label: '🗂️ 대진표', kind: 'sub' },
        { key: 'comp.sub.tourschedule', label: '📋 대진표 기록', kind: 'sub' },
        { key: 'comp.sub.comprank', label: '🏅 개인 순위', kind: 'sub' },
        { key: 'comp.sub.compbrief', label: '📰 대회 브리핑', kind: 'sub' },
        { key: 'comp.sub.tiertour', label: '🎯 티어대회(티어대회 선택 시)', kind: 'sub' },
        { key: 'tiertour.sub.brief', label: '📰 티어대회 브리핑', kind: 'sub' },
      ]
    },
    { key: 'main.pro', label: '🥇 프로리그', kind: 'tab', children: [
        { key: 'pro.sub.brief', label: '📰 프로리그 브리핑', kind: 'sub' },
        { key: 'progj.sub.brief', label: '📰 프로 끝장전 브리핑', kind: 'sub' },
        { key: 'procomp.sub.brief', label: '📰 프로리그 대회 브리핑', kind: 'sub' },
      ]
    },
    {
      key: 'main.stats', label: '📈 통계', kind: 'tab', children: [
        // ── 🏆 개인 ──
        { kind: 'divider', label: '🏆 개인' },
        { key: 'stats.overview', label: '🏛️ 종합', kind: 'sub' },
        { key: 'stats.tierRank', label: '🚀 티어 랭킹', kind: 'sub' },
        { key: 'stats.levelRank', label: '🎮 레벨/등급 순위표', kind: 'sub' },
        { key: 'stats.starsystem', label: '⭐ 스타시스템', kind: 'sub' },
        { key: 'stats.promosim', label: '🔮 승급 시뮬레이션', kind: 'sub' },
        { key: 'stats.growth', label: '📈 성장 그래프(ELO/누적승률)', kind: 'sub' },
        { key: 'stats.award', label: '🏆 이번 주/달 MVP', kind: 'sub' },
        { key: 'stats.records', label: '🎖️ 최다 기록(연속기록 포함)', kind: 'sub' },
        { key: 'stats.killer', label: '🗡️ 킬러/피해자', kind: 'sub' },
        { key: 'stats.playervs', label: '⚔️ 스트리머 비교', kind: 'sub' },
        // ── 🏛️ 대학 ──
        { kind: 'divider', label: '🏛️ 대학' },
        { key: 'stats.radar', label: 'ℹ️ 정보', kind: 'sub' },
        { key: 'stats.univcompare', label: '⚔️ 대학비교', kind: 'sub' },
        { key: 'stats.univmatrix2', label: '🏛️ 대학 매트릭스', kind: 'sub' },
        { key: 'stats.univstat', label: '🏛️ 대학별 기록', kind: 'sub' },
        { key: 'stats.univrank', label: '🏛️ 대학별 포인트', kind: 'sub' },
        // ── 📊 경기 ──
        { kind: 'divider', label: '📊 경기' },
        { key: 'stats.period', label: '🗓️ 주간/월간 분석', kind: 'sub' },
        { key: 'stats.mismatch', label: '⚡ 미스매치', kind: 'sub' },
        { key: 'stats.heatmap', label: '📅 활동 히트맵', kind: 'sub' },
        { key: 'stats.tierwin', label: '🎯 티어별 승률(개인)', kind: 'sub' },
        { key: 'stats.tiermatch', label: '🎖️ 티어별 승률(팀전)', kind: 'sub' },
        { key: 'stats.maprank', label: '🗺️ 맵별 특화', kind: 'sub' },
        { key: 'stats.race', label: '⚔️ 종족 승률', kind: 'sub' },
        { key: 'stats.racetrend', label: '🔬 종족 트렌드', kind: 'sub' },
        { key: 'stats.seasonal', label: '📅 요일/시즌 승률', kind: 'sub' },
        // ── 🔍 리포트 ──
        { kind: 'divider', label: '🔍 리포트' },
        { key: 'stats.preport', label: '📺 스트리머 리포트', kind: 'sub' },
        { key: 'stats.ureport', label: '🏛️ 대학 리포트', kind: 'sub' },
        { key: 'stats.sharecard', label: '🎴 공유 카드', kind: 'sub' },
        { key: 'stats.csvexport', label: '📥 CSV 내보내기', kind: 'sub' },
      ]
    },
    { key: 'main.cal', label: '🗓️ 캘린더', kind: 'tab' },
    {
      key: 'main.roulette', label: '🎰 룰렛/게임', kind: 'tab', children: [
        // ── 🎰 룰렛·추첨 ──
        { kind: 'divider', label: '🎰 룰렛·추첨' },
        { key: 'roulette.player', label: '🎰 구슬뽑기', kind: 'sub' },
        { key: 'roulette.map', label: '🗺️ 맵뽑기', kind: 'sub' },
        { key: 'roulette.ladder', label: '🪜 사다리', kind: 'sub' },
        { key: 'roulette.duck', label: '🐥 경주', kind: 'sub' },
        { key: 'roulette.wheel', label: '🎡 휠', kind: 'sub' },
        { key: 'roulette.ppopgi', label: '🎁 뽑기', kind: 'sub' },
        { key: 'roulette.teamsplit', label: '👥 팀나누기', kind: 'sub' },
        { key: 'roulette.bracket', label: '🏆 대진표', kind: 'sub' },
        { key: 'roulette.marble', label: '🔮 핀볼룰렛', kind: 'sub' },
        { key: 'roulette.billiard', label: '🎱 당구브레이크', kind: 'sub' },
        // ── 🎮 미니게임 ──
        { kind: 'divider', label: '🎮 미니게임' },
        { key: 'roulette.teammatch', label: '🧩 소속매칭', kind: 'sub' },
        { key: 'roulette.tiermatch', label: '🎖️ 티어매칭', kind: 'sub' },
        { key: 'roulette.quiz', label: '🖼️ 얼굴맞추기', kind: 'sub' },
        { key: 'roulette.memory', label: '🃏 짝맞추기', kind: 'sub' },
        { key: 'roulette.mole', label: '🐹 두더지', kind: 'sub' },
        { key: 'roulette.claw', label: '🪆 인형뽑기', kind: 'sub' },
        { key: 'roulette.omok', label: '⚫⚪ 오목', kind: 'sub' },
        { key: 'roulette.janggi', label: '♟️ 장기', kind: 'sub' },
        { key: 'roulette.othello', label: '🟢 오델로', kind: 'sub' },
      ]
    },
  ];

  function _load() {
    try { return (typeof J === 'function' ? (J(KEY) || {}) : (JSON.parse(localStorage.getItem(KEY) || '{}') || {})); }
    catch (e) { return {}; }
  }
  function _save(m) {
    try {
      if (typeof _lsSave === 'function') _lsSave(KEY, m);
      else localStorage.setItem(KEY, JSON.stringify(m));
    } catch (e) { }
    try { if (window.SettingsStore && typeof window.SettingsStore.markPrefsChanged === 'function') window.SettingsStore.markPrefsChanged(); } catch (e) { }
    // [FIX-TABVIS-BROADCAST] 이 앱의 실제 "다른 기기/전체 방문자 반영" 경로는
    // GitHub Gist가 아니라 Firebase 실시간 동기화(saveCfg → fbUpdate → appSettings.ls →
    // 모든 접속자의 onFirebaseLoad → _applyCloudData)다. 다른 su_* 설정(티어/맵/대학 등)은
    // 전부 saveCfg()를 통해 이 경로를 타는데, TabVis만 지금까지 여기 연결이 안 돼 있어서
    // 스위치를 껐다 켜도 Firebase로 아예 전송되지 않았다. saveCfg()를 그대로 재사용하면
    // 별도 설정(Gist ID/토큰) 없이도 기존에 이미 작동 중이던 방식으로 바로 반영된다.
    try { if (typeof saveCfg === 'function') saveCfg(); } catch (e) { }
  }
  function _isMobile() { try { return window.innerWidth <= 768; } catch (e) { return false; } }
  function _loggedIn() {
    try { return !!(typeof isLoggedIn !== 'undefined' ? isLoggedIn : window.isLoggedIn); }
    catch (e) { return false; }
  }

  function _flatten(nodes, out) {
    out = out || [];
    (nodes || []).forEach(n => {
      if (n.kind !== 'divider') out.push(n); // 구분선(divider)은 토글 상태가 없으므로 FLAT 조회 대상에서 제외
      if (n.children) _flatten(n.children, out);
    });
    return out;
  }
  const FLAT = _flatten(TREE);

  // [TABVIS-CASCADE] key -> 직계 부모 key 맵. TREE의 children 중첩 구조를 그대로 반영해서
  // "상위가 OFF면 하위도 같이 숨겨져야 한다"를 계산할 때 사용한다(구분선은 부모가 되지 않음).
  const PARENT_KEY = {};
  (function _buildParents(nodes, parent) {
    (nodes || []).forEach(n => {
      if (n.kind !== 'divider' && n.key) {
        if (parent) PARENT_KEY[n.key] = parent;
        if (n.children) _buildParents(n.children, n.key);
      } else if (n.children) {
        _buildParents(n.children, parent); // 구분선은 부모로 취급하지 않고 그대로 통과
      }
    });
  })(TREE, null);

  // 대전기록/대회/프로리그대회 "보기모드"(mode.<탭id>.<모드id>)는 TREE에 등록되지 않고
  // js/settings-tabvis-render.js _tvModeGroups()의 tabDefs에서 카테고리별로 동적 생성된다.
  // 그 카테고리 매핑을 그대로 미러링해서 상위 메인탭 key를 찾는다.
  // (_tvModeGroups()의 tabDefs가 바뀌면 이 표도 함께 갱신할 것)
  const MODE_TAB_CATEGORY = {
    all: 'hist', histtourney: 'hist', histtt: 'hist',
    ind: 'ind', gj: 'ind', progj: 'ind',
    mini: 'univm', civil: 'univm', ck: 'univm', univm: 'univm',
    cpleague: 'comp', cpbkt: 'comp', cpnormal: 'comp', ttbktrecords: 'comp', ttgrprecords: 'comp', ttrecords: 'comp',
    pro: 'pro', pcleague: 'pro', pctourmatch: 'pro', pcteam: 'pro', pcgj: 'pro',
  };
  // key의 전체 상위 체인(부모, 조부모, ...)을 배열로 반환(가까운 순).
  function _ancestors(key) {
    const out = [];
    if (key.indexOf('mode.') === 0) {
      const tabId = key.split('.')[1];
      const cat = MODE_TAB_CATEGORY[tabId];
      if (cat) out.push('main.' + cat);
      return out;
    }
    let cur = PARENT_KEY[key];
    while (cur) { out.push(cur); cur = PARENT_KEY[cur]; }
    return out;
  }

  function getState(key) {
    const m = _load();
    const v = m[key];
    return { pc: (v && v.pc === 0) ? 0 : 1, mobile: (v && v.mobile === 0) ? 0 : 1 };
  }
  function setState(key, patch) {
    const m = _load();
    const cur = m[key] || { pc: 1, mobile: 1 };
    m[key] = {
      pc: ('pc' in patch) ? (patch.pc ? 1 : 0) : cur.pc,
      mobile: ('mobile' in patch) ? (patch.mobile ? 1 : 0) : cur.mobile,
    };
    _save(m);
    try { apply(); } catch (e) { }
    try { if (typeof curTab !== 'undefined' && curTab === 'cfg' && typeof render === 'function') render(); } catch (e) { }
  }
  function resetAll() {
    _save({});
    try { apply(); } catch (e) { }
    try { if (typeof curTab !== 'undefined' && curTab === 'cfg' && typeof render === 'function') render(); } catch (e) { }
  }

  // 특정 노드 + 그 하위(children) 전체를 한 번에 켜기/끄기 (설정 UI의 "그룹 전체" 버튼용)
  function _descKeys(node, out) {
    out = out || [];
    if (node.kind !== 'divider') out.push(node.key); // 구분선은 실제 저장 키가 없으므로 제외(그렇지 않으면 'undefined' 키가 저장됨)
    (node.children || []).forEach(c => _descKeys(c, out));
    return out;
  }
  function setGroup(key, patch) {
    const node = FLAT.find(n => n.key === key);
    if (!node) return;
    const keys = _descKeys(node);
    const m = _load();
    keys.forEach(k => {
      const cur = m[k] || { pc: 1, mobile: 1 };
      m[k] = {
        pc: ('pc' in patch) ? (patch.pc ? 1 : 0) : cur.pc,
        mobile: ('mobile' in patch) ? (patch.mobile ? 1 : 0) : cur.mobile,
      };
    });
    _save(m);
    try { apply(); } catch (e) { }
    try { if (typeof curTab !== 'undefined' && curTab === 'cfg' && typeof render === 'function') render(); } catch (e) { }
  }
  // 노드(+하위 전체)가 전부 ON인지 확인 (그룹 버튼의 현재 상태 표시용)
  function groupAllOn(key, field) {
    const node = FLAT.find(n => n.key === key);
    if (!node) return true;
    return _descKeys(node).every(k => getState(k)[field]);
  }
  // TREE에 등록되지 않은 임의의 키 목록(예: 동적 모드 그룹)을 한 번에 켜기/끄기
  function setMany(keys, patch) {
    if (!Array.isArray(keys) || !keys.length) return;
    const m = _load();
    keys.forEach(k => {
      const cur = m[k] || { pc: 1, mobile: 1 };
      m[k] = {
        pc: ('pc' in patch) ? (patch.pc ? 1 : 0) : cur.pc,
        mobile: ('mobile' in patch) ? (patch.mobile ? 1 : 0) : cur.mobile,
      };
    });
    _save(m);
    try { apply(); } catch (e) { }
    try { if (typeof curTab !== 'undefined' && curTab === 'cfg' && typeof render === 'function') render(); } catch (e) { }
  }
  function allOn(keys, field) {
    if (!Array.isArray(keys) || !keys.length) return true;
    return keys.every(k => getState(k)[field]);
  }

  // key가 미등록이어도 항상 동작(등록 여부와 무관하게 저장된 값 기준으로 판단)
  // [TABVIS-CASCADE] 자기 자신뿐 아니라 상위(부모) 체인도 함께 확인한다.
  // 상위 중 하나라도 OFF면(비로그인 기준) 하위가 개별적으로 ON이어도 숨겨진다.
  function visible(key) {
    if (!key) return true;
    const chain = [key].concat(_ancestors(key));
    for (let i = 0; i < chain.length; i++) {
      const st = getState(chain[i]);
      const on = _isMobile() ? st.mobile : st.pc;
      if (!on) return _loggedIn();
    }
    return true;
  }
  function gate(key, html) {
    return visible(key) ? html : '';
  }
  // 배열형 탭 정의({id,...})를 id 접두사(prefix)로 필터링
  function filterDefs(defs, prefix, idField) {
    idField = idField || 'id';
    if (!Array.isArray(defs)) return defs;
    return defs.filter(it => visible(prefix + '.' + it[idField]));
  }

  // 메인 탭바(.tab 버튼, index.html)에 즉시 적용
  function apply() {
    try {
      document.querySelectorAll('.tab[onclick*="sw("]').forEach(btn => {
        try {
          const oc = btn.getAttribute('onclick') || '';
          const m = oc.match(/sw\(['"]([^'"]+)['"]/);
          const id = m ? m[1] : '';
          if (!id) return;
          const key = 'main.' + id;
          if (!FLAT.some(n => n.key === key)) return; // 등록되지 않은(고정) 탭은 건드리지 않음
          btn.style.display = visible(key) ? '' : 'none';
        } catch (e) { }
      });
    } catch (e) { }
  }

  // 구버전 호환(1회 이전): "🖼️ 프로필 이미지 모양" 섹션에 있던 단일 on/off 스위치
  // (su_popup_player_enabled / su_popup_univ_enabled — PC/모바일 공통 + 로그인 여부와
  // 무관하게 전체 사용자에게 숨김)를 이 트리 기반 시스템(PC/모바일 개별 + 비로그인
  // 사용자에게만 숨김)으로 옮겨온다. 옛 스위치가 꺼져 있었다면 그 값을 그대로 반영하고,
  // 이후로는 이 트리 값이 유일한 기준이 된다.
  try {
    const MIG_KEY = 'su_tv_mig_popup_v1';
    if (!localStorage.getItem(MIG_KEY)) {
      if (localStorage.getItem('su_popup_player_enabled') === '0') setState('popup.player', { pc: false, mobile: false });
      if (localStorage.getItem('su_popup_univ_enabled') === '0') setState('popup.univ', { pc: false, mobile: false });
      localStorage.setItem(MIG_KEY, '1');
    }
  } catch (e) { }

  window.addEventListener('resize', () => { try { apply(); } catch (e) { } });
  document.addEventListener('DOMContentLoaded', () => { try { apply(); } catch (e) { } });

  window.TabVis = { KEY, TREE, FLAT, getState, setState, resetAll, setGroup, groupAllOn, setMany, allOn, visible, gate, filterDefs, apply, isMobile: _isMobile, isLoggedIn: _loggedIn };
})();
