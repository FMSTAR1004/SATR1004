# 통계탭 패치 (2026-08-24)

## 변경 사항

### 1. 통계탭 ℹ️ 대학 정보 — 소속 스트리머 직급(role) 순서대로 정렬
**파일:** `js/stats-radar.js`
- `univRosterSectionHTML`의 정렬 로직을 직책자(role) → 일반 선수(tiered) 분리 정렬로 변경
- 직책자는 `_statsCvRoleRank`로 정렬 (이사장 → 동아리 회장 → 총장 → ... → 총괄 순)
- 일반 선수는 tier 인덱스(높은 티어 먼저) → 승-패 차이 → 이름순으로 정렬
- `_statsCvRoleRank` 함수 신규 추가 (board2 청크가 없어도 동작하도록 통계탭 전용 구현)

### 2. 통계탭 ⚔️ 대학 비교 — 선수 명단 직급(role) 순서대로 정렬
**파일:** `js/stats-univ-compare.js`
- `_sortPlayers`를 직책자(roled) → 일반 선수(tiered) 분리 정렬로 변경
- 직책자는 `_b2RoleRank`(board2 청크 로드 시) 또는 기본값 99로 정렬
- 일반 선수는 기존대로 tier 인덱스(높은 티어 먼저) → 이름순

### 3. 통계탭 필터 — 그룹 하위 탭 pill 바는 항상, stats-filter-box는 토글
**파일:** `js/stats-core-render.js`
- 그룹 하위 탭 pill 바(🏛️ 종합 / 🚀 티어 랭킹 / ...)와 `🔍 필터 ▼/▲` 토글 버튼은 `_statsFilterOpen`과 무관하게 **항상 표시** — 필터를 닫아도 통계 세부 탭 전환 가능
- `stats-filter-box` 전체(첫 줄/두 번째 줄/세 번째 줄 모두)는 `_statsFilterOpen`이 true일 때만 보임 — 원래 동작대로 통째로 토글
  - `🔍 필터 ▼` 클릭 → `stats-filter-box` 펼침
  - `🔍 필터 ▲` 클릭 → `stats-filter-box` 접힘

## 빌드

```
npm run build
```

빌드 결과 `dist/js/lazy-stats.js`가 갱신됩니다. 사이트에서 `dist/js/lazy-stats.js`와 `js/stats-radar.js`, `js/stats-univ-compare.js`, `js/stats-core-render.js`를 함께 교체해 주세요.

## 가설 (확인 부탁)

- "통계탭 필터" = 통계탭의 필터 토글 버튼(🔍 필터) 또는 stats-filter-box
- "필터메뉴 옆에 있는 메뉴버튼들" = stats-filter-box 옆(위쪽)의 그룹 하위 탭 pill 바
- "그 아래 선택 메뉴들" = stats-filter-box 안의 두 번째 줄과 세 번째 줄 (=stats-filter-box 통째로 토글)
- "여기" = 그 아래 선택 메뉴들 = stats-filter-box 통째로

이전 시도에서는 첫 번째 줄을 stats-filter-box 밖으로 빼서 항상 보이게 했는데, 사용자가 "첫 번째 줄도 필터 열어야 보여야 한다"고 피드백 주셔서 stats-filter-box는 통째로 _statsFilterOpen에 따라 토글되도록 원래대로 되돌림. 그룹 하위 탭 pill 바만 항상 보이게.
