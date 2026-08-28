/* ══════════════════════════════════════════════════════════════
   레거시 사진(su_pp) → player.photo 영구 병합 마이그레이션 (1회용)
   ------------------------------------------------------------
   문제: window.playerPhotos(=localStorage의 su_pp)는 서버/클라우드로
   동기화되지 않는 "이 브라우저 전용" 저장소다. 오목/장기/오델로 등
   여러 화면이 `p.photo || window.playerPhotos[p.name]`로 사진을
   보충해서 보여주기 때문에, su_pp에만 사진이 있고 player.photo가
   비어있는 선수는 로컬에서는 보이지만 다른 기기/서버에서는 안 보인다.

   해결: su_pp에 저장된 사진을 실제 player.photo 필드에 "영구 기록"해서
   저장(save)하면, 이후 GitHub/클라우드 동기화 시 서버에도 반영된다.

   사용법:
   1) 사진이 정상적으로 보이는 그 브라우저(로컬)에서 사이트를 연다.
   2) 브라우저 개발자도구(F12) → Console 탭에 이 스크립트 전체를 붙여넣고 실행.
   3) 콘솔에 몇 명이 병합됐는지 로그가 뜨고, 자동으로 save()가 호출된다.
   4) 설정탭 → 동기화(또는 GitHub 저장)를 눌러 서버에 반영될 때까지 기다린다.
   5) 완료 후 서버에서 새로고침해서 오목/장기/오델로 사진이 나오는지 확인.
   ══════════════════════════════════════════════════════════════ */
(function () {
  try {
    const legacyMap = (typeof J === 'function' ? J('su_pp') : null) || {};
    const keys = Object.keys(legacyMap);
    if (!keys.length) {
      console.log('[사진 마이그레이션] su_pp에 저장된 레거시 사진이 없습니다. (이미 정리되었거나 원래 없었음)');
      return;
    }
    if (!Array.isArray(window.players)) {
      console.error('[사진 마이그레이션] players 배열을 찾을 수 없습니다. 페이지가 완전히 로드된 후 다시 시도하세요.');
      return;
    }

    let mergedCount = 0;
    const mergedNames = [];
    window.players.forEach((p) => {
      if (!p) return;
      if (!p.photo && legacyMap[p.name]) {
        p.photo = legacyMap[p.name];
        mergedCount++;
        mergedNames.push(p.name);
      }
    });

    if (!mergedCount) {
      console.log('[사진 마이그레이션] su_pp에 사진이 있긴 하지만, 이미 모든 선수가 photo 필드를 갖고 있어 병합할 대상이 없습니다.');
      return;
    }

    console.log(`[사진 마이그레이션] ${mergedCount}명의 사진을 player.photo에 영구 병합했습니다:`, mergedNames);

    // 로컬 저장 + 클라우드 동기화 예약
    if (typeof save === 'function') {
      save();
      console.log('[사진 마이그레이션] save() 호출 완료. 설정탭에서 동기화 상태를 확인하세요.');
    } else if (typeof localSave === 'function') {
      localSave();
      console.log('[사진 마이그레이션] localSave() 호출 완료 (save() 함수를 찾지 못해 로컬 저장만 수행). 설정탭에서 수동으로 동기화를 눌러주세요.');
    } else {
      console.warn('[사진 마이그레이션] 저장 함수를 찾지 못했습니다. 설정탭에서 수동으로 저장/동기화를 눌러주세요.');
    }
  } catch (e) {
    console.error('[사진 마이그레이션] 오류:', e);
  }
})();
