// Album photos: upload by guest link or table QR code, and the photo list for the album page.

var PHOTO_FOLDER_NAME_ = 'Весілля: фото гостей';
var MAX_PHOTO_BYTES_ = 1572864; // 1.5 MB, after the browser has compressed the photo
var PHOTO_FOLDER_KEY_ = 'photoFolderId';
var QR_UPLOADER_ = 'QR';

/** The album folder, or null when it was never created or is trashed. */
function photoFolder_() {
  var id = PropertiesService.getScriptProperties().getProperty(PHOTO_FOLDER_KEY_);
  if (!id) return null;
  try {
    var folder = DriveApp.getFolderById(id);
    return folder.isTrashed() ? null : folder;
  } catch (err) {
    return null;
  }
}

function ensurePhotoFolder_() {
  var folder = photoFolder_();
  if (folder) return folder;
  folder = DriveApp.createFolder(PHOTO_FOLDER_NAME_);
  PropertiesService.getScriptProperties().setProperty(PHOTO_FOLDER_KEY_, folder.getId());
  return folder;
}

/** Who may use the album: a guest token, or the exact non-empty album code from the settings. */
function albumAccess_(p, settings) {
  var g = str_(p.g);
  if (g) {
    var found = findGuest_(g);
    return found ? { uploader: g, name: found.guest.name, isGuest: true } : null;
  }
  var code = str_(p.album);
  if (code && settings.albumCode && code === settings.albumCode) return { uploader: QR_UPLOADER_, name: '', isGuest: false };
  return null;
}

/** The day the album opens for this guest, or '' when it is not set; for the trial guest it opened long ago. */
function albumOpensOn_(settings, name) {
  return name === TEST_GUEST_ ? '2000-01-01' : settings.albumOpen;
}

function albumClosed_(settings, access) {
  var opens = albumOpensOn_(settings, access.name);
  return !opens || Utilities.formatDate(now_(), TZ_, 'yyyy-MM-dd') < opens;
}

/** Why this visitor may not use the album now, or '' when they may. The QR code lies on the tables, so it needs no answer. */
function albumRefusal_(settings, access) {
  if (albumClosed_(settings, access)) return 'closed';
  if (!access.isGuest) return '';
  var saved = findAnswer_(access.uploader);
  return saved && saved.answer.attending === 'yes' ? '' : 'not_attending';
}

function photosSheet_() {
  var sheet = sheet_(SHEETS_.photos);
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SHEETS_.photos);
    sheet.appendRow(PHOTO_HEADERS_);
  }
  return sheet;
}

function positiveInt_(v) {
  var n = Math.round(Number(v));
  return isFinite(n) && n > 0 ? n : 0;
}

function handlePhoto_(body) {
  var settings = readSettings_();
  var access = albumAccess_(body, settings);
  if (!access) return { error: 'not_found' };
  var refusal = albumRefusal_(settings, access);
  if (refusal) return { error: refusal };

  var data = String(body.data || '').replace(/^data:[^,]*,/, '');
  if (data.length > Math.ceil((MAX_PHOTO_BYTES_ * 4) / 3) + 4) return { error: 'too_large' };
  var bytes = Utilities.base64Decode(data);
  if (bytes.length > MAX_PHOTO_BYTES_) return { error: 'too_large' };
  if (bytes.length < 3 || (bytes[0] & 0xff) !== 0xff || (bytes[1] & 0xff) !== 0xd8 || (bytes[2] & 0xff) !== 0xff) {
    return { error: 'bad_type' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = photosSheet_();
    var t = readTable_(sheet);
    var total = t.rows.length;
    var mine = 0;
    if (access.isGuest) {
      for (var i = 0; i < t.rows.length; i++) if (str_(cell_(t.rows[i], t.idx, 'token')) === access.uploader) mine++;
    }
    var totalLeft = settings.photoLimitTotal - total;
    var guestLeft = access.isGuest ? settings.photoLimitGuest - mine : totalLeft;
    if (totalLeft <= 0 || guestLeft <= 0) return { error: 'limit' };

    var now = now_();
    // File names are visible to anyone with the file's link, so they never carry the guest's token.
    var name = Utilities.formatDate(now, TZ_, 'yyyyMMdd-HHmmss') + '-' + (access.isGuest ? 'guest' : 'qr') + '-' +
      Utilities.getUuid().replace(/-/g, '').slice(0, 4) + '.jpg';
    var file = ensurePhotoFolder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    sheet.appendRow([now, access.uploader, access.name, safeCell_(clip_(body.filename)), file.getId(),
      positiveInt_(body.w), positiveInt_(body.h)]);
    SpreadsheetApp.flush(); // the next upload counts this row, so it must be there before the lock is released
    return { ok: true, left: Math.min(totalLeft, guestLeft) - 1 };
  } finally {
    lock.releaseLock();
  }
}

function handleAlbumList_(p) {
  var settings = readSettings_();
  var access = albumAccess_(p, settings);
  if (!access) return { error: 'not_found' };
  var refusal = albumRefusal_(settings, access);
  if (refusal) return { error: refusal };

  var folder = photoFolder_();
  var sheet = sheet_(SHEETS_.photos);
  if (!folder || !sheet) return { photos: [] };
  var live = {};
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) live[f.getId()] = true;
  }
  var t = readTable_(sheet);
  var photos = [];
  for (var i = 0; i < t.rows.length; i++) {
    var row = t.rows[i];
    var id = str_(cell_(row, t.idx, 'id файла'));
    if (!live[id]) continue;
    var time = cell_(row, t.idx, 'час');
    photos.push({
      id: id,
      w: positiveInt_(cell_(row, t.idx, 'w')),
      h: positiveInt_(cell_(row, t.idx, 'h')),
      time: isDate_(time) ? time.toISOString() : str_(time),
    });
  }
  photos.sort(function (a, b) { return a.time < b.time ? 1 : a.time > b.time ? -1 : 0; });
  return { photos: photos };
}
