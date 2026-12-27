// Sheet schema and row helpers. Top-level constants use `var` so the test harness can read them.

var SHEETS_ = { guests: 'Гості', answers: 'Відповіді', playlist: 'Плейлист', photos: 'Фото', settings: 'Налаштування' };
var GUEST_HEADERS_ = ['token', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'афтепаті', 'посилання'];
var ANSWER_HEADERS_ = ['token', "ім'я", 'будуть', 'хто прийде', "ім'я супутника", 'кількість дітей', 'трансфер', 'напої',
  'пісня 1', 'пісня 2', 'пісня 3', 'оновлено'];
// What earlier versions of the site used; setup() takes these out of the sheets when they hold nothing.
var OLD_COLUMNS_ = { guests: ['для конверта', 'прохання'], answers: ['вік дітей', 'харчування', 'будиночок', 'побажання'] };
var OLD_SETTINGS_ = ["Контакт: ім'я", 'Контакт: телефон', 'Збір для ЗСУ'];
var PHOTO_HEADERS_ = ['час', 'token', "ім'я гостя", 'назва файла', 'id файла', 'w', 'h'];
var SETTINGS_KEYS_ = {
  notifyEmail: 'Email для сповіщень',
  jarUrl: 'Банка monobank',
  albumOpen: 'Альбом відкривається',
  photoLimitTotal: 'Ліміт фото всього',
  photoLimitGuest: 'Ліміт фото на гостя',
  albumCode: 'Код альбому',
};
// Must match PLUS_ONE_LABEL and DRINKS in src/config.ts.
var PLUS_ONE_LABEL_ = 'Супутник(ця)';
var DRINKS_ = ['Біле вино', 'Червоне вино', 'Ігристе', 'Віскі', 'Ром', 'Джин', 'Горілка', 'Безалкогольне'];
var TOKEN_RE_ = /^[A-Za-z0-9]{8,}$/;
var TEXT_LIMIT_ = 300;
var TZ_ = 'Europe/Kyiv';
var TIME_FORMAT_ = 'dd.MM.yyyy HH:mm';
var WEDDING_DAY_ = '2027-06-13';
// The couple's own trial guest: the album is always open for this name, so it can be tried before the wedding.
var TEST_GUEST_ = 'Тестовий гість';

function now_() {
  return new Date();
}

function str_(v) {
  return v == null ? '' : String(v).trim();
}

function normHeader_(h) {
  return str_(h).toLowerCase().replace(/[’ʼ`]/g, "'");
}

function headerIndex_(headers) {
  var idx = {};
  for (var i = 0; i < headers.length; i++) {
    var key = normHeader_(headers[i]);
    if (key && !(key in idx)) idx[key] = i;
  }
  return idx;
}

function sheet_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function isBlankRow_(row) {
  for (var i = 0; i < row.length; i++) if (row[i] !== '' && row[i] != null) return false;
  return true;
}

function readTable_(sheet) {
  var values = sheet.getDataRange().getValues();
  var idx = headerIndex_(values[0] || []);
  var rows = [];
  var rowNumbers = [];
  for (var i = 1; i < values.length; i++) {
    if (isBlankRow_(values[i])) continue;
    rows.push(values[i]);
    rowNumbers.push(i + 1);
  }
  return { idx: idx, rows: rows, rowNumbers: rowNumbers };
}

function cell_(row, idx, name) {
  var i = idx[name];
  return i == null ? '' : row[i];
}

function isYes_(v) {
  if (v === true) return true;
  return ['так', 'yes', 'true', '1', 'x', '✓'].indexOf(str_(v).toLowerCase()) >= 0;
}

function isPlusOne_(s) {
  return s.replace(/\s/g, '') === '+1';
}

function parseGuestRow_(row, idx) {
  var parts = str_(cell_(row, idx, 'учасники')).split(',').map(str_).filter(function (p) { return p; });
  // A number is how many children the form suggests; «так» asks without suggesting.
  var kidsCell = cell_(row, idx, 'діти');
  var kidsInvited = Math.max(0, Math.min(20, Math.round(Number(str_(kidsCell))) || 0));
  return {
    salutation: str_(cell_(row, idx, 'звертання')),
    name: str_(cell_(row, idx, "ім'я")),
    participants: parts.filter(function (p) { return !isPlusOne_(p); }),
    plusOne: parts.some(isPlusOne_),
    kids: kidsInvited > 0 || isYes_(kidsCell),
    kidsInvited: kidsInvited,
    stay: isYes_(cell_(row, idx, 'житло')),
    afterparty: isYes_(cell_(row, idx, 'афтепаті')),
  };
}

function findGuest_(token) {
  if (!TOKEN_RE_.test(String(token || ''))) return null;
  var sheet = sheet_(SHEETS_.guests);
  if (!sheet) return null;
  var t = readTable_(sheet);
  for (var i = 0; i < t.rows.length; i++) {
    if (str_(cell_(t.rows[i], t.idx, 'token')) === token) {
      return { guest: parseGuestRow_(t.rows[i], t.idx), row: t.rowNumbers[i] };
    }
  }
  return null;
}

function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

function dateKey_(v) {
  if (isDate_(v)) return Utilities.formatDate(v, TZ_, 'yyyy-MM-dd');
  var s = str_(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

function readSettings_() {
  var map = {};
  var sheet = sheet_(SHEETS_.settings);
  if (sheet) {
    var values = sheet.getDataRange().getValues();
    for (var i = 1; i < values.length; i++) map[normHeader_(values[i][0])] = values[i][1];
  }
  function get(key) {
    var v = map[normHeader_(SETTINGS_KEYS_[key])];
    return v == null ? '' : v;
  }
  function num(key, fallback) {
    var n = Number(get(key));
    return get(key) === '' || !isFinite(n) || n <= 0 ? fallback : Math.floor(n);
  }
  return {
    notifyEmail: str_(get('notifyEmail')),
    jarUrl: str_(get('jarUrl')),
    albumOpen: dateKey_(get('albumOpen')),
    photoLimitTotal: num('photoLimitTotal', 500),
    photoLimitGuest: num('photoLimitGuest', 30),
    albumCode: str_(get('albumCode')),
  };
}

/**
 * Text that Sheets would read as a formula, a number or a date («7 червня»), or whose own first apostrophe it would drop,
 * gets a leading apostrophe, which Sheets stores as plain text.
 */
function safeCell_(v) {
  var s = v == null ? '' : String(v);
  return /^[=+\-@'\d]/.test(s) ? "'" + s : s;
}
