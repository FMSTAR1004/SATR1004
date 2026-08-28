/* ══════════════════════════════════════════════════════════════
   [LOCAL-FALLBACK] 로컬/오프라인 환경에서도 최초 로그인이 가능하도록,
   data/admin-accounts.json 의 내용을 그대로 내장해둔 폴백입니다.

   왜 필요한가:
   - 관리자 로그인 시 pullAdminAccountsRemote()가 same-origin(data/admin-accounts.json)
     → GitHub raw → jsDelivr → GitHub API 순서로 계정 정보를 가져오려 시도합니다.
   - index.html을 file://로 직접 열었거나, 로컬 서버가 떠 있어도 인터넷이 막혀
     GitHub 폴백까지 실패하면, 브라우저에 아직 관리자 계정이 캐시돼 있지 않은
     "최초 1회" 상태에서는 로그인 자체가 막혀버립니다.
   - 이 파일은 그런 경우에만(= 모든 원격 시도가 실패 + 로컬에 캐시된 계정이 아직
     하나도 없을 때) 사용되는 최후의 보루입니다. 정상적으로 원격에서 한 번이라도
     계정 정보를 받아오면 이 값은 더 이상 쓰이지 않습니다.

   주의:
   - 여기 들어있는 값은 비밀번호 원문이 아니라 pbkdf2-sha256으로 해시된 값입니다.
   - 실제 관리자 계정/비밀번호를 바꾸면 data/admin-accounts.json 과 함께 이 파일도
     같이 갱신해 주세요 (설정탭에서 계정을 바꿔도 이 파일은 자동으로 갱신되지
     않습니다 — 그대로 둬도 동작에는 문제 없고, 다음 "최초 로그인" 상황에서만
     사용되는 값이라는 점만 참고하세요).
   ══════════════════════════════════════════════════════════════ */
window.__ADMIN_ACCOUNTS_FALLBACK = {
  "updatedAt": 1777770778204,
  "accounts": [
    {
      "v": 2,
      "algo": "pbkdf2-sha256",
      "idHash": "f7600f7b1922aec64c0b5267c0eebf538168ecf3e5f703a618d9e2aa5605ee2e",
      "salt": "de1ef7b146a8d93e21ac11973a79f4ab",
      "iter": 120000,
      "hash": "6b901d4db8c730c2d642bae8e38eb8a105433cccae12402039aaf4bea06d4e31",
      "role": "admin",
      "label": "ad*****8"
    }
  ]
};
