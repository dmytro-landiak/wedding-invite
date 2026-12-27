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
  if (!TOKEN_RE_.test(String(token || ''))) return { error: 'not_found' };
  return cachedGuestReply_(String(token)) || { error: 'not_found' };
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

/** The day answers become final: nobody who stayed away can turn a «no» into a «yes» to see the album. '' for the trial guest. */
function answersCloseOn_(name) {
  return name === TEST_GUEST_ ? '' : WEDDING_DAY_;
}

function handleAnswer_(body) {
  var found = findGuest_(body.g);
  if (!found) return { error: 'not_found' };
  var closes = answersCloseOn_(found.guest.name);
  if (closes && Utilities.formatDate(now_(), TZ_, 'yyyy-MM-dd') >= closes) return { error: 'answers_closed' };
  var answer = sanitizeAnswer_(body.answer, found.guest);
  if (!answer) return { error: 'bad_request' };

  var isUpdate = false;
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = answersSheet_();
    var saved = findAnswer_(body.g);
    var row = answerToRow_(body.g, answer, found.guest, now_());
    isUpdate = !!saved;
    writeAnswer_(sheet, saved ? saved.row : 0, row);
    // Writes are buffered: without this another request could read the old row and cache it under the new version.
    SpreadsheetApp.flush();
    bumpCache_();
  } finally {
    lock.releaseLock();
  }
  notify_(found.guest, answer, isUpdate);
  return { ok: true };
}
