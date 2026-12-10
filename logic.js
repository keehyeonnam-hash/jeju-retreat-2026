// Pure schedule logic shared by the page and check.js. No DOM here.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Logic = api;
})(this, function () {
  const TYPES = ['식사', '카페', '관광', '체험', '숙소', '이동'];

  function kindOf(type) {
    const s = String(type || '');
    if (/식사|맛집|식당/.test(s)) return 'food';
    if (/카페|커피|디저트/.test(s)) return 'cafe';
    if (/숙소|호텔|휴식|체크/.test(s)) return 'stay';
    if (/체험|액티비티|카약/.test(s)) return 'act';
    if (/관광|산책|사진|나눔/.test(s)) return 'tour';
    return 'move';
  }

  // "9:30" and "09:30" sort the same
  function timeKey(t) {
    const m = String(t || '').match(/(\d{1,2}):(\d{2})/);
    return m ? m[1].padStart(2, '0') + ':' + m[2] : '99:99';
  }

  function whenOf(t) {
    const h = parseInt(timeKey(t), 10);
    if (h < 11) return '오전';
    if (h < 14) return '점심';
    if (h < 17) return '오후';
    if (h < 20) return '저녁';
    return '밤';
  }

  // "고기국수=10,000원*; 비빔국수=10,000원" -> [{n, p, sig}]; * marks the signature item
  function parseMenu(s) {
    return String(s || '').split(/[\n;]+/).map(x => x.trim()).filter(Boolean).map(tok => {
      let sig = false;
      if (tok.endsWith('*')) { sig = true; tok = tok.slice(0, -1).trim(); }
      const eq = tok.indexOf('=');
      return eq >= 0 ? { n: tok.slice(0, eq).trim(), p: tok.slice(eq + 1).trim(), sig } : { n: tok, p: '', sig };
    });
  }

  function days(items) {
    return [...new Set(items.map(x => Number(x.day)))].filter(Boolean).sort((a, b) => a - b);
  }

  function byDay(items, d) {
    return items.filter(x => Number(x.day) === Number(d));
  }

  // keep row order: day 1 rows, then day 2 rows, each in their own order
  function join(items, d, dayList) {
    const out = [];
    const all = [...new Set([...days(items), Number(d)])].sort((a, b) => a - b);
    for (const k of all) out.push(...(k === Number(d) ? dayList : byDay(items, k)));
    return out;
  }

  // Same day: the time slots stay where they are and the places move between them.
  function moveWithin(items, d, from, to) {
    const list = byDay(items, d);
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return items;
    const slots = list.map(x => [x.start, x.end]);
    const next = list.slice();
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    return join(items, d, next.map((o, i) =>
      o.start === slots[i][0] && o.end === slots[i][1] ? o : { ...o, start: slots[i][0], end: slots[i][1] }));
  }

  // Another day: the place keeps its own times and is flagged so someone checks them.
  function moveToDay(items, id, toDay, toIndex) {
    const it = items.find(x => x.id === id);
    if (!it || Number(it.day) === Number(toDay)) return items;
    const rest = items.filter(x => x.id !== id);
    const target = byDay(rest, toDay);
    const at = toIndex == null ? target.length : Math.max(0, Math.min(toIndex, target.length));
    target.splice(at, 0, { ...it, day: Number(toDay), checkTime: true });
    return join(rest, toDay, target);
  }

  function removeItem(items, id) {
    return items.filter(x => x.id !== id);
  }

  // new places go where their start time belongs
  function addItem(items, item) {
    const list = byDay(items, item.day);
    const at = list.findIndex(x => timeKey(x.start) > timeKey(item.start));
    list.splice(at < 0 ? list.length : at, 0, item);
    return join(items, item.day, list);
  }

  // what the sheet stores: no ids, no flags
  function toRows(items) {
    return items.map(x => ({
      day: Number(x.day), start: x.start || '', end: x.end || '', type: x.type || '',
      title: x.title || '', desc: x.desc || '', menu: x.menu || '', addr: x.addr || ''
    }));
  }

  return { TYPES, kindOf, timeKey, whenOf, parseMenu, days, byDay, moveWithin, moveToDay, removeItem, addItem, toRows };
});
