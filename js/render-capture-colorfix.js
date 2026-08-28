/* ══════════════════════════════════════════════════════════════
   렌더캡처 - CSS 색상 함수 정규화(html2canvas 호환) (render-capture-utils.js 에서 분리, 2026-07-30)
   ══════════════════════════════════════════════════════════════ */

// html2canvas가 못 읽는 색상 함수 판별용 정규식. 여러 함수에서 공통으로 쓰므로 모듈 스코프로 뺐다.
const UNSAFE_COLOR_RE=/color-mix\(|(?:^|[^-\w])color\(|oklch\(|oklab\(|(?:^|[^-\w])lab\(|(?:^|[^-\w])lch\(|hwb\(/i;

function _tryResolveColorViaCanvas(str){
  try{
    if(typeof document==='undefined' || typeof document.createElement!=='function') return null;
    if(!_colorProbeCtx){
      const c=document.createElement('canvas');
      _colorProbeCtx = c.getContext && c.getContext('2d');
    }
    const ctx=_colorProbeCtx;
    if(!ctx) return null;
    const SENTINEL='rgba(1, 2, 3, 0.5)'; // 파싱 실패 시 fillStyle이 이 값 그대로 유지됨을 이용한 판별용
    ctx.fillStyle=SENTINEL;
    ctx.fillStyle=str;
    const resolved=ctx.fillStyle;
    if(!resolved || resolved===SENTINEL) return null;
    // [FIX] 이 Chromium 버전은 Canvas2D fillStyle이 color-mix()/color() 계산 결과를 항상
    // rgb()/rgba()로 정규화해 돌려준다는 가정이 더 이상 맞지 않는다 — 예를 들어
    // ctx.fillStyle="color(srgb 0.874 0.874 0.874)"로 설정한 뒤 다시 읽으면 rgb()가 아니라
    // 똑같이 "color(srgb 0.874 0.874 0.874)"가 그대로 돌아온다. 이 경우 resolved는
    // SENTINEL과 달라서(파싱 자체는 성공) 위 체크를 통과하지만, 여전히 html2canvas가
    // 못 읽는 형식이라 "고쳤다고 착각하고 원본 그대로 반환"하는 결과가 되어 스트리머
    // 리포트/대학 리포트 이미지 저장이 계속 실패하는 원인이 됐다. resolved 자체도
    // 안전한 형식인지 다시 검사해서, 여전히 위험하면 null을 반환해 호출부가 텍스트
    // 휴리스틱(fallback 색상) 경로로 넘어가도록 한다.
    if(UNSAFE_COLOR_RE.test(resolved)) return null;
    return resolved;
  }catch(e){ return null; }
}
// 문자열 s에서 openIdx가 가리키는 '(' 와 짝이 맞는 ')' 의 인덱스를 찾는다 (중첩 괄호 지원).
function _matchParenIdx(s, openIdx){
  let depth=0;
  for(let i=openIdx;i<s.length;i++){
    if(s[i]==='(') depth++;
    else if(s[i]===')'){ depth--; if(depth===0) return i; }
  }
  return -1;
}
// s를 "괄호 깊이 0인 위치의 콤마"만 기준으로 분리한다.
// (var(--x,#fallback)처럼 인자 자체에 콤마가 들어있는 경우를 안전하게 통과시키기 위함)
function _splitTopLevelCommas(s){
  const parts=[]; let depth=0, last=0;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==='(') depth++;
    else if(c===')') depth--;
    else if(c===',' && depth===0){ parts.push(s.slice(last,i)); last=i+1; }
  }
  parts.push(s.slice(last));
  return parts;
}
// color-mix()의 한 인자(예: "black 15%", "15% black", "var(--x,#hex) 75%")에서
// 앞/뒤에 붙은 퍼센트 토큰만 제거하고 순수 색상 부분만 남긴다.
// (이걸 안 하면 "black 15%"가 그대로 대체색으로 쓰여 "color: black 15%;" 같은
//  무효한 선언이 되고, 결국 color-mix가 완전히 안 지워진 것과 같은 효과가 남는다)
function _stripMixPercent(part){
  let p=String(part||'').trim();
  p=p.replace(/^[\d.]+%\s+/, '');
  p=p.replace(/\s+[\d.]+%$/, '');
  return p.trim();
}
// html2canvas가 못 읽는 color-mix()/color() 함수 호출을 안전한 대체색으로 치환한다.
// 정규식([^,]+, [^)]+ 등)은 var(--x,#fallback)처럼 인자 안에 콤마·괄호가 중첩되면
// 첫 번째 안쪽 ')'에서 매칭이 끊겨 "10%, #fff)" 같은 깨진 CSS 조각을 남겼음
// (color-mix가 완전히 치환되지 않아 Safari가 계산값을 color(...)로 직렬화 →
//  "Attempting to parse an unsupported color function \"color\"" 캡처 오류로 이어짐).
// 괄호 깊이를 직접 세어 정확한 함수 호출 범위를 찾고, 우선 canvas로 실제 계산값을 구하며,
// canvas를 못 쓰는 상황에서만 top-level 콤마 기반 텍스트 휴리스틱으로 대체한다.
function _scrubUnsupportedColors(text){
  const s=String(text||'');
  let out='', i=0;
  while(i<s.length){
    const prev = i>0 ? s[i-1] : '';
    const boundaryOk = !/[a-zA-Z0-9_-]/.test(prev); // background-color( 등의 일부가 아닌지 확인
    if(boundaryOk && /^color-mix\(/i.test(s.slice(i))){
      const openIdx=i+9; // 'color-mix'.length
      const closeIdx=_matchParenIdx(s, openIdx);
      if(closeIdx!==-1){
        const whole=s.slice(i, closeIdx+1);
        let fallback=_tryResolveColorViaCanvas(whole);
        if(!fallback){
          const inner=s.slice(openIdx+1, closeIdx);
          const parts=_splitTopLevelCommas(inner);
          fallback=_stripMixPercent(parts[parts.length-1]||'');
          if(!fallback) fallback='#94a3b8';
          // fallback 자체가 또 다른 color-mix()/color()를 담고 있을 수 있으므로 재귀적으로 정리
          if(/color-mix\(|(?:^|[^-\w])color\(/i.test(fallback)) fallback=_scrubUnsupportedColors(fallback);
        }
        out+=fallback;
        i=closeIdx+1;
        continue;
      }
    } else if(boundaryOk && /^color\(/i.test(s.slice(i))){
      const openIdx=i+5; // 'color'.length
      const closeIdx=_matchParenIdx(s, openIdx);
      if(closeIdx!==-1){
        const whole=s.slice(i, closeIdx+1);
        out+= _tryResolveColorViaCanvas(whole) || '#94a3b8';
        i=closeIdx+1;
        continue;
      }
    } else if(boundaryOk && /^(oklch|oklab|lab|lch|hwb)\(/i.test(s.slice(i))){
      // Safari 등에서 계산값이 이 형태로 직렬화되는 경우까지 대비한 추가 방어선
      const fname=/^(oklch|oklab|lab|lch|hwb)\(/i.exec(s.slice(i))[1];
      const openIdx=i+fname.length;
      const closeIdx=_matchParenIdx(s, openIdx);
      if(closeIdx!==-1){
        const whole=s.slice(i, closeIdx+1);
        out+= _tryResolveColorViaCanvas(whole) || '#94a3b8';
        i=closeIdx+1;
        continue;
      }
    }
    out+=s[i];
    i++;
  }
  return out;
}
function _sanitizeUnsupportedCssFunctions(root){
  if(!root || typeof root.querySelectorAll!=='function') return;
  // html2canvas가 못 읽는 color-mix()/color() 함수만 안전한 대체색으로 치환한다.
  // (이전에는 해당 함수가 포함된 선언 전체를 지워버려서, 예를 들어 .b2w2-kpi-card의
  //  background 전체가 사라져 카드 배경이 화면과 다르게 밋밋해지는 문제가 있었음)
  const scrub=_scrubUnsupportedColors;
  try{
    root.querySelectorAll('[style]').forEach((el)=>{
      const raw=el.getAttribute('style')||'';
      const cleaned=scrub(raw);
      if(cleaned!==raw) el.setAttribute('style', cleaned);
    });
  }catch(e){}
  try{
    root.querySelectorAll('style').forEach((el)=>{
      const raw=el.textContent||'';
      const cleaned=scrub(raw);
      if(cleaned!==raw) el.textContent=cleaned;
    });
  }catch(e){}
}
/* 위 _sanitizeUnsupportedCssFunctions는 "캡처 대상 요소 안"의 인라인 style/<style> 태그만
   본다 — '전체' 모드처럼 실제 화면 전체(#b2w2-export-root)를 캡처할 때는 대부분의 색상이
   <link>로 불러온 외부 시트(css/style.css)의 클래스 규칙에서 오는데, 이건 root의 자손이 아니라
   <head> 쪽에 있어서 위 함수가 전혀 손대지 못한다. color-mix()가 있는 그 규칙들을 CSSOM으로
   직접 순회하며 값을 고쳐써서, "Attempting to parse an unsupported color function" 캡처 실패를 막는다. */
function _sanitizeUnsupportedColorsInDoc(doc){
  if(!doc) return;
  const scrub=_scrubUnsupportedColors;
  const UNSAFE_RE=/color-mix\(|(?:^|[^-\w])color\(|oklch\(|oklab\(|(?:^|[^-\w])lab\(|(?:^|[^-\w])lch\(|hwb\(/i;
  try{
    Array.from(doc.styleSheets||[]).forEach((sheet)=>{
      let rules;
      try{ rules = sheet.cssRules; }catch(e){ return; } // 크로스오리진 등으로 접근 불가하면 skip
      if(!rules) return;
      const walk=(ruleList)=>{
        Array.from(ruleList).forEach((rule)=>{
          try{
            if(rule.cssRules){ walk(rule.cssRules); return; } // @media 등 중첩 규칙
            if(!rule.style) return;
            const props=[];
            for(let i=0;i<rule.style.length;i++) props.push(rule.style[i]);
            props.forEach((prop)=>{
              const val=rule.style.getPropertyValue(prop);
              if(val && UNSAFE_RE.test(val)){
                try{ rule.style.setProperty(prop, scrub(val), rule.style.getPropertyPriority(prop)); }catch(e){}
              }
            });
          }catch(e){}
        });
      };
      walk(rules);
    });
  }catch(e){}
  // 위 스타일시트 텍스트 치환만으로는 못 잡는 경우가 있다 — 예를 들어 원본 선언은
  // "background: var(--x)"처럼 color-mix()가 텍스트에 전혀 없어도, --x 자체가 다른 곳에서
  // color-mix()로 정의돼 연쇄적으로 계산되면 일부 브라우저(특히 Safari)는 그 "계산 결과값"을
  // getComputedStyle()에서 rgb()가 아니라 color(...)/oklch(...) 형태로 직렬화해 돌려준다.
  // html2canvas는 결국 이 계산값을 읽으므로, 스타일시트 텍스트가 깨끗해도 캡처는 여전히
  // 실패할 수 있다. 이를 근본적으로 막기 위해 클론 문서의 모든 엘리먼트를 순회하며 실제
  // "계산된" 색상 값 자체를 검사하고, 문제가 있으면 안전한 값으로 강제 override한다.
  try{
    const win = doc.defaultView;
    if(win && typeof win.getComputedStyle==='function' && doc.body){
      // 기본으로 우선 확인하는 색상류 속성 — 대부분의 경우는 여기서 다 잡힌다.
      const COLOR_PROPS=['color','backgroundColor','borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','outlineColor','textDecorationColor','caretColor','accentColor','columnRuleColor','textEmphasisColor','fill','stroke','stopColor','floodColor','lightingColor'];
      const LAYER_PROPS=['backgroundImage','boxShadow','filter','backdropFilter'];
      const els = doc.body.querySelectorAll('*');
      // [FIX] querySelectorAll('*')는 body의 "자손"만 반환하고 <html>/<body> 자기 자신은 포함하지
      // 않는다. 다크모드 배경 등 <body>/<html>에 직접 걸리는 color-mix() 기반 규칙이 있으면
      // 그 두 요소는 검사 대상에서 완전히 빠져, 자손 전체가 깨끗해도 html2canvas가 최상위
      // 배경 합성 과정에서 <body>/<html>의 color(...) 값을 읽고 그대로 캡처에 실패하는 사례가
      // 있었다. 배열로 합쳐 아래 forEach 루프가 둘 다 함께 처리하도록 한다.
      const selfEls = [doc.documentElement, doc.body].filter(Boolean);
      const allEls = [...selfEls, ...els];
      // ::before/::after 가상요소 전용 override 규칙을 모아뒀다가 마지막에 <style> 하나로 주입.
      // (가상요소는 실제 DOM 노드가 아니라서 el.style로 직접 고칠 수 없다 — 대신 순번을 매긴
      //  data-cf-fix 속성을 심어서 "[data-cf-fix=\"N\"]::before{...}" 같은 규칙으로 덮어쓴다.
      //  실제로 스트리머 리포트의 승률 게이지 링, 대학 리포트의 스포트라이트 효과가
      //  ::before에 color-mix()를 쓰고 있어서 이 부분이 빠지면 캡처가 계속 실패했다.)
      const pseudoRules=[];
      let pseudoSeq=0;
      allEls.forEach((el)=>{
        try{
          const cs = win.getComputedStyle(el);
          COLOR_PROPS.forEach((prop)=>{
            const val = cs[prop];
            if(val && UNSAFE_RE.test(val)){
              const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
              const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
              try{ el.style.setProperty(cssProp, fixed, 'important'); }catch(e){}
            }
          });
          LAYER_PROPS.forEach((prop)=>{
            const val = cs[prop];
            if(val && UNSAFE_RE.test(val)){
              const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
              try{ el.style.setProperty(cssProp, scrub(val), 'important'); }catch(e){}
            }
          });
          // [안전망] 위 고정 목록(COLOR_PROPS/LAYER_PROPS)에 없는 속성(예: 서드파티 라이브러리가
          // 넣는 SVG 전용 속성, 향후 추가되는 CSS 색상 속성 등)에서 color()/oklch() 등이 새는
          // 경우까지 대비. 원래는 cs.cssText로 먼저 저렴하게 걸러냈으나, 현재 Chromium 버전은
          // getComputedStyle() 결과의 cssText가 항상 빈 문자열을 반환한다(cs.length는 정상인데
          // cs.cssText.length===0). 이 때문에 아래 안전망이 사실상 한 번도 실행되지 않아,
          // COLOR_PROPS/LAYER_PROPS에 없는 속성(예: textShadow, borderImageSource,
          // webkitTextFillColor 등)에 낀 color-mix() 계산값(color(...))이 그대로 남아
          // html2canvas가 "Attempting to parse an unsupported color function" 에러로 캡처에
          // 실패하는 원인이었다. cssText 사전검사를 없애고 항상 전체 속성을 순회하도록 수정.
          try{
              for(let i=0;i<cs.length;i++){
                const prop = cs[i];
                if(COLOR_PROPS.includes(prop) || LAYER_PROPS.includes(prop)) continue; // 이미 위에서 처리됨
                const val = cs.getPropertyValue(prop);
                if(val && UNSAFE_RE.test(val)){
                  const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
                  try{ el.style.setProperty(prop, fixed, 'important'); }catch(e){}
                }
              }
          }catch(e){}
        }catch(e){}
        let elSeq=null;
        ['::before','::after'].forEach((pseudo)=>{
          try{
            const pcs = win.getComputedStyle(el, pseudo);
            if(!pcs || pcs.content==='none' || pcs.content==='') return; // 생성된 콘텐츠가 없으면 화면에 그려지지 않으므로 건드릴 필요 없음
            let decls='';
            COLOR_PROPS.forEach((prop)=>{
              const val = pcs[prop];
              if(val && UNSAFE_RE.test(val)){
                const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
                const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
                decls += `${cssProp}:${fixed} !important;`;
              }
            });
            LAYER_PROPS.forEach((prop)=>{
              const val = pcs[prop];
              if(val && UNSAFE_RE.test(val)){
                const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
                decls += `${cssProp}:${scrub(val)} !important;`;
              }
            });
            // [안전망] 요소 본체와 동일하게, 고정 목록 밖 속성까지 항상 전체 순회
            // (element와 동일한 이유로 pcs.cssText 사전검사는 제거 — 항상 빈 문자열 반환됨)
            try{
                for(let i=0;i<pcs.length;i++){
                  const prop = pcs[i];
                  if(COLOR_PROPS.includes(prop) || LAYER_PROPS.includes(prop)) continue;
                  const val = pcs.getPropertyValue(prop);
                  if(val && UNSAFE_RE.test(val)){
                    const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
                    decls += `${prop}:${fixed} !important;`;
                  }
                }
            }catch(e){}
            if(decls){
              if(elSeq==null){ elSeq=++pseudoSeq; try{ el.setAttribute('data-cf-fix', String(elSeq)); }catch(e){} }
              pseudoRules.push(`[data-cf-fix="${elSeq}"]${pseudo}{${decls}}`);
            }
          }catch(e){}
        });
      });
      if(pseudoRules.length){
        try{
          const styleTag=doc.createElement('style');
          styleTag.textContent=pseudoRules.join('\n');
          (doc.head||doc.documentElement).appendChild(styleTag);
        }catch(e){}
      }
    }
  }catch(e){}
}

/* [FIX-COLORMIX-CAPTURE] _sanitizeUnsupportedColorsInDoc는 onclone 시점에 "클론 문서"의
   computed style을 고쳐두지만, 실제로 스트리머/대학 리포트 캡처에서는 그 이후에도
   "Attempting to parse an unsupported color function \"color\"" 오류가 계속 발생했다.
   (클론 문서 안에서 직접 확인해봐도 color(...) 잔여값은 0개인데 html2canvas는 여전히
   실패 — html2canvas가 onclone 종료 시점 이후의 최신 computed style이 아니라, 클론을
   만드는 과정 자체에서 이미 스냅샷 떠둔 값을 내부적으로 재사용하는 것으로 보인다.)
   그래서 "클론이 만들어지기 전, 화면에 실제로 붙어있는 라이브 DOM" 쪽을 먼저 고쳐서
   내보내면, html2canvas가 그 시점의 값을 그대로 복제해가므로 이후 어떤 내부 타이밍에
   다시 읽든 항상 안전한 값만 보게 된다. 화면에 잠깐이라도 다른 색이 보이면 안 되므로,
   캡처가 끝나면 바로 원래 값으로 되돌린다. */
function _sanitizeUnsupportedColorsLive(rootEl){
  const restores = [];
  if (typeof document==='undefined' || typeof window==='undefined') return function(){};
  const scrub=_scrubUnsupportedColors;
  const UNSAFE_RE=/color-mix\(|(?:^|[^-\w])color\(|oklch\(|oklab\(|(?:^|[^-\w])lab\(|(?:^|[^-\w])lch\(|hwb\(/i;
  const COLOR_PROPS=['color','backgroundColor','borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','outlineColor','textDecorationColor','caretColor','accentColor','columnRuleColor','textEmphasisColor','fill','stroke','stopColor','floodColor','lightingColor'];
  const LAYER_PROPS=['backgroundImage','boxShadow','filter','backdropFilter'];
  const els = [document.documentElement, document.body, rootEl, ...(rootEl && rootEl.querySelectorAll ? Array.from(rootEl.querySelectorAll('*')) : [])].filter(Boolean);
  const applyFix = (el, cssProp, fixedVal) => {
    try{
      const prevPriority = el.style.getPropertyPriority(cssProp);
      const prevVal = el.style.getPropertyValue(cssProp);
      restores.push(()=>{
        try{
          if(prevVal) el.style.setProperty(cssProp, prevVal, prevPriority);
          else el.style.removeProperty(cssProp);
        }catch(e){}
      });
      el.style.setProperty(cssProp, fixedVal, 'important');
    }catch(e){}
  };
  els.forEach((el)=>{
    try{
      const cs = window.getComputedStyle(el);
      COLOR_PROPS.forEach((prop)=>{
        const val = cs[prop];
        if(val && UNSAFE_RE.test(val)){
          const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
          const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
          applyFix(el, cssProp, fixed);
        }
      });
      LAYER_PROPS.forEach((prop)=>{
        const val = cs[prop];
        if(val && UNSAFE_RE.test(val)){
          const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
          applyFix(el, cssProp, scrub(val));
        }
      });
      // cs.cssText 사전검사 제거 (현재 Chromium에서 getComputedStyle().cssText가 항상 빈 문자열이라
      // 이 가드가 있으면 안전망이 실행되지 않음 — 위 _sanitizeUnsupportedColorsInDoc와 동일한 이슈)
      try{
          for(let i=0;i<cs.length;i++){
            const prop = cs[i];
            if(COLOR_PROPS.includes(prop) || LAYER_PROPS.includes(prop)) continue;
            const val = cs.getPropertyValue(prop);
            if(val && UNSAFE_RE.test(val)){
              const fixed = _tryResolveColorViaCanvas(val) || scrub(val) || '#94a3b8';
              applyFix(el, prop, fixed);
            }
          }
      }catch(e){}
    }catch(e){}
  });
  // 이 함수 자체가 되돌리는 함수를 리턴 — 호출부는 반드시 finally에서 실행해야 한다.
  return function _restoreLiveColors(){
    // 역순으로 되돌려야 같은 속성을 여러 번 건드렸을 때도 최초 원본값이 남는다.
    for(let i=restores.length-1;i>=0;i--){ try{ restores[i](); }catch(e){} }
  };
}

/* ══════════════════════════════════════
   "저장(1장)" 전용 — 스포츠신문 스타일 단독 렌더링
   화면에 보이는 브리핑 레이아웃을 그대로 캡처하는 대신,
   window._b2BriefingExportCtx(board2-briefing.js에서 저장해둔 통계 스냅샷)를
   바탕으로 완전히 새로운 신문 1면 레이아웃을 만들어 캡처한다.
══════════════════════════════════════ */
