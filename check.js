// Self-check for logic.js: node check.js
const assert = require('assert');
const L = require('./logic.js');
const seed = require('./data/seed.json');

const items = seed.items.map((x, i) => ({ ...x, id: 'r' + i }));
const d1 = () => L.byDay(cur, 1);
let cur = items;

// menu parsing
assert.deepStrictEqual(L.parseMenu('고기국수=10,000원*; 비빔국수=10,000원'),
  [{ n: '고기국수', p: '10,000원', sig: true }, { n: '비빔국수', p: '10,000원', sig: false }]);
assert.deepStrictEqual(L.parseMenu(''), []);

// same-day move: places swap, time slots stay
cur = L.moveWithin(cur, 1, 0, 1);
assert.strictEqual(d1()[0].title, '렌트카 수령');
assert.strictEqual(d1()[0].start, '06:00');
assert.strictEqual(d1()[1].title, '김포 → 제주 비행기');
assert.strictEqual(d1()[1].start, '08:00');
assert.strictEqual(cur.length, items.length);
assert.deepStrictEqual(L.byDay(cur, 2), L.byDay(items, 2), 'day 2 untouched');

// out-of-range move is a no-op
assert.strictEqual(L.moveWithin(cur, 1, 0, 99), cur);

// move to another day keeps its own time and is flagged
const id = d1()[2].id;
cur = L.moveToDay(cur, id, 2);
const moved = L.byDay(cur, 2).at(-1);
assert.strictEqual(moved.id, id);
assert.strictEqual(moved.day, 2);
assert.strictEqual(moved.start, '09:30');
assert.ok(moved.checkTime);
assert.strictEqual(d1().length, 9);

// add goes in time order
cur = L.addItem(cur, { id: 'n1', day: 1, start: '13:45', end: '', type: '식사', title: '동문시장' });
const titles = d1().map(x => x.title);
assert.strictEqual(titles[titles.indexOf('동문시장') - 1], '이재모 피자');
cur = L.addItem(cur, { id: 'n2', day: 1, start: '5:00', end: '', type: '이동', title: '집 출발' });
assert.strictEqual(d1()[0].title, '집 출발');

// remove
cur = L.removeItem(cur, 'n1');
assert.ok(!cur.some(x => x.id === 'n1'));

// day order is always 1 then 2
const order = cur.map(x => x.day);
assert.deepStrictEqual(order, order.slice().sort((a, b) => a - b));

// rows for the sheet carry no ids or flags
assert.deepStrictEqual(Object.keys(L.toRows(cur)[0]), ['day', 'start', 'end', 'type', 'title', 'desc', 'menu', 'addr']);

assert.strictEqual(L.kindOf('식사'), 'food');
assert.strictEqual(L.kindOf('휴식'), 'stay');
assert.strictEqual(L.kindOf('이동'), 'move');
console.log('ok');
