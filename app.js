// 제주도 간사리트릿 — page logic. Data comes from the Apps Script web app bound to the sheet.

// After deploying apps-script/Code.gs as a web app, paste its URL here.
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyTZB3WunopNPm3VKQEEGyE_TOl6dySCGs5S7FjI29nkX4D1Yr81N-PIOc1Z02gnWLFqw/exec';
const POLL_MS = 20000;
const CACHE_KEY = 'jeju-retreat-cache-v1';
const L = window.Logic;

const KIND = {
  food: { bg: '#FDE7E4', fg: '#B23A33', d: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3M17 3v18' },
  cafe: { bg: '#F3E8DC', fg: '#7E5225', d: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3' },
  stay: { bg: '#DDF1EE', fg: '#1B6E63', d: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 12a1.5 1.5 0 1 0 0-.01' },
  act: { bg: '#E3EAFB', fg: '#3457B8', d: 'M2 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M4 13l16-6M16 5l4 2-1.5 3.5' },
  tour: { bg: '#E6F2DF', fg: '#3A7027', d: 'M3 19l6-10 4 6 2-3 6 7z' },
  move: { bg: '#ECEAE6', fg: '#5A554E', d: 'M5 21V4h11l-2 4 2 4H5' }
};
const ICON = {
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', del: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  pin: 'M12 21s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  back: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', done: 'M5 12l5 5 9-10',
  car: 'M4 16h16v3h-2.5M6.5 19H4v-3M5.5 16l1.8-5.5h9.4l1.8 5.5M8 13.5h.01M16 13.5h.01',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7'
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const S = {
  items: [], info: {}, hash: null, source: 'seed',
  view: 'v-home', day: 1, selId: null,
  editing: false, draft: null, changes: 0, saving: false, savedAt: null,
  pw: sessionStorage.getItem('jr-pw') || '', addOpen: null, drag: null, remoteChanged: false, error: ''
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, extra) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${extra || ''}><path d="${d}"/></svg>`;
const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const isDesk = () => matchMedia('(min-width:960px)').matches;
const k = (x) => KIND[L.kindOf(x.type)];
const span = (x) => x.end ? `${x.start}–${x.end}` : x.start;

/* ---------- data ---------- */

function apply(data, source) {
  S.items = (data.items || []).map((x, i) => ({ ...x, day: Number(x.day) || 1, id: 'r' + i }));
  S.info = data.info || {};
  S.hash = data.hash || null;
  S.source = source;
  if (!L.days(S.items).includes(S.day)) S.day = L.days(S.items)[0] || 1;
  if (S.selId && !S.items.some(x => x.id === S.selId)) S.selId = null;
}

function seedData() {
  return { items: window.SEED.items, info: Object.fromEntries(window.SEED.info), hash: null };
}

async function fetchSheet() {
  const r = await fetch(SCRIPT_URL, { cache: 'no-store' });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'load_failed');
  return j.data;
}

async function load() {
  if (!SCRIPT_URL) {
    apply(seedData(), 'seed');
    S.error = '아직 구글 시트와 연결되지 않아 기본 일정을 보여주고 있어요.';
    return render();
  }
  try {
    const data = await fetchSheet();
    apply(data, 'sheet');
    S.error = '';
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked: cache is optional */ }
  } catch (e) {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (_) { cached = null; }
    apply(cached || seedData(), cached ? 'cache' : 'seed');
    S.error = '시트를 불러오지 못해 ' + (cached ? '마지막으로 받은' : '기본') + ' 일정을 보여주고 있어요. 인터넷 연결을 확인해 주세요.';
  }
  render();
}

async function poll() {
  if (!SCRIPT_URL || document.hidden || S.saving) return;
  try {
    const data = await fetchSheet();
    if (data.hash === S.hash) { if (S.error) { S.error = ''; render(); } return; }
    if (S.editing && S.changes) { S.remoteChanged = true; return render(); }
    apply(data, 'sheet');
    if (S.editing) S.draft = clone(S.items);
    S.error = '';
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) { /* optional */ }
    render();
  } catch (e) { /* keep showing what we have; next poll retries */ }
}

async function post(body) {
  // text/plain keeps this a "simple" request, so Apps Script needs no CORS preflight
  const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  return r.json();
}

const clone = (items) => items.map(x => ({ ...x }));

/* ---------- dates ---------- */

function parseDate(s) {
  const m = String(s || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
const md = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
function dayDate(n) {
  const s = parseDate(S.info['시작일']);
  if (!s) return null;
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n - 1);
}
function dayLabel(n) {
  const d = dayDate(n);
  return d ? `${d.getMonth() + 1}/${d.getDate()} ${WEEK[d.getDay()]}` : '';
}
function tripDayToday() {
  const s = parseDate(S.info['시작일']);
  if (!s) return null;
  const t = new Date(); const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((today - s) / 86400000) + 1;
}

/* ---------- render ---------- */

function render() {
  document.getElementById('app').classList.toggle('editing', S.editing);
  document.body.classList.toggle('editing', S.editing);
  renderBanner(); renderHero(); renderNext(); renderCourse(); renderDayTabs();
  renderSchedule(); renderDetail(); renderInfo(); renderViews();
}

function renderBanner() {
  const b = $('banner');
  const msg = S.remoteChanged ? '편집하는 동안 다른 사람이 시트를 바꿨어요. 저장하면 최신 내용을 먼저 확인하도록 안내해 드릴게요.' : S.error;
  b.hidden = !msg; b.textContent = msg || '';
}

function renderHero() {
  const name = S.info['리트릿 이름'] || '간사리트릿';
  const s = parseDate(S.info['시작일']), e = parseDate(S.info['종료일']) || s;
  let dateText = '', pill = '';
  if (s) {
    const nights = Math.round((e - s) / 86400000);
    dateText = `${md(s)} (${WEEK[s.getDay()]}) – ${md(e)} (${WEEK[e.getDay()]}) · ${nights ? `${nights}박 ${nights + 1}일` : '당일'}`;
    const td = tripDayToday();
    const total = nights + 1;
    pill = td < 1 ? `D-${1 - td} · ${md(s)} ${WEEK[s.getDay()]} 출발` : td <= total ? `오늘은 ${td}일차` : '수고 많으셨어요';
  }
  const chips = [];
  if (S.info['인원']) chips.push(`${esc(S.info['인원'])}명`);
  if (S.info['렌트카']) chips.push(`렌트카 ${esc(S.info['렌트카'])}대`);
  const parts = name.split(' ');
  const title = parts.length > 1 ? esc(parts.slice(0, -1).join(' ')) + ' <br>' + esc(parts.at(-1)) : esc(name);
  $('hero').innerHTML = `
    <svg class="deco" width="390" height="140" viewBox="0 0 390 140" aria-hidden="true"><path d="M120 120 L200 40 L250 85 L290 50 L390 140 Z" fill="#fff" fill-opacity=".22"/><path d="M180 140 L260 70 L330 120 L360 100 L400 140 Z" fill="#fff" fill-opacity=".18"/><circle cx="330" cy="38" r="16" fill="#fff" fill-opacity=".5"/></svg>
    <div style="display:flex;flex-direction:column;gap:12px">
      ${pill ? `<span class="pill">${esc(pill)}</span>` : ''}
      <h1>${title}</h1>
      ${dateText ? `<p class="date">${esc(dateText)}</p>` : ''}
    </div>
    <div class="chips">${chips.map(c => `<span class="chip">${c}</span>`).join('')}</div>`;
  document.title = name;
}

function renderNext() {
  const items = S.items;
  if (!items.length) { $('next').innerHTML = '<span class="small">일정이 아직 없어요.</span>'; return; }
  const td = tripDayToday();
  let it = items[0], head = '첫 일정';
  const days = L.days(items);
  if (td >= 1 && td <= days.at(-1)) {
    const now = new Date(); const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const found = L.byDay(items, td).find(x => L.timeKey(x.end || x.start) > hm);
    if (found) { it = found; head = '다음 일정'; }
  }
  const c = k(it);
  $('next-h').textContent = head;
  $('next').dataset.id = it.id;
  $('next').innerHTML = `
    <span class="badge-ico" style="background:${c.bg};color:${c.fg}">${svg(c.d)}</span>
    <span class="stack"><span class="small" style="font-weight:600">${esc(it.day)}일차 · ${esc(it.start)} · ${esc(it.type)}</span>
    <span class="strong">${esc(it.title)}</span>${it.desc ? `<span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.desc)}</span>` : ''}</span>
    ${svg(ICON.next, ' style="width:20px;height:20px;color:#6B655D"')}`;
}

function renderCourse() {
  $('course').innerHTML = L.days(S.items).map(d => {
    const list = L.byDay(S.items, d);
    const hi = list.filter(x => L.kindOf(x.type) !== 'move' && L.kindOf(x.type) !== 'stay').slice(0, 3).map(x => x.title);
    return `<button data-day="${d}"><span class="d">${d}일차 · ${esc(dayLabel(d))}</span><span class="t">일정 ${list.length}개</span><span class="s">${esc(hi.join(' · '))}</span></button>`;
  }).join('');
}

function renderDayTabs() {
  const src = S.editing ? S.draft : S.items;
  const html = L.days(S.items.concat(src || [])).map(d =>
    `<button class="daytab${d === S.day ? ' on' : ''}" data-day="${d}" aria-pressed="${d === S.day}"><b>${d}일차</b><span>${esc(dayLabel(d))} · ${L.byDay(src, d).length}개</span></button>`).join('');
  $('daytabs').innerHTML = html;
  $('daytabs-desk').innerHTML = S.editing ? '' : html.replace(/<b>(\d)일차<\/b>/g, (m, d) => `<b>${d}일차 · ${esc(dayLabel(+d))}</b>`);
}

function renderSchedule() {
  $('sch-eyebrow').textContent = S.editing ? 'TF팀 편집 모드' : (S.info['리트릿 이름'] || '');
  $('sch-title').textContent = S.editing ? '일정 편집' : '여행 일정';
  $('edit-btn').className = 'btn' + (S.editing ? ' dark' : '');
  $('edit-btn').innerHTML = svg(S.editing ? ICON.done : ICON.edit, ' style="width:18px;height:18px"') + (S.editing ? '완료' : '편집');
  $('edit-notice').hidden = !S.editing;
  $('timeline').hidden = S.editing;
  $('board').hidden = !S.editing;
  renderSavebar();
  if (S.editing) return renderBoard();

  const list = L.byDay(S.items, S.day);
  const sel = selected();
  $('timeline').innerHTML = list.length ? list.map((x, i) => {
    const c = k(x);
    return `<div class="tl-row">
      <div class="tl-time">${esc(x.start)}</div>
      <div class="tl-rail"><i class="top${i ? '' : ' none'}"></i><span class="tl-dot" style="background:${c.bg};color:${c.fg}">${svg(c.d)}</span><i class="bot${i === list.length - 1 ? ' none' : ''}"></i></div>
      <div class="tl-body">
        <button class="tl-card${sel && sel.id === x.id && isDesk() ? ' sel' : ''}" data-id="${x.id}">
          <span class="stack" style="gap:6px"><span class="tt">${esc(x.title)}</span>
          <span class="tags"><span class="tag">${esc(L.whenOf(x.start))}</span><span class="tag" style="background:${c.bg};color:${c.fg}">${esc(x.type)}</span></span></span>
          ${svg(ICON.next, ' style="width:18px;height:18px;color:#6B655D"')}
        </button>
        <span class="tl-sub">${esc(span(x))}</span>
      </div></div>`;
  }).join('') : '<p class="small" style="padding:20px 4px">이 날은 아직 일정이 없어요.</p>';
}

function renderBoard() {
  const days = [...new Set([...L.days(S.items), ...L.days(S.draft), 1, 2])].sort((a, b) => a - b);
  $('board').innerHTML = days.map(d => {
    const list = L.byDay(S.draft, d);
    const other = days.filter(x => x !== d);
    const rows = list.map((x, i) => `
      <div class="erow" draggable="true" data-id="${x.id}" data-day="${d}" data-i="${i}">
        <span class="et">${esc(x.start)}</span>
        <span class="grip" aria-hidden="true"><svg width="14" height="18" viewBox="0 0 16 20" fill="currentColor"><circle cx="5" cy="4" r="1.6"/><circle cx="11" cy="4" r="1.6"/><circle cx="5" cy="10" r="1.6"/><circle cx="11" cy="10" r="1.6"/><circle cx="5" cy="16" r="1.6"/><circle cx="11" cy="16" r="1.6"/></svg></span>
        <span class="dot" style="background:${k(x).fg}"></span>
        <span class="en">${esc(x.title)}${x.checkTime ? '<span class="tag warn" style="align-self:flex-start">시간 확인</span>' : ''}</span>
        <button class="ib" data-act="up" ${i ? '' : 'disabled'} aria-label="${esc(x.title)} 위로">${svg(ICON.up)}</button>
        <button class="ib" data-act="down" ${i < list.length - 1 ? '' : 'disabled'} aria-label="${esc(x.title)} 아래로">${svg(ICON.down)}</button>
        ${other.map(o => `<button class="ib txt" data-act="to" data-to="${o}">${o}일차로</button>`).join('')}
        <button class="ib del" data-act="del" aria-label="${esc(x.title)} 삭제">${svg(ICON.del)}</button>
      </div>`).join('');
    const form = S.addOpen === d ? `
      <form class="addform" data-add="${d}">
        <label class="f-time">시작 시간<input type="time" name="start" required></label>
        <label class="f-time">끝 시간<input type="time" name="end"></label>
        <label class="f-type">유형<select name="type">${L.TYPES.map(t => `<option${t === '관광' ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="f-title">장소 · 일정 이름<input type="text" name="title" required maxlength="100" placeholder="예: 동문시장"></label>
        <button type="button" class="btn ghost sq" data-act="add-cancel">취소</button>
        <button type="submit" class="btn dark sq">추가</button>
      </form>` : `<button class="addbtn" data-act="add-open" data-day="${d}">+ ${d}일차에 일정 추가</button>`;
    return `<div class="col${d === S.day ? ' cur' : ''}" data-day="${d}">
      <div class="col-h">${d}일차 · ${esc(dayLabel(d))}<span>${list.length}개</span></div>
      ${rows || '<p class="small" style="padding:8px 4px">일정이 없어요. 아래에서 추가하거나 다른 날에서 끌어 오세요.</p>'}
      ${form}
    </div>`;
  }).join('');
  const f = $('board').querySelector('form[data-add] input[name=start]');
  if (f) f.focus();
}

function renderSavebar() {
  const bar = $('savebar');
  bar.hidden = !S.editing;
  if (!S.editing) return;
  const c = S.changes;
  $('save-title').textContent = S.saving ? '구글 시트에 저장 중…' : c ? `저장 안 된 변경 ${c}건` : S.savedAt ? '구글 시트에 저장됨' : '변경 사항 없음';
  $('save-title').style.color = c ? '#B4520A' : S.savedAt ? '#1B6E63' : '';
  $('save-sub').textContent = S.saving ? '잠시만 기다려 주세요' : c ? '저장하면 모두의 화면에 반영돼요' : S.savedAt ? `${S.savedAt} · 모두에게 반영됐어요` : 'TF팀만 편집할 수 있어요';
  $('save-btn').disabled = !c || S.saving;
  $('reset-btn').disabled = !c || S.saving;
  $('save-btn').textContent = S.saving ? '저장 중…' : '시트에 저장';
}

function selected() {
  const list = L.byDay(S.items, S.day);
  return S.items.find(x => x.id === S.selId) || list.find(x => !['move', 'stay'].includes(L.kindOf(x.type))) || list[0] || null;
}

function renderDetail() {
  const x = selected();
  const el = $('v-detail');
  if (!x) { el.innerHTML = '<div class="card small">일정을 골라 주세요.</div>'; return; }
  const c = k(x);
  const menu = L.parseMenu(x.menu);
  const q = x.addr || x.title;
  const maps = [`<a class="m-kakao" href="https://map.kakao.com/link/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">카카오맵</a>`,
    `<a class="m-naver" href="https://map.naver.com/p/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">네이버지도</a>`];
  if (isMobile()) maps.push(`<a class="m-tmap" href="tmap://search?name=${encodeURIComponent(q)}">T맵</a>`);
  el.innerHTML = `
    <div class="mob-only" style="display:flex"><button class="back" data-go="v-schedule" aria-label="일정으로 돌아가기">${svg(ICON.back)}</button></div>
    <div class="card" style="padding:0;overflow:hidden;display:flex;flex-direction:column">
      <div class="detail-head" style="background:${c.bg};border-radius:0">
        <span class="badge-ico" style="color:${c.fg}">${svg(c.d, ' style="width:26px;height:26px"')}</span>
        <span class="stack"><span style="font-size:12px;font-weight:700;color:${c.fg}">${esc(x.day)}일차 · ${esc(span(x))} · ${esc(x.type)}</span><h2>${esc(x.title)}</h2></span>
      </div>
      <div style="padding:20px;display:flex;flex-direction:column;gap:18px">
        ${x.checkTime ? '<span class="tag warn" style="align-self:flex-start">다른 날에서 옮겨 온 일정 · 시간 확인</span>' : ''}
        <p class="desc">${x.desc ? esc(x.desc) : '<span class="pending">장소 설명은 준비 중이에요.</span>'}</p>
        ${menu.length ? `<div><h3 style="font-size:14px;margin-bottom:4px">메뉴 · 요금</h3>${menu.map(m => `<div class="menu-row"><span>${esc(m.n)}${m.sig ? '<span class="sig">대표</span>' : ''}</span><b style="font-weight:600">${esc(m.p)}</b></div>`).join('')}</div>` : ''}
        <div style="display:flex;flex-direction:column;gap:10px"><h3 style="font-size:14px">위치</h3>
          <div class="row">${svg(ICON.pin, ' style="width:20px;height:20px;color:#B4520A"')}${x.addr ? esc(x.addr) : '<span class="pending">주소는 준비 중이에요. 지도는 장소 이름으로 검색해요.</span>'}</div></div>
        <div class="maps">${maps.join('')}</div>
      </div>
    </div>`;
}

function renderInfo() {
  const I = S.info;
  const val = (key, fallback) => I[key] ? esc(I[key]) : `<span class="pending">${fallback || '준비 중'}</span>`;
  const cars = Object.keys(I).map(key => key.match(/^(\d+)호차 운전$/)).filter(Boolean).map(m => m[1]);
  const photo = I['사진 폴더'];
  ['side-photo', 'tile-photo'].forEach(id => {
    const a = $(id);
    if (photo) { a.href = photo; a.removeAttribute('aria-disabled'); } else { a.href = '#v-info'; a.setAttribute('aria-disabled', 'true'); a.removeAttribute('target'); }
  });
  const q = I['숙소 주소'] || I['숙소 이름'] || '';
  $('v-info').innerHTML = `
    <h1 class="mob-only" style="font-size:24px">숙소 · 교통</h1>
    <div class="card" style="border-radius:22px;padding:18px;display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;gap:12px;align-items:center">
        <span class="badge-ico" style="width:44px;height:44px;background:${KIND.stay.bg};color:${KIND.stay.fg}">${svg(KIND.stay.d)}</span>
        <span class="stack"><span style="font-size:12px;font-weight:600;color:${KIND.stay.fg}">숙소</span><h2 style="font-size:17px">${val('숙소 이름')}</h2></span>
      </div>
      <span style="font-size:13px;color:var(--ink2)">${val('숙소 주소', '주소 준비 중')}</span>
      ${I['숙소 안내'] ? `<span style="font-size:13px;line-height:1.55;color:var(--ink2)">${esc(I['숙소 안내'])}</span>` : ''}
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
        ${I['숙소 전화'] ? `<a class="btn sq" style="background:var(--soft);justify-content:center;font-size:13px" href="tel:${esc(I['숙소 전화'].replace(/[^0-9+]/g, ''))}">전화 ${esc(I['숙소 전화'])}</a>` : '<span class="btn sq pending" style="background:var(--soft);justify-content:center;font-size:13px">전화번호 준비 중</span>'}
        ${q ? `<a class="btn sq" style="background:var(--soft);justify-content:center;font-size:13px" href="https://map.kakao.com/link/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">길찾기</a>` : ''}
      </div>
    </div>
    <div class="card" style="border-radius:22px;padding:18px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;gap:12px;align-items:center">
        <span class="badge-ico" style="width:44px;height:44px;background:${KIND.act.bg};color:${KIND.act.fg}">${svg(ICON.car)}</span>
        <span class="stack"><span style="font-size:12px;font-weight:600;color:${KIND.act.fg}">교통</span><h2 style="font-size:17px">${val('집결 안내')}</h2></span>
      </div>
      <div class="stat3">
        <div><span>인원</span><b>${I['인원'] ? esc(I['인원']) + '명' : '-'}</b></div>
        <div><span>렌트카</span><b>${I['렌트카'] ? esc(I['렌트카']) + '대' : '-'}</b></div>
        <div><span>일정</span><b>${S.items.length}개</b></div>
      </div>
      <h3 style="font-size:14px">렌트카 배치</h3>
      ${cars.length ? cars.map(n => `<div class="car"><b>${n}호차 <span>· 운전 ${val(n + '호차 운전')}</span></b><span style="font-size:13px;color:var(--ink2)">${val(n + '호차 탑승', '탑승자 준비 중')}</span></div>`).join('') : '<span class="small">차량 배치는 준비 중이에요.</span>'}
    </div>
    ${photo ? `<a class="photo" href="${esc(photo)}" target="_blank" rel="noopener"><span class="badge-ico" style="width:44px;height:44px;background:var(--accent);color:var(--ink)">${svg(ICON.camera)}</span><span class="stack"><b style="font-size:15px">사진 업로드 · 공유</b><span class="small">구글 드라이브 폴더가 새 탭으로 열려요</span></span></a>`
      : `<div class="photo" style="opacity:.75"><span class="badge-ico" style="width:44px;height:44px;background:var(--accent);color:var(--ink)">${svg(ICON.camera)}</span><span class="stack"><b style="font-size:15px">사진 업로드 · 공유</b><span class="small">사진 폴더는 준비 중이에요</span></span></div>`}`;
}

function renderViews() {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === S.view));
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === S.view || (S.view === 'v-detail' && b.dataset.go === 'v-schedule')));
}

/* ---------- actions ---------- */

function go(view) {
  if (isDesk()) {
    const el = $(view === 'v-home' ? 'hero' : view);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  S.view = view; renderViews(); window.scrollTo(0, 0);
}

function change(next) {
  S.draft = next; S.changes += 1; S.savedAt = null; render();
}

function act(btn) {
  const row = btn.closest('.erow');
  const a = btn.dataset.act;
  if (a === 'add-open') { S.addOpen = Number(btn.dataset.day); return renderBoard(); }
  if (a === 'add-cancel') { S.addOpen = null; return renderBoard(); }
  if (!row) return;
  const id = row.dataset.id, d = Number(row.dataset.day), i = Number(row.dataset.i);
  if (a === 'up') change(L.moveWithin(S.draft, d, i, i - 1));
  if (a === 'down') change(L.moveWithin(S.draft, d, i, i + 1));
  if (a === 'to') change(L.moveToDay(S.draft, id, Number(btn.dataset.to)));
  if (a === 'del') change(L.removeItem(S.draft, id));
}

async function startEdit() {
  if (!SCRIPT_URL) { S.error = '아직 구글 시트와 연결되지 않아 편집할 수 없어요. 연결 후에 다시 시도해 주세요.'; return renderBanner(); }
  if (S.pw) return enterEdit();
  openPw();
}

function enterEdit() {
  S.editing = true; S.draft = clone(S.items); S.changes = 0; S.savedAt = null; S.addOpen = null; S.remoteChanged = false;
  if (S.view !== 'v-schedule' && !isDesk()) S.view = 'v-schedule';
  render();
}

function exitEdit() {
  if (S.changes && !confirm(`저장하지 않은 변경 ${S.changes}건이 있어요. 저장하지 않고 편집을 끝낼까요?`)) return;
  S.editing = false; S.draft = null; S.changes = 0; S.addOpen = null; S.remoteChanged = false;
  render();
  poll();
}

function openPw() {
  $('pw-err').textContent = ''; $('pw-input').value = '';
  $('pw-modal').hidden = false; $('pw-input').focus();
}
function closePw() { $('pw-modal').hidden = true; $('edit-btn').focus(); }

async function checkPw(e) {
  e.preventDefault();
  const pw = $('pw-input').value;
  $('pw-ok').disabled = true; $('pw-err').textContent = '';
  try {
    const j = await post({ action: 'check', password: pw });
    if (j.ok) { S.pw = pw; sessionStorage.setItem('jr-pw', pw); closePw(); enterEdit(); }
    else $('pw-err').textContent = j.error === 'no_password_set' ? '시트에 편집 비밀번호가 아직 설정되지 않았어요.' : '비밀번호가 맞지 않아요.';
  } catch (err) {
    $('pw-err').textContent = '연결에 실패했어요. 인터넷을 확인하고 다시 시도해 주세요.';
  } finally { $('pw-ok').disabled = false; }
}

async function save() {
  if (!S.changes || S.saving) return;
  S.saving = true; renderSavebar();
  try {
    const j = await post({ action: 'save', password: S.pw, baseHash: S.hash, items: L.toRows(S.draft) });
    if (j.ok) {
      apply(j.data, 'sheet');
      S.draft = clone(S.items); S.changes = 0; S.remoteChanged = false; S.error = '';
      const t = new Date(); S.savedAt = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    } else if (j.error === 'conflict') {
      apply(j.data, 'sheet');
      S.draft = clone(S.items); S.changes = 0; S.remoteChanged = false;
      S.error = '그 사이 다른 사람이 시트를 바꿔서 저장하지 않았어요. 최신 일정을 불러왔으니 바꾸려던 내용을 다시 해 주세요.';
    } else if (j.error === 'wrong_password') {
      S.pw = ''; sessionStorage.removeItem('jr-pw');
      S.error = '비밀번호가 바뀌었어요. 다시 입력한 뒤 저장해 주세요.';
      openPw();
    } else {
      S.error = '저장하지 못했어요. 입력한 내용(시간 형식, 장소 이름)을 확인해 주세요.';
    }
  } catch (err) {
    S.error = '저장 중 연결이 끊겼어요. 바꾼 내용은 그대로 있으니 다시 저장해 주세요.';
  } finally {
    S.saving = false; render();
  }
}

/* ---------- events ---------- */

document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.matches('a[aria-disabled="true"]')) { e.preventDefault(); return go('v-info'); }
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.act) return act(t);
  if (t.classList.contains('daytab')) { S.day = Number(t.dataset.day); S.selId = null; return render(); }
  if (t.closest('#course') && t.dataset.day) { S.day = Number(t.dataset.day); render(); return go('v-schedule'); }
  if (t.classList.contains('tl-card') || t.id === 'next') {
    S.selId = t.dataset.id;
    const it = S.items.find(x => x.id === S.selId);
    if (it) S.day = it.day;
    render();
    if (!isDesk()) go('v-detail');
    return;
  }
  if (t.id === 'edit-btn') return S.editing ? exitEdit() : startEdit();
  if (t.id === 'save-btn') return save();
  if (t.id === 'reset-btn') { S.draft = clone(S.items); S.changes = 0; return render(); }
  if (t.id === 'pw-cancel') return closePw();
});

$('pw-form').addEventListener('submit', checkPw);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pw-modal').hidden) closePw(); });

$('board').addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-add]');
  if (!f) return;
  e.preventDefault();
  const fd = new FormData(f);
  const title = String(fd.get('title') || '').trim();
  const start = String(fd.get('start') || '');
  if (!title || !start) return;
  const day = Number(f.dataset.add);
  S.addOpen = null;
  change(L.addItem(S.draft, { id: 'n' + Date.now(), day, start, end: String(fd.get('end') || ''), type: String(fd.get('type')), title, desc: '', menu: '', addr: '' }));
});

// drag & drop (mouse); phones use the arrow and day buttons
const board = $('board');
const clearDrop = () => board.querySelectorAll('.drop, .over, .dragging').forEach(n => n.classList.remove('drop', 'over', 'dragging'));
board.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.erow');
  if (!row) return;
  S.drag = { id: row.dataset.id, day: Number(row.dataset.day), i: Number(row.dataset.i) };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', row.dataset.id);
  row.classList.add('dragging');
});
board.addEventListener('dragover', (e) => {
  if (!S.drag) return;
  const row = e.target.closest('.erow'), col = e.target.closest('.col');
  if (!col) return;
  e.preventDefault();
  board.querySelectorAll('.drop, .over').forEach(n => n.classList.remove('drop', 'over'));
  if (row && row.dataset.id !== S.drag.id) row.classList.add('drop'); else if (!row) col.classList.add('over');
});
board.addEventListener('dragend', () => { S.drag = null; clearDrop(); });
board.addEventListener('drop', (e) => {
  if (!S.drag) return;
  e.preventDefault();
  const row = e.target.closest('.erow'), col = e.target.closest('.col');
  const from = S.drag; S.drag = null; clearDrop();
  if (!col) return;
  const toDay = Number(col.dataset.day);
  const toI = row ? Number(row.dataset.i) : L.byDay(S.draft, toDay).length;
  if (toDay === from.day) {
    const to = row ? toI : toI - 1;
    if (to !== from.i) change(L.moveWithin(S.draft, toDay, from.i, to));
  } else change(L.moveToDay(S.draft, from.id, toDay, toI));
});

window.addEventListener('beforeunload', (e) => { if (S.editing && S.changes) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
matchMedia('(min-width:960px)').addEventListener('change', render);

// a shared link like …/#v-schedule opens that screen on phones
if (/^#v-(home|schedule|info)$/.test(location.hash)) S.view = location.hash.slice(1);

load();
setInterval(poll, POLL_MS);
