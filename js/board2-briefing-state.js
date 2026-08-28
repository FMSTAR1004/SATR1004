/* ══════════════════════════════════════════════════════════════
   보드2 브리핑 - 날짜범위/상태저장/필터 유틸 (board2-briefing.js 에서 분리, 2026-07-30)
   ══════════════════════════════════════════════════════════════ */

// 로컬(기기) 시간대 기준 YYYY-MM-DD. toISOString()은 UTC로 변환하면서
// 한국시간(UTC+9) 자정 근처 날짜가 하루 앞으로 밀리는 문제가 있어 사용하지 않는다.
function _b2FmtLocalYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function _b2WeeklyGetDefaultRange(offsetWeeks) {
  const now = new Date();
  const offset = offsetWeeks || 0;
  const day = now.getDay();
  const diffToMon = (day === 0 ? -6 : 1 - day);
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon + offset * 7);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  // 월간(_b2MonthlyGetDefaultRange)과 동일하게, 진행 중인 이번주(offset===0)는 아직
  // 일요일이 지나지 않았으므로 끝나지 않은 미래 날짜(일요일)가 아니라 "오늘"까지만 반영한다.
  // 이걸 빠뜨리면 이번주 기록이 아직 진행 중인데도 이미 끝난 주(월~일 전체)처럼 저장되어,
  // 스트리머 팝업 MVP 기록에 미래 날짜가 찍히거나 "확정된" 기록처럼 보이다가 뒤늦게
  // 다른 선수로 바뀌는 것처럼 보이는 원인이 된다.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const to = (offset === 0 && today < sun) ? today : sun;
  return { from: _b2FmtLocalYMD(mon), to: _b2FmtLocalYMD(to) };
}
function _b2MonthlyGetDefaultRange(offsetMonths, fullMonth) {
  const now = new Date();
  const offset = offsetMonths || 0;
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const from = new Date(base.getFullYear(), base.getMonth(), 1);
  const to = fullMonth
    ? new Date(base.getFullYear(), base.getMonth() + 1, 0)
    : (offset === 0 ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(base.getFullYear(), base.getMonth() + 1, 0));
  return { from: _b2FmtLocalYMD(from), to: _b2FmtLocalYMD(to) };
}
function _b2EnsureStyleTag(id, cssText) {
  try {
    const head = document.head || (document.getElementsByTagName && document.getElementsByTagName('head')[0]);
    if (!head) return;
    const css = String(cssText || '');
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      el.type = 'text/css';
      el.appendChild(document.createTextNode(css));
      head.appendChild(el);
      return;
    }
    if ((el.textContent || '') !== css) el.textContent = css;
  } catch (e) {}
}
// ── MVP 카드 그라디언트 효과 / 디자인 모드 설정 (설정탭 "브리핑 디자인 & 효과"에서 조정) ──
function _b2MvpFxDefaults() {
  return { on: true, style: 'fade', intensity: 30, design: 'photo' };
}
const _B2_MVP_FX_STYLES = ['fade', 'vignette', 'topbottom', 'tint', 'spotlight', 'noir', 'diagonal', 'glass', 'none'];
const _B2_MVP_DESIGNS = ['photo', 'panel', 'frame', 'glasscard', 'border', 'ribbon', 'split', 'poster'];
function _b2MvpFxLoad() {
  const d = _b2MvpFxDefaults();
  try {
    const onRaw = localStorage.getItem('su_b2mvp_fx_on');
    const styleRaw = localStorage.getItem('su_b2mvp_fx_style');
    const intRaw = localStorage.getItem('su_b2mvp_fx_intensity');
    const designRaw = localStorage.getItem('su_b2mvp_design_mode');
    const on = onRaw === null ? d.on : onRaw === '1';
    const style = _B2_MVP_FX_STYLES.includes(styleRaw) ? styleRaw : d.style;
    const design = _B2_MVP_DESIGNS.includes(designRaw) ? designRaw : d.design;
    const intN = parseInt(intRaw, 10);
    const intensity = Number.isFinite(intN) ? Math.max(0, Math.min(100, intN)) : d.intensity;
    return { on, style, intensity, design };
  } catch (e) {
    return d;
  }
}
// ── 브리핑 탭 전체 디자인 테마 (설정탭에서 선택, MVP 카드 외 헤더/카드/색감 톤 전체에 적용) ──
const _B2_BRIEFING_THEMES = ['classic', 'custom', 'minimal', 'vivid', 'mono', 'elegant', 'pastel', 'luxury', 'sports', 'esports', 'pop', 'nature', 'ocean', 'sunset', 'neon', 'coral', 'lavender', 'mint', 'sky', 'amber', 'wine'];
function _b2BriefingThemeLoad() {
  try {
    const v = localStorage.getItem('su_b2_briefing_theme');
    return _B2_BRIEFING_THEMES.includes(v) ? v : 'classic';
  } catch (e) {
    return 'classic';
  }
}
/* custom 선택 시 data-theme="classic" 기본 토큰 위에, 사용자가 고른 색을
   --b2w-accent/--b2w-accent-strong/--b2w-accent2/--b2w-accent-border/
   --b2w-accent-shadow(-strong)만 인라인으로 덮어쓴다. 나머지(paper/tag 등)는
   전부 color-mix(var(--b2w-accent) ...)로 이미 accent에서 파생되므로 자동 반영됨. */
function _b2WrapAttrs(){
  const t=_b2BriefingThemeLoad();
  let outerAccent='#2563eb';
  let attrs;
  let _b2Mode=null;
  if(t==='custom'){
    let c='#2563eb';
    try{ const v=localStorage.getItem('su_b2_custom_accent'); if(v && /^#[0-9a-fA-F]{6}$/.test(v)) c=v; }catch(e){}
    const strong=(typeof _briefLighten==='function')?_briefLighten(c,-0.22):c;
    const c2=(typeof _briefLighten==='function')?_briefLighten(c,-0.05):c;
    const rgb=(typeof _briefHexToRgb==='function')?_briefHexToRgb(c):'37,99,235';
    outerAccent=c;
    /* (2026-08-27 v2) 지금까지는 "직접 선택"이 classic 토큰 위에 accent만 얹고,
       실제 라이트/다크 여부는 사이트 전체 다크모드(body.dark)를 그대로 따라갔다.
       이제 설정탭에서 이 브리핑만 독립적으로 라이트/다크를 고를 수 있게, 종이·잉크
       색까지 직접 계산해 인라인으로 심어서 사이트 전체 모드와 무관하게 강제한다.
       (인라인 style은 어떤 CSS 선택자보다 우선하므로 body.dark 쪽 규칙을 덮어씀) */
    _b2Mode=(typeof _briefCustomMode==='function')?_briefCustomMode('b2','light'):'light';
    const mix=(typeof _briefMixHex==='function')?_briefMixHex:((a)=>a);
    let palette;
    if(_b2Mode==='dark'){
      palette=`--b2w-paper:${mix(c,'#0b1220',0.20)};--b2w-paper-alt:${mix(c,'#131a28',0.12)};--b2w-paper-warm:${mix(c2,'#0f1524',0.16)};` +
        `--b2w-ink:#f1f5f9;--b2w-ink-mid:#cbd5e1;--b2w-ink-soft:#94a3b8;` +
        `--b2w-rule:rgba(226,232,240,.14);--b2w-rule-hard:rgba(226,232,240,.32);--b2w-rule-soft:rgba(226,232,240,.08);` +
        `--b2w-shadow:0 14px 34px rgba(0,0,0,.38);--b2w-shadow-sm:0 4px 14px rgba(0,0,0,.24);--b2w-btn-text:#0b1220;` +
        `--b2w-tag-bg:rgba(148,163,184,.14);--b2w-tag-border:rgba(148,163,184,.22);--b2w-tag-text:#cbd5e1;--b2w-tag-muted:#94a3b8;` +
        `--b2w-tag-accent-bg:rgba(${rgb},.20);--b2w-tag-accent-border:rgba(${rgb},.40);`;
    } else {
      palette=`--b2w-paper:${mix(c,'#eef1f6',0.20)};--b2w-paper-alt:${mix(c,'#ffffff',0.10)};--b2w-paper-warm:${mix(c2,'#f1f5f9',0.10)};` +
        `--b2w-ink:#0f172a;--b2w-ink-mid:#475569;--b2w-ink-soft:#64748b;` +
        `--b2w-rule:rgba(15,23,42,.12);--b2w-rule-hard:rgba(15,23,42,.45);--b2w-rule-soft:rgba(15,23,42,.08);` +
        `--b2w-shadow:0 10px 26px rgba(15,23,42,.07);--b2w-shadow-sm:0 2px 8px rgba(15,23,42,.05);--b2w-btn-text:#fff;` +
        `--b2w-tag-bg:${mix(c,'#f1f5f9',0.09)};--b2w-tag-border:${mix(c,'#e2e8f0',0.20)};--b2w-tag-text:#475569;--b2w-tag-muted:#64748b;` +
        `--b2w-tag-accent-bg:${mix(c,'#ffffff',0.11)};--b2w-tag-accent-border:rgba(${rgb},.28);`;
    }
    attrs=`data-theme="classic" style="--b2w-accent:${c};--b2w-accent-strong:${strong};--b2w-accent-soft:rgba(${rgb},.08);--b2w-accent2:${c2};--b2w-accent-border:rgba(${rgb},.20);--b2w-accent-shadow:rgba(${rgb},.10);--b2w-accent-shadow-strong:rgba(${rgb},.16);${palette}"`;
  } else {
    attrs=`data-theme="${t}"`;
  }
  /* (2026-08-27) 카드 바깥 여백(#b2-content) 배경 동기화.
     .b2w2-wrap의 인라인 --b2w-accent는 자식 요소 변수라 부모(#b2-content)에서는
     읽을 수 없어(CSS 변수는 자식→부모 방향으로 상속 안 됨), 프리셋 테마(ocean/sports 등)는
     board2-briefing.css에 하드코딩된 색으로 부모 배경을 맞췄지만 "직접 선택(custom)"
     색상은 반영 경로가 없어 항상 기본 파란색(#2563eb)으로 고정되어 있었다.
     여기서 매 렌더마다 #b2-content에 --b2-outer-accent를 직접 심어주고,
     CSS의 기본(classic/custom) 배경 규칙이 그 변수를 쓰도록 해서 해결한다.
     (2026-08-27 v2) "직접 선택"에서 라이트/다크를 명시적으로 골랐을 때는
     이 여백 배경도 CSS의 사이트 다크모드 자동 전환에 맡기지 않고 직접 계산해
     심어서, 카드(다크)와 여백(라이트로 남는 것) 사이 톤이 어긋나지 않게 한다. */
  try{
    const outer=document.getElementById('b2-content');
    if(outer){
      outer.style.setProperty('--b2-outer-accent', outerAccent);
      if(t==='custom'){
        const base=_b2Mode==='dark' ? '#0b1220' : '#f8fafc';
        const p1=_b2Mode==='dark'?22:15, p2=_b2Mode==='dark'?16:11, p3=_b2Mode==='dark'?10:7, p4=_b2Mode==='dark'?14:8;
        outer.style.background=`radial-gradient(120% 140% at 12% -12%, color-mix(in srgb, ${outerAccent} ${p1}%, transparent) 0%, transparent 55%), radial-gradient(110% 130% at 105% 115%, color-mix(in srgb, ${outerAccent} ${p2}%, transparent) 0%, transparent 52%), radial-gradient(circle, color-mix(in srgb, ${outerAccent} ${p3}%, transparent) 1px, transparent 1.4px) 0 0/24px 24px, color-mix(in srgb, ${outerAccent} ${p4}%, ${base})`;
      } else {
        outer.style.background='';
      }
    }
  }catch(e){}
  return attrs;
}
function _b2IsValidDateStr(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim());
}
function _b2NormalizeBriefingRange(from, to) {
  const f = String(from || '').trim().slice(0, 10);
  const t = String(to || '').trim().slice(0, 10);
  if (!_b2IsValidDateStr(f) || !_b2IsValidDateStr(t)) return { from: f, to: t, swapped: false };
  const fn = parseInt(f.replace(/-/g, ''), 10) || 0;
  const tn = parseInt(t.replace(/-/g, ''), 10) || 0;
  if (fn && tn && fn > tn) return { from: t, to: f, swapped: true };
  return { from: f, to: t, swapped: false };
}
function _b2BriefingLoadState() {
  try {
    const raw = localStorage.getItem('b2w2_state_v1');
    if (!raw) return null;
    const st = JSON.parse(raw);
    if (!st || typeof st !== 'object') return null;
    const preset = String(st.preset || '').trim();
    const from = String(st.from || '').trim();
    const to = String(st.to || '').trim();
    const univ = String(st.univ || '').trim() || '전체';
    const okPreset = ['thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'custom', 'mvpArchive'].includes(preset);
    const norm = _b2NormalizeBriefingRange(from, to);
    return {
      preset: okPreset ? preset : null,
      from: _b2IsValidDateStr(norm.from) ? norm.from : null,
      to: _b2IsValidDateStr(norm.to) ? norm.to : null,
      univ
    };
  } catch (e) {
    return null;
  }
}
function _b2BriefingSaveState() {
  try {
    const preset = String(window._b2WeeklyPreset || '').trim();
    const from = String(window._b2WeeklyDateFrom || '').trim();
    const to = String(window._b2WeeklyDateTo || '').trim();
    const univ = String(window._b2WeeklyUniv || '전체').trim() || '전체';
    const payload = {
      preset: ['thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'custom', 'mvpArchive'].includes(preset) ? preset : 'custom',
      from,
      to,
      univ
    };
    localStorage.setItem('b2w2_state_v1', JSON.stringify(payload));
  } catch (e) {}
}
function _b2BriefingPresetRange(preset) {
  const key = String(preset || 'thisWeek');
  if (key === 'lastWeek') return _b2WeeklyGetDefaultRange(-1);
  if (key === 'thisMonth') return _b2MonthlyGetDefaultRange(0, false);
  if (key === 'lastMonth') return _b2MonthlyGetDefaultRange(-1, true);
  return _b2WeeklyGetDefaultRange(0);
}
function _b2SetBriefingPreset(preset) {
  const r = _b2BriefingPresetRange(preset);
  window._b2WeeklyPreset = String(preset || 'thisWeek');
  window._b2WeeklyDateFrom = r.from;
  window._b2WeeklyDateTo = r.to;
  _b2BriefingSaveState();
  if (typeof render === 'function') render();
}
// 기간/대학 필터를 기본값(이번주 · 전체 대학)으로 되돌림
function _b2ResetBriefingFilters() {
  window._b2WeeklyUniv = '전체';
  window._b2WeeklyChartSort = 'games';
  try { localStorage.setItem('b2w2_chart_sort_v1', 'games'); } catch (e) {}
  _b2SetBriefingPreset('thisWeek');
}
function _b2GetBriefingInputValues() {
  const f = document.getElementById('b2w2-from');
  const t = document.getElementById('b2w2-to');
  const s = document.getElementById('b2w2-univ');
  const fallback = _b2BriefingPresetRange('thisWeek');
  return {
    from: (f && f.value) || window._b2WeeklyDateFrom || fallback.from,
    to: (t && t.value) || window._b2WeeklyDateTo || fallback.to,
    univ: (s && s.value) || window._b2WeeklyUniv || '전체'
  };
}
function _b2SyncBriefingCustomInputs(applyNow) {
  const v = _b2GetBriefingInputValues();
  const norm = _b2NormalizeBriefingRange(v.from, v.to);
  window._b2WeeklyDateFrom = norm.from;
  window._b2WeeklyDateTo = norm.to;
  window._b2WeeklyUniv = v.univ;
  window._b2WeeklyPreset = 'custom';
  if (norm.swapped) {
    const f = document.getElementById('b2w2-from');
    const t = document.getElementById('b2w2-to');
    if (f) f.value = norm.from;
    if (t) t.value = norm.to;
  }
  _b2BriefingSaveState();
  if (applyNow && typeof render === 'function') render();
}
function _b2ApplyBriefingCustomFromInputs() {
  _b2SyncBriefingCustomInputs(true);
}
function _b2ActivateBriefingCustom(focusInput) {
  _b2SyncBriefingCustomInputs(true);
  if (focusInput) {
    setTimeout(() => {
      const el = document.getElementById('b2w2-from');
      if (el && typeof el.focus === 'function') el.focus();
      try{ if (el && typeof el.showPicker === 'function') el.showPicker(); }catch(e){}
    }, 30);
  }
}
function _b2SetBriefingRecentDays(days) {
  const n = Math.max(1, Number(days) || 7);
  const to = new Date();
  to.setHours(0,0,0,0);
  const from = new Date(to);
  from.setDate(to.getDate() - (n - 1));
  window._b2WeeklyPreset = 'custom';
  window._b2WeeklyDateFrom = _b2FmtLocalYMD(from);
  window._b2WeeklyDateTo = _b2FmtLocalYMD(to);
  _b2BriefingSaveState();
  if (typeof render === 'function') render();
}
// ─── MVP 아카이브 모드: 기록 종류(전체/주간/월간) · 대학 필터 상태 ──
function _b2SetMvpArchiveType(kind) {
  window._b2MvpArchiveType = ['week','month'].includes(kind) ? kind : 'all';
  if (typeof render === 'function') render();
}
function _b2SetMvpArchiveUniv(val) {
  window._b2MvpArchiveUniv = String(val || '전체').trim() || '전체';
  if (typeof render === 'function') render();
}
function _b2OpenBriefingDateInput(which) {
  const id = which === 'to' ? 'b2w2-to' : 'b2w2-from';
  const el = document.getElementById(id);
  if (!el) return;
  try { if (typeof el.focus === 'function') el.focus(); } catch(e){}
  try {
    if (typeof el.showPicker === 'function') {
      el.showPicker();
      return;
    }
  } catch(e){}
  const current = String(el.value || (which === 'to' ? window._b2WeeklyDateTo : window._b2WeeklyDateFrom) || '').trim();
  const input = window.prompt('날짜를 YYYY-MM-DD 형식으로 입력하세요.', current);
  if (input == null) return;
  const raw = String(input).trim().replace(/\./g,'-').replace(/\//g,'-');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    alert('날짜 형식은 YYYY-MM-DD 로 입력해주세요.');
    return;
  }
  el.value = raw;
  _b2SyncBriefingCustomInputs(true);
}


// 데이터 집계 헬퍼(_b2WeeklyAggregate 등)는 board2-briefing-data.js 로 분리됨

// ─── 대학별 전적 현황 정렬 기준 토글(전적순/승률순) ─────
function _b2SetWeeklyChartSort(mode) {
  const next = mode === 'winrate' ? 'winrate' : 'games';
  if (window._b2WeeklyChartSort === next) return;
  window._b2WeeklyChartSort = next;
  try { localStorage.setItem('b2w2_chart_sort_v1', next); } catch (e) {}
  if (typeof render === 'function') render();
}
try {
  if (typeof window._b2WeeklyChartSort === 'undefined') {
    window._b2WeeklyChartSort = (() => {
      try { return localStorage.getItem('b2w2_chart_sort_v1') || 'games'; } catch (e) { return 'games'; }
    })();
  }
} catch (e) {}

