# 프로리그/끝장전/프로리그 대회 브리핑 — "직접 선택 + 라이트" 색상 수정 패치 (2026-08-27)

프로리그(plb-*) / 프로리그 끝장전(plgb-*) / 프로리그 대회(pcb-*) 브리핑 3종의
설정탭 "직접 선택(custom)" 테마를 ☀️ 라이트로 바꿨을 때 색상이 이상하게(안 예쁘게)
나오던 문제 수정 패치입니다.

## 원인

1. **색상 커브 문제** — `_briefBgInk()`가 배경/글자 색을 만들 때 다크용으로 튜닝된
   비율(amt)을 방향만 뒤집어 라이트에도 그대로 재사용. 라이트에서는 글자가 거의
   안 어두워져 대비가 부족하고, 배경은 지나치게 하얗게 씻겨나가 밋밋해 보였음.
2. **진짜 원인 — 하드코딩된 흰색** — CSS 곳곳(히어로 타이틀, KPI 값, 랭킹 값, MVP
   이름 등)에 `color:#fff`, 카드 오버레이는 `rgba(255,255,255,0.05~0.18)`로 완전히
   하드코딩. 다크 배경 전제로 짜여 있어 커스텀을 라이트로 바꿔도 글자는 흰색 그대로
   남아 흰 배경 위에 흰 글자(사실상 안 보임)가 되고 있었음.
3. (참고) "라이트 상태에서 프리셋 테마로 바꾸면 다크로 나온다"는 버그가 아니라
   설계상 정상 동작 — 크림슨 결투/애저 결투 등 프리셋은 처음부터 고정 다크 팔레트로
   만들어져 있고, 라이트/다크 토글은 "직접 선택"에만 적용됨.

## 수정 내역

1. `js/pro-league-briefing.js`의 공통 함수 `_briefBgInk()` 라이트 커브 보정
   - 배경: `_briefLighten(c, amt)` → `_briefLighten(c, min(0.94, amt*0.85))` (덜 밝게, 색감 유지)
   - 글자: `_briefDarken(c, amt)` → `_briefDarken(c, min(0.92, 0.32+amt*0.82))` (더 어둡게, 대비 확보)
   - 다크(else) 분기는 완전히 그대로 — 다크 결과물은 손대지 않음
2. plb/plgb/pcb 3개 Wrap 함수(`_plbWrapAttr`/`_plgbWrapAttr`/`_pcbWrapAttr`)에
   `--{p}-on`(주요 텍스트), `--{p}-on-soft`(보조 텍스트, plb만), `--{p}-ovl`(카드
   오버레이 rgb) 토큰 추가. 라이트일 때만 어두운 값으로 채움(다크·프리셋은 기존
   `#fff`/`255,255,255` 그대로 기본값 유지)
3. `css/board2-briefing.css`에서 plb-wrap/pcb-wrap/plgb-wrap 3개 블록 안의 하드코딩된
   `color:#fff` → `color:var(--{p}-on)`, `rgba(255,255,255,x)` → `rgba(var(--{p}-ovl),x)`로 전량 치환
   (네이티브 `<select>` 옵션 목록의 실제 흰 배경은 그대로 유지)
4. 끝장전(plgb) 기간선택 드롭다운 옵션 글자색이 `var(--plgb-bg1)`을 재사용하던 것도
   수정 — 라이트에서 `--plgb-bg1` 자체가 밝아지면서 흰 배경 위에 밝은 글자가 되는
   문제가 있어, plb와 동일하게 고정 짙은 색(`#0f172a`)으로 교체

## 적용 방법

### 방법 A — 원본 소스 패치 (권장)
- `js/pro-league-briefing.js`, `js/pro-league-gj-briefing.js`, `js/pro-comp-briefing.js` 교체
- `css/board2-briefing.css` 교체
- `index.html` 교체 (캐시 버전 갱신됨: `?v=20260827-lightfix1`)

### 방법 B — 번들 버전 사용
- `index.dist.html` → `index.html`로 교체
- `dist/js/chunk-*.js`, `dist/css/bundle.css` 그대로 사용
- `sw.js` 교체 (CACHE_VERSION 갱신됨)

## 빌드 정보
- `node build.mjs` 결과: 8.96 MB → 7.47 MB (-16.6%)
- `index.html` cache 쿼리: `?v=20260821-ttbcustom1` → `?v=20260827-lightfix1`
