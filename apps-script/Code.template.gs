/**
 * 제주도 간사리트릿 앱 ↔ 구글 시트 연결
 * 이 파일은 build.js가 만듭니다. 시트의 [확장 프로그램 > Apps Script]에 통째로 붙여넣으세요.
 *
 * 처음 한 번:
 *  1. 위쪽 함수 목록에서 setup 을 골라 [실행] → 권한 허용  ("앱 일정", "앱 정보" 탭이 생깁니다)
 *  2. 왼쪽 [프로젝트 설정(톱니)] > 스크립트 속성 > EDIT_PASSWORD 에 편집 비밀번호 저장
 *  3. [배포] > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 → 웹 앱 URL 복사
 */

const APP_TAB = '앱 일정';
const INFO_TAB = '앱 정보';
const HEAD = ['일차', '시작', '종료', '유형', '장소', '설명', '메뉴', '주소'];
const KEYS = ['day', 'start', 'end', 'type', 'title', 'desc', 'menu', 'addr'];
const MAX_ITEMS = 200;
const SEED = __SEED__;

function doGet() {
  return json_({ ok: true, data: readAll_() });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }

  const pw = PropertiesService.getScriptProperties().getProperty('EDIT_PASSWORD');
  if (!pw) return json_({ ok: false, error: 'no_password_set' });
  if (String(body.password || '') !== pw) { Utilities.sleep(800); return json_({ ok: false, error: 'wrong_password' }); }
  if (body.action === 'check') return json_({ ok: true });
  if (body.action !== 'save') return json_({ ok: false, error: 'bad_request' });

  const rows = clean_(body.items);
  if (!rows) return json_({ ok: false, error: 'bad_items' });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cur = readAll_();
    // someone changed the sheet (or saved from another phone) since this editor loaded it
    if (body.baseHash !== cur.hash) return json_({ ok: false, error: 'conflict', data: cur });
    writeItems_(rows);
    return json_({ ok: true, data: readAll_() });
  } finally {
    lock.releaseLock();
  }
}

function readAll_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(APP_TAB);
  const items = [];
  if (sh && sh.getLastRow() > 1) {
    const vals = sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getDisplayValues();
    vals.forEach(r => {
      if (!String(r[4]).trim()) return;
      const o = {};
      KEYS.forEach((k, i) => { o[k] = String(r[i]).trim(); });
      o.day = Number(o.day) || 1;
      items.push(o);
    });
  }
  const info = {};
  const ish = ss.getSheetByName(INFO_TAB);
  if (ish && ish.getLastRow() > 1) {
    ish.getRange(2, 1, ish.getLastRow() - 1, 2).getDisplayValues().forEach(r => {
      if (String(r[0]).trim()) info[String(r[0]).trim()] = String(r[1]).trim();
    });
  }
  return { items: items, info: info, hash: hash_(items) };
}

function hash_(items) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(items), Utilities.Charset.UTF_8);
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

// trust boundary: everything from the app is checked before it touches the sheet
function clean_(items) {
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return null;
  const time = /^(\d{1,2}:\d{2})?$/;
  const out = [];
  for (const x of items) {
    if (!x || typeof x !== 'object') return null;
    const day = Number(x.day);
    if (!(day >= 1 && day <= 9 && Math.floor(day) === day)) return null;
    const r = [day];
    for (const k of KEYS.slice(1)) {
      const v = String(x[k] == null ? '' : x[k]).trim();
      if (v.length > (k === 'desc' || k === 'menu' ? 2000 : 200)) return null;
      if ((k === 'start' || k === 'end') && !time.test(v)) return null;
      // a leading = + - @ would make the sheet treat the text as a formula
      r.push(/^[=+\-@]/.test(v) ? "'" + v : v);
    }
    if (!r[4]) return null;
    out.push(r);
  }
  return out;
}

function writeItems_(rows) {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP_TAB);
  const last = Math.max(sh.getLastRow(), 1);
  if (last > 1) sh.getRange(2, 1, last - 1, HEAD.length).clearContent();
  if (rows.length) {
    sh.getRange(2, 1, rows.length, HEAD.length).setNumberFormat('@').setValues(rows);
  }
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(APP_TAB);
  if (!sh) {
    sh = ss.insertSheet(APP_TAB);
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#FDF0E2');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, 500, HEAD.length).setNumberFormat('@');
    writeItems_(SEED.items.map(x => KEYS.map(k => k === 'day' ? x.day : x[k])));
    sh.setColumnWidths(1, 1, 50); sh.setColumnWidths(2, 2, 60); sh.setColumnWidth(5, 200);
    sh.setColumnWidth(6, 360); sh.setColumnWidth(7, 300); sh.setColumnWidth(8, 220);
  }
  let ish = ss.getSheetByName(INFO_TAB);
  if (!ish) {
    ish = ss.insertSheet(INFO_TAB);
    ish.getRange(1, 1, 1, 2).setValues([['항목', '내용']]).setFontWeight('bold').setBackground('#FDF0E2');
    ish.setFrozenRows(1);
    ish.getRange(2, 1, SEED.info.length, 2).setNumberFormat('@').setValues(SEED.info);
    ish.setColumnWidth(1, 120); ish.setColumnWidth(2, 360);
  }
  SpreadsheetApp.flush();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
