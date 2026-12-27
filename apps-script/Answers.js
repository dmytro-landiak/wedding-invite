// RSVP answers: validation against the guest row and conversion to and from a sheet row.

var YES_NO_ = { yes: 'так', no: 'ні' };

function clip_(v) {
  return str_(v).slice(0, TEXT_LIMIT_);
}

function strList_(v) {
  return Array.isArray(v) ? v.map(str_) : [];
}

function emptyAnswer_(attending) {
  return { attending: attending, who: [], plusOneName: '', kidsCount: null, transfer: '', drinks: [],
    songs: ['', '', ''] };
}

/** Returns a clean answer the guest row allows, or null when `attending` is not yes/no. */
function sanitizeAnswer_(raw, guest) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.attending !== 'yes' && raw.attending !== 'no') return null;
  var a = emptyAnswer_(raw.attending);
  if (a.attending === 'no') return a;

  var allowed = guest.participants.slice();
  if (guest.plusOne) allowed.push(PLUS_ONE_LABEL_);
  var who = strList_(raw.who);
  a.who = allowed.filter(function (n) { return who.indexOf(n) >= 0; });
  if (a.who.indexOf(PLUS_ONE_LABEL_) >= 0) a.plusOneName = clip_(raw.plusOneName);

  if (guest.kids) {
    var n = Number(raw.kidsCount);
    a.kidsCount = raw.kidsCount == null || raw.kidsCount === '' || !isFinite(n) ? null : Math.max(0, Math.min(20, Math.round(n)));
  }
  a.transfer = raw.transfer === 'yes' || raw.transfer === 'no' ? raw.transfer : '';
  var drinks = strList_(raw.drinks);
  a.drinks = DRINKS_.filter(function (d) { return drinks.indexOf(d) >= 0; });
  var songs = Array.isArray(raw.songs) ? raw.songs : [];
  a.songs = [clip_(songs[0]), clip_(songs[1]), clip_(songs[2])];
  return a;
}

/** Row in ANSWER_HEADERS_ order. */
function answerToRow_(token, a, guest, now) {
  return [
    token,
    safeCell_(guest.name),
    YES_NO_[a.attending] || '',
    safeCell_(a.who.join(', ')),
    safeCell_(a.plusOneName),
    a.kidsCount == null ? '' : a.kidsCount,
    YES_NO_[a.transfer] || '',
    a.drinks.join(', '),
    safeCell_(a.songs[0]),
    safeCell_(a.songs[1]),
    safeCell_(a.songs[2]),
    now,
  ];
}

/** Writes the answer under its headers, wherever they stand, and leaves the couple's own columns alone. */
function writeAnswer_(sheet, rowNumber, row) {
  var width = Math.max(1, sheet.getLastColumn());
  var idx = headerIndex_(sheet.getRange(1, 1, 1, width).getValues()[0]);
  var at = rowNumber || sheet.getLastRow() + 1;
  ANSWER_HEADERS_.forEach(function (h, i) {
    if (idx[h] == null) {
      sheet.getRange(1, width + 1).setValue(h);
      idx[h] = width++;
    }
    var cell = sheet.getRange(at, idx[h] + 1);
    if (h === 'оновлено') cell.setNumberFormat(TIME_FORMAT_);
    cell.setValue(row[i]);
  });
}

function keyOf_(map, value) {
  for (var k in map) if (map[k] === value) return k;
  return '';
}

function splitList_(v) {
  return str_(v).split(',').map(str_).filter(function (s) { return s; });
}

function rowToAnswer_(row, idx) {
  var kids = cell_(row, idx, 'кількість дітей');
  return {
    attending: keyOf_(YES_NO_, str_(cell_(row, idx, 'будуть'))),
    who: splitList_(cell_(row, idx, 'хто прийде')),
    plusOneName: str_(cell_(row, idx, "ім'я супутника")),
    kidsCount: kids === '' || kids == null || !isFinite(Number(kids)) ? null : Number(kids),
    transfer: keyOf_(YES_NO_, str_(cell_(row, idx, 'трансфер'))),
    drinks: splitList_(cell_(row, idx, 'напої')),
    songs: [str_(cell_(row, idx, 'пісня 1')), str_(cell_(row, idx, 'пісня 2')), str_(cell_(row, idx, 'пісня 3'))],
  };
}
