/* ══════════════════════════════════════
   tier-tour-briefing-tts.js — 티어대회 브리핑탭 음성듣기(TTS) 큐 생성/재생 제어
   pro-league-briefing-tts.js와 동일 패턴(window.SUTTS 공용 엔진 사용), tier-tour-briefing.js가
   렌더링 시 window._ttbBriefingSpeakSnapshot에 채워둔 값을 읽어 낭독 큐를 만든다.
   [ttsfix2] tier-tour-briefing.js의 "🔊 음성듣기" 버튼이 이 파일 없이 _ttbBriefingToggleSpeak()를
   호출하고 있었는데, 정작 이 함수가 어디에도 정의돼 있지 않아 클릭 시 ReferenceError가 발생해
   전역 에러 배너("일시적인 오류가 발생했어요")가 뜨던 버그를 수정(누락된 파일을 새로 작성).
══════════════════════════════════════ */

function _ttbBriefingBuildSpeakQueue(){
  const d = window._ttbBriefingSpeakSnapshot;
  if (!d) return [];
  const q = [];

  q.push({text:`${d.title}를 읽어드리겠습니다.`});
  q.push({text:`전체 ${d.totalM}경기 중 ${d.doneM}경기가 진행되어 진행률은 ${d.pct}퍼센트입니다. 조별리그 ${d.leagueN}경기, 토너먼트 ${d.bktN}경기, 일반전 ${d.generalN}경기로 구성되어 있습니다.`});

  if (d.headline) q.push({text:d.headline});

  if (d.champion) q.push({text:`이번 대회 우승자는 ${d.champion.name}입니다.`});

  if (Array.isArray(d.winTop) && d.winTop.length) {
    q.push({text:`개인 다승 순위입니다.`});
    d.winTop.forEach((p,i) => {
      q.push({text:`${i+1}위 ${p.name}, ${p.w}승 ${p.l}패, 승률 ${p.rate}%입니다.`});
    });
  }

  if (Array.isArray(d.rateTop) && d.rateTop.length) {
    q.push({text:`개인 승률 순위입니다.`});
    d.rateTop.forEach((p,i) => {
      q.push({text:`${i+1}위 ${p.name}, ${p.w}승 ${p.l}패, 승률 ${p.rate}%입니다.`});
    });
  }

  if (d.mvp) {
    q.push({text:`대회 MVP는 ${d.mvp.name}입니다. ${d.mvp.w}승 ${d.mvp.l}패, 승률 ${d.mvp.rate}%를 기록했습니다.`});
  }

  q.push({text:`이상으로 티어대회 브리핑을 마칩니다.`});
  return q;
}
function _ttbBriefingSpeakBtnLabel(){
  const btn = document.getElementById('ttb-speak-btn');
  if (!btn) return;
  const speaking = !!(window.SUTTS && window.SUTTS.isSpeaking());
  const paused = !speaking && !!(window.SUTTS && window.SUTTS.isPaused && window.SUTTS.isPaused());
  btn.innerHTML = speaking ? '⏸ 일시정지' : (paused ? '▶ 이어듣기' : '🔊 음성듣기');
}
function _ttbBriefingToggleSpeak(){
  if (!window.SUTTS || !('speechSynthesis' in window)) { alert('이 브라우저는 음성 안내를 지원하지 않습니다.'); return; }
  if (window.SUTTS.isSpeaking()) { window.SUTTS.pause(); _ttbBriefingSpeakBtnLabel(); return; }
  if (window.SUTTS.isPaused && window.SUTTS.isPaused()) { window.SUTTS.resume(); _ttbBriefingSpeakBtnLabel(); return; }
  const queue = _ttbBriefingBuildSpeakQueue();
  if (!queue.length) { alert('음성으로 읽어줄 브리핑 내용이 없습니다.'); return; }
  window.SUTTS.speak(queue, { onEnd: _ttbBriefingSpeakBtnLabel });
  _ttbBriefingSpeakBtnLabel();
}
try {
  window._ttbBriefingBuildSpeakQueue = _ttbBriefingBuildSpeakQueue;
  window._ttbBriefingToggleSpeak = _ttbBriefingToggleSpeak;
} catch(e){}
