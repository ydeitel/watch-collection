// Watch Collection – sheet access for https://ydeitel.github.io/watch-collection/
// Runs as the sheet owner's account; only answers requests signed in as Josh or Doug.
var SHEET_ID = '1Bwz0rn60zRBPw3Y2-xIzHdboQcTo1VuIir17XvKQUoA';
var CLIENT_ID = '634768306030-6vl4k7ka5tl8q1cjs9j0v65llmt3556s.apps.googleusercontent.com';
var ALLOWED = ['yehoshua.deitel@gmail.com', 'dogloose@gmail.com'];

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents);
    var email = checkToken_(req.idToken);
    if (!email) return json_({ error: 'auth', message: 'Please sign in again.' });
    if (ALLOWED.indexOf(email) < 0) return json_({ error: 'denied', message: email + ' does not have access.' });
    if (req.op === 'whoami') out = { email: email };
    else if (req.op === 'get') out = { values: Sheets.Spreadsheets.Values.get(SHEET_ID, req.range).values || [] };
    else if (req.op === 'batchUpdate') out = Sheets.Spreadsheets.batchUpdate({ requests: req.requests }, SHEET_ID);
    else out = { error: 'bad', message: 'Unknown request' };
  } catch (err) {
    out = { error: 'server', message: String(err && err.message || err) };
  }
  return json_(out);
}

function doGet() { return json_({ ok: true }); }

function checkToken_(t) {
  if (!t) return '';
  var cache = CacheService.getScriptCache(), key = 'tok' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  var hit = cache.get(key);
  if (hit) return hit;
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(t), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return '';
  var info = JSON.parse(r.getContentText());
  if (info.aud !== CLIENT_ID || String(info.email_verified) !== 'true') return '';
  var left = Number(info.exp) - Date.now() / 1000;
  if (!(left > 0)) return '';
  var email = String(info.email || '').toLowerCase();
  cache.put(key, email, Math.max(1, Math.min(600, Math.floor(left))));
  return email;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor to grant access (Run ▸ authorize).
function authorize() {
  Logger.log(Sheets.Spreadsheets.Values.get(SHEET_ID, 'Watches!A1:A2').values);
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=x', { muteHttpExceptions: true });
}
