// Guest replies are cached: reading the sheets takes about half of the API's 2–4 s. Every reply is stored under the
// current cache version, and any change to the sheets (an edit by hand, a saved answer, a menu action) moves to a new
// version, so a stale reply is never served. Edits made by other scripts or the Sheets API wait for CACHE_TTL_.

var CACHE_TTL_ = 21600; // 6 h, the longest CacheService keeps an entry
var CACHE_BATCH_ = 100;

function cacheVersion_() {
  return PropertiesService.getScriptProperties().getProperty('cacheVersion') || '0';
}

function bumpCache_() {
  PropertiesService.getScriptProperties().setProperty('cacheVersion', Utilities.getUuid());
}

/** Simple trigger: runs whenever the couple edits the spreadsheet by hand. */
function onEdit() {
  bumpCache_();
}

function guestKey_(version, token) {
  return 'g:' + version + ':' + token;
}

/** Every guest's reply, by token, read from the sheets at once. */
function readGuestReplies_() {
  var guests = sheet_(SHEETS_.guests);
  if (!guests) return {};
  var s = readSettings_();
  var contact = { name: s.contactName, phone: s.contactPhone, jarUrl: s.jarUrl, armyUrl: s.armyUrl, albumOpen: s.albumOpen };
  var answers = {};
  var answerSheet = sheet_(SHEETS_.answers);
  if (answerSheet) {
    var a = readTable_(answerSheet);
    for (var i = 0; i < a.rows.length; i++) {
      var at = str_(cell_(a.rows[i], a.idx, 'token'));
      if (at && !(at in answers)) answers[at] = rowToAnswer_(a.rows[i], a.idx);
    }
  }
  var replies = {};
  var g = readTable_(guests);
  for (var j = 0; j < g.rows.length; j++) {
    var t = str_(cell_(g.rows[j], g.idx, 'token'));
    if (!TOKEN_RE_.test(t) || t in replies) continue;
    replies[t] = { guest: parseGuestRow_(g.rows[j], g.idx), answer: answers[t] || null, contact: contact };
  }
  return replies;
}

/** The reply for one token: from the cache, or read from the sheets, which then fills the cache for everybody. */
function cachedGuestReply_(token) {
  var cache = CacheService.getScriptCache();
  var version = cacheVersion_();
  var hit = cache.get(guestKey_(version, token));
  if (hit) return JSON.parse(hit);
  var replies = readGuestReplies_();
  var tokens = Object.keys(replies);
  for (var i = 0; i < tokens.length; i += CACHE_BATCH_) {
    var batch = {};
    tokens.slice(i, i + CACHE_BATCH_).forEach(function (t) { batch[guestKey_(version, t)] = JSON.stringify(replies[t]); });
    cache.putAll(batch, CACHE_TTL_);
  }
  return replies[token] || null;
}
