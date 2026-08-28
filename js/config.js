/* ══════════════════════════════════════
   설정 상수 (하드코딩된 값들을 한곳에 정리)
   변경 사항이 있으면 이 파일만 수정하면 됨
══════════════════════════════════════ */

const CONFIG = {
  // UI 페이지네이션
  HISTORY: {
    PAGE_SIZE: 20,           // 데스크톱 대전기록 한 페이지
    PAGE_SIZE_MOBILE: 10,    // 모바일 대전기록 한 페이지
    PLAYER_PAGE_SIZE: 10,    // 선수별 기록 한 페이지
  },

  // ELO 레이팅 시스템
  ELO: {
    K: 32,           // K-factor (한 경기당 ELO 변화량)
    DEFAULT: 1200,   // 신입 선수 기본 ELO
  },

  // 타이밍 (밀리초)
  TIMING: {
    NOTICE_POPUP_DELAY: 800,           // 공지 팝업 표시 지연
    INIT_PARAM_CHECK_DELAY: 1200,      // URL 파라미터 확인 지연
    GITHUB_FIRST_CHECK_DELAY: 5000,    // 첫 GitHub 체크 지연 (Firebase 완성 대기)
    GITHUB_POLL_INTERVAL: 30000,       // GitHub 폴링 주기
    MODAL_DRAG_THRESHOLD_PX: 3,        // 모달 드래그 감지 픽셀
  },

  // GitHub 데이터 소스
  GITHUB: {
    DATA_URL: 'https://raw.githubusercontent.com/nada1004/star-system/main/star-datacenter/data.json',
  },

  // [FIX-SETTINGS-SYNC] 설정(su_settings.json) 동기화용 "기본 Gist ID"
  // ─────────────────────────────────────────────────────────────
  // 문제: DATA_URL(위)은 고정 URL이라 방문자 전원이 자동으로 같은 데이터를 본다.
  //       반면 탭/모드 표시(TabVis) 등 "설정" 동기화는 지금까지 각 기기의
  //       localStorage(al_gist_id)에 Gist ID가 저장되어 있어야만 pull이 동작했다.
  //       그 값은 (1) 관리자가 직접 설정 UI에 입력하거나 (2) "?gist=ID" 링크로
  //       1회 방문해야만 생기므로, 그 과정을 거치지 않은 일반 방문자/다른 기기는
  //       Gist ID 자체가 없어 관리자가 탭을 꺼도 절대 반영되지 않았다.
  // 해결: 관리자가 실제 사용 중인 설정 Gist의 ID를 아래에 한 번 채워두면,
  //       로컬에 al_gist_id가 없는 모든 기기(비로그인 방문자 포함)가 이 값을
  //       기본값으로 사용해 자동으로 pull 하게 된다(js/settings-store.js의 cfg()).
  //       설정 탭 > 데이터 동기화 > "Gist ID" 항목에 표시되는 값을 그대로 넣으면 됨.
  //       (비워두면 기존과 동일하게 기기별 수동 페어링 방식으로만 동작)
  SETTINGS_GIST_ID_DEFAULT: '',

  // 기능 플래그
  DEBUG: typeof window.DEBUG !== 'undefined' && window.DEBUG,
  PROD: typeof location !== 'undefined' && location.hostname.includes('github.io'),

  // 선수 모양 기본값
  PROFILE: {
    SHAPE: 'circle',  // 'circle' or 'square'
    SIZE_DEFAULT: 34,
    BOX_SIZE_DEFAULT: 46,
  },

  // 토너먼트 기본 구조
  TOURNAMENT: {
    EMPTY_TIER_COUNT: 15,  // Array(15).fill('')로 생성되는 티어 수
  },

  // 로컬스토리지 키 접두사
  STORAGE_PREFIX: 'su_',

  // 레이저 차트 기본값
  CHART: {
    PLAYER_RADAR_MAX: 100,
  },
};

// DEBUG 모드에서만 콘솔 출력 활성화
window.LOG = function(tag, ...args) {
  if (CONFIG.DEBUG) {
    console.log(`[${tag}]`, ...args);
  }
};

window.WARN = function(tag, ...args) {
  if (CONFIG.DEBUG || !CONFIG.PROD) {
    console.warn(`[${tag}]`, ...args);
  }
};

window.ERROR = function(tag, ...args) {
  console.error(`[${tag}]`, ...args);
};
