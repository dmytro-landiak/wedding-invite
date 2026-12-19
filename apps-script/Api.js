// Web app entry points. Every response is JSON; nothing lists guests or answers in bulk.

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.album != null) return json_(handleAlbumList_(p.album === '1' ? { g: p.g } : { album: p.album }));
    return json_(handleGuest_(p.g));
  } catch (err) {
    console.error(err);
    return json_({ error: 'server' });
  }
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ error: 'bad_request' });
  }
  if (!body || typeof body !== 'object') return json_({ error: 'bad_request' });
  try {
    if (body.action === 'answer') return json_(handleAnswer_(body));
    if (body.action === 'photo') return json_(handlePhoto_(body));
    return json_({ error: 'bad_request' });
  } catch (err) {
    console.error(err);
    return json_({ error: 'server' });
  }
}

function handleGuest_(token) {
  var found = findGuest_(token);
  if (!found) return { error: 'not_found' };
  var s = readSettings_();
  var saved = findAnswer_(token);
  return {
    guest: found.guest,
    answer: saved ? saved.answer : null,
    contact: { name: s.contactName, phone: s.contactPhone, jarUrl: s.jarUrl, armyUrl: s.armyUrl, albumOpen: s.albumOpen },
  };
}

function answersSheet_() {
  var sheet = sheet_(SHEETS_.answers);
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SHEETS_.answers);
    sheet.appendRow(ANSWER_HEADERS_);
  }
  return sheet;
}

function findAnswer_(token) {
  var sheet = sheet_(SHEETS_.answers);
  if (!sheet) return null;
  var t = readTable_(sheet);
  for (var i = 0; i < t.rows.length; i++) {
    if (str_(cell_(t.rows[i], t.idx, 'token')) === token) {
      return { row: t.rowNumbers[i], answer: rowToAnswer_(t.rows[i], t.idx) };
    }
  }
  return null;
}

function handleAnswer_(body) {
  var found = findGuest_(body.g);
  if (!found) return { error: 'not_found' };
  var answer = sanitizeAnswer_(body.answer, found.guest);
  if (!answer) return { error: 'bad_request' };

  var isUpdate = false;
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = answersSheet_();
    var saved = findAnswer_(body.g);
    var row = answerToRow_(body.g, answer, found.guest, now_());
    if (saved) {
      sheet.getRange(saved.row, 1, 1, row.length).setValues([row]);
      isUpdate = true;
    } else {
      sheet.appendRow(row);
    }
  } finally {
    lock.releaseLock();
  }
  notify_(found.guest, answer, isUpdate);
  return { ok: true };
}
