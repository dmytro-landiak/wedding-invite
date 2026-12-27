// Spreadsheet menu «Запрошення»: first-time setup and per-guest links.

var SITE_URL_ = 'https://dmytro-landiak.github.io/wedding-invite/';
// Semicolons work in every locale; with commas a sheet in the Ukrainian locale shows #ERROR!.
var PLAYLIST_FORMULA_ = "=IFERROR(UNIQUE(FILTER(FLATTEN('Відповіді'!I2:K);FLATTEN('Відповіді'!I2:K)<>\"\"));\"\")";
var TOKEN_CHARS_ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Запрошення')
    .addItem('Створити посилання', 'generateLinks')
    .addItem('Налаштувати', 'setup')
    .addToUi();
}

/** Random [A-Za-z0-9] string; bytes of 248 and above are skipped so every character is equally likely. */
function makeToken_(len) {
  var out = '';
  while (out.length < len) {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid());
    for (var i = 0; i < bytes.length && out.length < len; i++) {
      var b = bytes[i] & 0xff;
      if (b < 248) out += TOKEN_CHARS_.charAt(b % 62);
    }
  }
  return out;
}

function ensureSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }
  // Columns added in a later version go to the end, so the couple's own columns and rows stay where they are.
  var width = sheet.getLastColumn();
  var have = sheet.getRange(1, 1, 1, width).getValues()[0].map(normHeader_);
  var missing = headers.filter(function (h) { return have.indexOf(normHeader_(h)) < 0; });
  if (missing.length) sheet.getRange(1, width + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  return sheet;
}

function ensureSettings_(sheet) {
  var have = {};
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) have[normHeader_(values[i][0])] = true;
  var defaults = { photoLimitTotal: 500, photoLimitGuest: 30, albumCode: makeToken_(8), albumOpen: WEDDING_DAY_ };
  for (var key in SETTINGS_KEYS_) {
    if (!have[normHeader_(SETTINGS_KEYS_[key])]) {
      sheet.appendRow([SETTINGS_KEYS_[key], key in defaults ? defaults[key] : '']);
    }
  }
  // Without a day the album would stay closed for ever.
  for (var j = 1; j < values.length; j++) {
    if (normHeader_(values[j][0]) === normHeader_(SETTINGS_KEYS_.albumOpen) && !str_(values[j][1])) {
      sheet.getRange(j + 1, 2).setValue(WEDDING_DAY_);
    }
  }
}

/** Takes out the columns and settings the site no longer uses; those with anything in them stay and are returned. */
function removeOld_() {
  var kept = [];
  ['guests', 'answers'].forEach(function (key) {
    var sheet = sheet_(SHEETS_[key]);
    if (!sheet) return;
    var t = readTable_(sheet);
    var found = [];
    OLD_COLUMNS_[key].forEach(function (h) {
      if (t.idx[h] == null) return;
      var used = t.rows.some(function (row) { return str_(row[t.idx[h]]) && str_(cell_(row, t.idx, "ім'я")) !== TEST_GUEST_; });
      if (used) kept.push(SHEETS_[key] + ': ' + h);
      else found.push(t.idx[h]);
    });
    found.sort(function (a, b) { return b - a; }).forEach(function (i) { sheet.deleteColumn(i + 1); });
  });
  var settings = sheet_(SHEETS_.settings);
  var values = settings ? settings.getDataRange().getValues() : [];
  var old = OLD_SETTINGS_.map(normHeader_);
  for (var i = values.length - 1; i >= 1; i--) {
    if (old.indexOf(normHeader_(values[i][0])) < 0) continue;
    if (str_(values[i][1])) kept.push(SHEETS_.settings + ': ' + values[i][0]);
    else settings.deleteRow(i + 1);
  }
  return kept;
}

/** The playlist reads the song columns where they stand now. */
function playlistFormula_() {
  var sheet = sheet_(SHEETS_.answers);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(normHeader_);
  var first = String.fromCharCode(65 + headers.indexOf('пісня 1'));
  var last = String.fromCharCode(65 + headers.indexOf('пісня 3'));
  return PLAYLIST_FORMULA_.replace(/I2:K/g, first + '2:' + last);
}

/** Shows the time as well as the date; left alone, Sheets sometimes shows only the date. */
function formatTimes_(sheet, header) {
  var col = headerIndex_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0])[header];
  if (col != null) sheet.getRange(2, col + 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat(TIME_FORMAT_);
}

/** Gives every named guest row without a token a new one, and writes the link of every row with a token. */
function fillLinks_() {
  var sheet = sheet_(SHEETS_.guests);
  var t = readTable_(sheet);
  var iToken = t.idx['token'];
  var iName = t.idx["ім'я"];
  var iLink = t.idx['посилання'];
  if (iToken == null || iName == null) throw new Error('В аркуші «Гості» немає колонки token або ім\'я');
  var used = {};
  t.rows.forEach(function (row) {
    var token = str_(row[iToken]);
    if (token) used[token] = true;
  });
  var created = 0;
  for (var i = 0; i < t.rows.length; i++) {
    var token = str_(t.rows[i][iToken]);
    if (!token && str_(t.rows[i][iName])) {
      do {
        token = makeToken_(10);
      } while (used[token]);
      used[token] = true;
      sheet.getRange(t.rowNumbers[i], iToken + 1).setValue(token);
      created++;
    }
    if (token && iLink != null) sheet.getRange(t.rowNumbers[i], iLink + 1).setValue(SITE_URL_ + '?g=' + token);
  }
  return created;
}

function generateLinks() {
  var created = fillLinks_();
  bumpCache_();
  SpreadsheetApp.getUi().alert('Нових посилань: ' + created + '. Посилання для кожного гостя в колонці «посилання».');
  return created;
}

function setup() {
  var kept = removeOld_();
  var guests = ensureSheet_(SHEETS_.guests, GUEST_HEADERS_);
  formatTimes_(ensureSheet_(SHEETS_.answers, ANSWER_HEADERS_), 'оновлено');
  ensureSheet_(SHEETS_.playlist, ['Пісня']).getRange(2, 1).setFormula(playlistFormula_());
  formatTimes_(ensureSheet_(SHEETS_.photos, PHOTO_HEADERS_), 'час');
  ensureSettings_(ensureSheet_(SHEETS_.settings, ['Параметр', 'Значення']));
  if (guests.getLastRow() < 2) {
    guests.appendRow(['', 'Любий', TEST_GUEST_, 'Тест, +1', 'так', 'так', 'так', '']);
  }
  fillLinks_();
  bumpCache_();
  // Creating the album folder and touching Mail makes Google ask for every permission now, not on a guest's request.
  ensurePhotoFolder_();
  MailApp.getRemainingDailyQuota();
  SpreadsheetApp.getUi().alert('Готово. Таблиця налаштована, посилання тестового гостя в аркуші «Гості».' +
    (kept.length ? ' Більше не використовується, але має дані, тому лишилось: ' + kept.join('; ') + '.' : ''));
}
