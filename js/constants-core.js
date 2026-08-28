/* ══════════════════════════════════════════════════════════════
   상수 - 코어 저장소 유틸 (J, _lsSave, 데이터버전체크) (constants.js 에서 분리, 2026-07-30)
   ══════════════════════════════════════════════════════════════ */

/* ══════════════════════════════════════
   CONSTANTS - 티어 순서: god > king > jack > joker > spade > 0티어 > 1티어 ...
══════════════════════════════════════ */

// [FIX-18] J()와 _lsSave()를 파일 최상단으로 이동.
// 기존 위치: 1088줄 (function 호이스팅으로 동작은 했으나 정의를 찾으려면 1000줄 스크롤 필요)
// localStorage JSON/LZString 로드 헬퍼 — 파일 전체에서 사용
function J(k){
  try{
    const v=localStorage.getItem(k);
    if(!v)return null;
    if(typeof LZString!=='undefined'){
      try{return JSON.parse(v);}catch{
        const d=LZString.decompressFromUTF16(v);
        return d?JSON.parse(d):null;
      }
    }
    return JSON.parse(v);
  }catch{return null;}
}
function _lsSave(k,obj){
  const s=JSON.stringify(obj);
  if(typeof LZString!=='undefined'){
    localStorage.setItem(k,LZString.compressToUTF16(s));
  }else{
    localStorage.setItem(k,s);
  }
}

// 데이터 버전 관리 - 캐시 무효화용 (데이터 구조 변경 시 버전 증가)
const DATA_VERSION = 2;
try{ window.SU_STATS_JS_V = window.SU_STATS_JS_V || '20260824-filtermove1'; }catch(e){}

// (요청) 특정 탭들은 필터 영역을 기본으로 항상 펼친 상태로 유지
// - 개인/끝장전, 대학전, 대회/티어, 프로리그, 룰렛/게임
// (2026-08-24) 통계탭은 매번 필터 바가 계속 펼쳐져 있는 게 번거롭다는 요청으로
// 제외했다 — 이제 통계탭은 다시 기본 접힘 + 좌측 "🔍 필터" 버튼으로 펼치는 방식으로 동작.
try{
  window._shouldLockSubFilter = window._shouldLockSubFilter || function(ctx){
    const t = String(ctx||'').trim();
    const set = new Set(['ind','gj','univm','mini','civil','ck','comp','tiertour','pro','progj','roulette']);
    return set.has(t);
  };
}catch(e){}

// 캐시 관리 함수
function _checkDataVersion(){
  try{
    // 세션 스토리지에 체크 완료 플래그가 있으면 스킵
    if(sessionStorage.getItem('su_version_checked') === 'true') return;
    
    const savedVer = Number(localStorage.getItem('su_data_version')) || 0;
    if(savedVer !== DATA_VERSION){
      window.LOG('Cache', '데이터 버전 변경됨:', savedVer, '->', DATA_VERSION, '- 캐시 초기화');
      _clearCacheByVersionChange();
    }else{
      // 버전이 같으면 체크 완료 플래그 설정
      sessionStorage.setItem('su_version_checked', 'true');
    }
  }catch(e){
    console.error('[Cache] 버전 확인 실패:', e);
  }
}
try{ _checkDataVersion(); }catch(e){}

function _clearCacheByVersionChange(){
  try{
    // 먼저 새 버전을 저장하여 무한 루프 방지
    localStorage.setItem('su_data_version', String(DATA_VERSION));
    
    const cacheKeys = [
      'su_tiers', 'su_u', 'su_m', 'su_t', 'su_cn', 'su_cc', 'su_ptc', 'su_ttcur', 'su_boardOrder', 'su_bpo', 'su_notices', 'su_seasons', 'su_cal_sched',
      'su_mm','su_um','su_ck','su_pro','su_cm','su_tn','su_ttm','su_indm','su_gjm','su_p','su_pp','su_last_save_time'
    ];
    cacheKeys.forEach(key => {
      try{ localStorage.removeItem(key); }catch(e){}
    });
    try{ localStorage.setItem('su_force_autoload', '1'); }catch(e){}
    try{ sessionStorage.setItem('su_force_autoload', '1'); }catch(e){}
    try{ if(window.MatchStore && typeof window.MatchStore.clear === 'function') window.MatchStore.clear(); }catch(e){}
    try{ if(window.PlayerStore && typeof window.PlayerStore.clear === 'function') window.PlayerStore.clear(); }catch(e){}
    window.LOG('Cache', '캐시 초기화 완료');
    // (요청) 버전 변경 시 강제 새로고침은 하지 않음
    // - 일부 환경에서 localStorage/sessionStorage 반영 타이밍 문제로 "계속 새로고침"처럼 느껴질 수 있음
    // - 대신 이번 세션에서는 체크 완료로 표시하고, 사용자에게 필요 시 수동 새로고침을 안내
    try{ sessionStorage.setItem('su_version_checked', 'true'); }catch(e){}
    try{ if(typeof showToast==='function') showToast('캐시 초기화 완료. 필요 시 새로고침(F5) 해주세요.'); }catch(e){}
  }catch(e){
    console.error('[Cache] 캐시 초기화 실패:', e);
  }
}

window.clearAppCache = function(){
  if(!confirm('앱 캐시를 초기화하시겠습니까?\n\n⚠️ 저장된 모든 데이터가 삭제됩니다.')) return;
  try{
    localStorage.clear();
    window.LOG('Cache', '전체 캐시 삭제 완료');
    location.reload();
  }catch(e){
    alert('캐시 삭제 실패: ' + e.message);
  }
};

window.clearSpecificCache = function(keys){
  if(!Array.isArray(keys)) keys = [keys];
  try{
    keys.forEach(key => {
      try{ localStorage.removeItem(key); }catch(e){}
    });
    window.LOG('Cache', '특정 캐시 삭제 완료:', keys);
    return true;
  }catch(e){
    console.error('[Cache] 특정 캐시 삭제 실패:', e);
    return false;
  }
};

window.escJS = function(s){
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
};
window.escHTML = function(s){
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};
window.escAttr = function(s){
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
};

// 스트리머 상세 팝업(settings-player-detail.js) / 대학 상세 팝업(settings-univ-detail.js)
// 디자인 모드 선택기가 예전엔 이 18개 [key,라벨] 배열을 파일마다 그대로 복붙해서 갖고
// 있었다(둘 다 완전히 동일한 목록). 한쪽만 고치고 다른 쪽을 깜빡하면 두 팝업의 디자인
// 모드 선택지가 서로 달라지는 사고가 나기 쉬워서(이미 비슷한 유형의 복붙 버그가 한 번
// 있었음 — settings-profile-ui.js가 settings/profile.js를 통째로 덮어쓴 사례) 여기
// 한 곳으로 모았다. 두 파일 다 이 배열을 참조만 하고, 새 모드를 추가하려면 여기 한 곳만
// 고치면 된다. 실제 CSS는 각각 css/player-detail-design-modes.css /
// css/univ-detail-design-modes.css에 data-pd-mode="키" / data-ud-mode="키"로 따로 있다.
window.PD_UD_DESIGN_MODES = [
  ['classic','클래식'],['editorial','매거진'],['pastel','파스텔'],['glass','글래스'],['dashboard','대시보드'],['mono','모노'],
  ['sunset','선셋'],['botanical','보태니컬'],['neon','네온'],['terminal','터미널'],['paper','페이퍼'],['holo','홀로그램'],
  ['arcade','아케이드'],['luxury','럭셔리'],['aurora','오로라'],['studio','스튜디오'],['blush','블러시'],['obsidian','옵시디언']
];
window.PD_UD_DESIGN_MODE_KEYS = window.PD_UD_DESIGN_MODES.map(m => m[0]);
// 스트리머 상세 팝업 전용 레이아웃 모드(대학 상세는 레이아웃 모드 폐지, 기본형 하나만 사용).
// 마찬가지로 render-player-style-prep.js / settings-player-detail.js 여러 곳에 복붙돼
// 있던 걸 여기 한 곳으로 모았다.
window.PD_LAYOUT_MODES = [
  ['default','기본'],['board','보드'],['tabs','탭 전환'],['report','보고서'],
  ['flip','플립카드'],['story','스토리'],
  ['gallery','갤러리'],['brief','브리프'],['analyst','애널리스트']
];
window.PD_LAYOUT_MODE_KEYS = window.PD_LAYOUT_MODES.map(m => m[0]);

// 스트리머 상세 팝업 "최근 경기" 배지 / "모드별 전적" 카드에서 쓰는 종목(모드)별 기본 색상.
// 예전엔 render-player-compute.js(모드별 전적 카드용, 9개, 대학대전=#2563eb)와
// render-player-recent-history.js·settings-profile-ui.js(최근 경기 배지 + 설정 화면용,
// 11개, 대학대전=#4338ca)가 서로 다른 기본값을 따로 갖고 있었다 — 그래서 설정탭에서
// "대학대전 배지 색상"을 바꿔도 "모드별 전적" 카드에는 반영되지 않는 문제가 있었다.
// 여기 하나로 합치고(11개 전체를 기준으로 통일), su_pd_mode_badge_colors(사용자 커스텀)를
// 병합해서 돌려주는 getter도 같이 둬서 두 화면이 항상 같은 값을 쓰도록 한다.
window.PD_MODE_BADGE_COLORS_DEFAULT = {
  '미니대전':'#7c3aed',
  '시빌워':'#db2777',
  '대학대전':'#4338ca',
  '대학CK':'#dc2626',
  '프로리그':'#0891b2',
  '티어대회':'#f59e0b',
  '대회':'#c026d3',
  '프로리그대회':'#0f766e',
  '끝장전':'#ea580c',
  '개인전':'#be185d',
  '테스트':'#6b7280'
};
window.getPdModeBadgeColors = function(){
  try{
    const user = JSON.parse(localStorage.getItem('su_pd_mode_badge_colors') || '{}') || {};
    return { ...window.PD_MODE_BADGE_COLORS_DEFAULT, ...user };
  }catch(e){
    return { ...window.PD_MODE_BADGE_COLORS_DEFAULT };
  }
};
