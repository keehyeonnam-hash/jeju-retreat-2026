/**
 * 제주도 간사리트릿 앱 ↔ 구글 시트 연결
 * 시트의 [확장 프로그램 > Apps Script]에 통째로 붙여넣으세요.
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
const SEED = {
  "items": [
    {
      "day": 1,
      "start": "06:00",
      "end": "08:00",
      "type": "이동",
      "title": "김포 → 제주 비행기",
      "desc": "김포공항에서 출발해 07:30 제주공항에 도착해요. 항공권은 각자 예매해요.",
      "menu": "항공권 (개별)=약 70,000원",
      "addr": ""
    },
    {
      "day": 1,
      "start": "08:00",
      "end": "09:00",
      "type": "이동",
      "title": "렌트카 수령",
      "desc": "렌트카 2대를 받아 이동해요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 1,
      "start": "09:30",
      "end": "10:30",
      "type": "식사",
      "title": "자매국수",
      "desc": "1일차 아침 식사예요. 고기국수는 17명 모두, 돔베고기는 4개 주문할 예정이에요.",
      "menu": "고기국수=10,000원*; 비빔국수=10,000원; 돔베고기(小)=19,000원",
      "addr": ""
    },
    {
      "day": 1,
      "start": "11:00",
      "end": "12:00",
      "type": "체험",
      "title": "감귤농장 귤 따기",
      "desc": "귤 따기 체험이에요.",
      "menu": "A. 감귤체험 2kg + 시식=12,000원*; A + 청귤음료=16,000원",
      "addr": ""
    },
    {
      "day": 1,
      "start": "12:30",
      "end": "13:30",
      "type": "식사",
      "title": "이재모 피자",
      "desc": "1일차 점심이에요. 피자 L 4판, 김치볶음밥 4개, 스파게티 5개, 음료 17잔을 주문할 예정이에요.",
      "menu": "피자 L=33,000원*; 김치볶음밥=11,000원; 스파게티=10,000원; 음료=2,000원",
      "addr": ""
    },
    {
      "day": 1,
      "start": "14:00",
      "end": "15:00",
      "type": "관광",
      "title": "애월 한담해안산책로",
      "desc": "애월 바닷가를 따라 함께 걸어요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 1,
      "start": "15:00",
      "end": "16:00",
      "type": "카페",
      "title": "애월 해안 카페 봄날",
      "desc": "산책 후 해안 카페에서 쉬어가요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 1,
      "start": "16:30",
      "end": "18:00",
      "type": "관광",
      "title": "새별오름",
      "desc": "오름에 올라 노을을 구경해요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 1,
      "start": "18:30",
      "end": "20:00",
      "type": "식사",
      "title": "귤품은 흑돼지",
      "desc": "1일차 저녁이에요. 제주 흑돼지 무한리필로 17명이 함께 먹어요.",
      "menu": "제주 흑돼지 무한리필 (1인)=25,000원*",
      "addr": ""
    },
    {
      "day": 1,
      "start": "20:30",
      "end": "21:00",
      "type": "숙소",
      "title": "제주 한화리조트",
      "desc": "체크인 후 쉬어요. 4인실 4개가 잡혀 있어요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 2,
      "start": "06:00",
      "end": "10:00",
      "type": "숙소",
      "title": "오전 휴식",
      "desc": "오전은 자유롭게 쉬어요. 원하는 사람은 성산 일출을 보러 가도 좋아요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 2,
      "start": "10:30",
      "end": "11:30",
      "type": "관광",
      "title": "교래자연휴양림",
      "desc": "휴양림 숲길을 함께 걸어요.",
      "menu": "입장료 (1인)=1,000원",
      "addr": ""
    },
    {
      "day": 2,
      "start": "12:30",
      "end": "13:30",
      "type": "식사",
      "title": "성산봄죽칼국수 성산점",
      "desc": "2일차 점심이에요. 보말 칼국수 17그릇을 주문할 예정이에요.",
      "menu": "보말 칼국수=15,000원*; 보말죽=15,000원; 전복칼국수=13,000원",
      "addr": ""
    },
    {
      "day": 2,
      "start": "14:00",
      "end": "15:30",
      "type": "카페",
      "title": "섭지코지 & 플로이스트 카페",
      "desc": "섭지코지를 둘러보고 플로이스트 베이커리 카페에서 쉬어가요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 2,
      "start": "16:00",
      "end": "17:00",
      "type": "관광",
      "title": "만장굴",
      "desc": "만장굴을 함께 둘러봐요.",
      "menu": "입장료 (1인)=4,000원",
      "addr": ""
    },
    {
      "day": 2,
      "start": "17:30",
      "end": "18:30",
      "type": "식사",
      "title": "제주마당",
      "desc": "2일차 저녁이에요. 4인 세트 기준이에요. 후보로 제주갈치 충민정, 바른갈치 제주공항점도 있어요.",
      "menu": "4인 Set=150,000원*",
      "addr": ""
    },
    {
      "day": 2,
      "start": "19:00",
      "end": "20:00",
      "type": "이동",
      "title": "렌트카 반납 · 공항 이동",
      "desc": "19:00에 렌트카를 반납하고 19:30에 공항으로 이동해요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 2,
      "start": "20:00",
      "end": "21:00",
      "type": "이동",
      "title": "제주공항 도착",
      "desc": "제주공항에 도착해 탑승 수속을 해요.",
      "menu": "",
      "addr": ""
    },
    {
      "day": 2,
      "start": "21:00",
      "end": "22:00",
      "type": "이동",
      "title": "제주 → 김포 비행기",
      "desc": "제주에서 김포로 돌아가요. 1박 2일 수고 많으셨어요!",
      "menu": "항공권 (개별)=약 70,000원",
      "addr": ""
    }
  ],
  "info": [
    [
      "리트릿 이름",
      "제주도 간사리트릿"
    ],
    [
      "시작일",
      "2026-12-14"
    ],
    [
      "종료일",
      "2026-12-15"
    ],
    [
      "인원",
      "17"
    ],
    [
      "렌트카",
      "2"
    ],
    [
      "집결 안내",
      "김포공항 06:00 출발 · 항공권은 각자 예매"
    ],
    [
      "숙소 이름",
      "제주 한화리조트"
    ],
    [
      "숙소 주소",
      ""
    ],
    [
      "숙소 전화",
      ""
    ],
    [
      "숙소 안내",
      "4인실 4개 · 20:30 체크인"
    ],
    [
      "사진 폴더",
      ""
    ],
    [
      "1호차 운전",
      ""
    ],
    [
      "1호차 탑승",
      ""
    ],
    [
      "2호차 운전",
      ""
    ],
    [
      "2호차 탑승",
      ""
    ]
  ]
};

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
