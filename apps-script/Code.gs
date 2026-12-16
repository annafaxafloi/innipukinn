/**
 * Innipúkinn website forms -> "Innipúkinn 2027 - Masterskjal"
 *
 * Paste this into Extensions > Apps Script in the master sheet.
 * Setup steps are in SETUP.md next to this file.
 *
 *  /apply (artist)      -> Applications tab
 *  /apply (volunteer)   -> Volunteers tab
 *  /listamenn           -> Artists tab, files into a Drive folder per artist
 *
 * Script properties (Project Settings > Script properties):
 *  UPLOAD_FOLDER_ID   Drive folder for artist uploads (required for /listamenn)
 *  NOTIFY_EMAIL       who gets an email per submission (default puki@innipukinnfestival.is)
 *  TURNSTILE_SECRET   Cloudflare Turnstile secret key (optional)
 *  SITE_ORIGIN        https://innipukinnfestival.is
 */

const SITE = 'https://innipukinnfestival.is';
const LIMITS = {
  maxFileBytes: 2 * 1024 * 1024 * 1024,   // 2 GB per file
  maxFilesPerArtist: 40,
  maxBytesPerDay: 30 * 1024 * 1024 * 1024, // 30 GB across all artists per day
  maxSubmissionsPerDay: 300,
  maxCvBytes: 10 * 1024 * 1024,
};
const ALLOWED_TYPES = /^(image\/|application\/pdf$)/;

function props_() { return PropertiesService.getScriptProperties(); }
function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

/* ---------------- menu in the sheet ---------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Innipúkinn')
    .addItem('Create form links for confirmed artists', 'createFormLinks')
    .addToUi();
}

/** Gives every Confirmed row in Booking a personal /listamenn link, if it has none yet. */
function createFormLinks() {
  const sh = sheet_('Booking');
  const rows = sh.getDataRange().getValues();
  const head = rows[0];
  const cStatus = head.indexOf('Status'), cLink = head.indexOf('Form link'), cArtist = head.indexOf('Artist');
  let made = 0;
  for (let r = 1; r < rows.length; r++) {
    if (rows[r][cStatus] === 'Confirmed' && rows[r][cArtist] && !rows[r][cLink]) {
      const token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      sh.getRange(r + 1, cLink + 1).setValue(`${SITE}/listamenn/?k=${token}`);
      made++;
    }
  }
  SpreadsheetApp.getUi().alert(made ? `Created ${made} form link(s) in the Form link column.` : 'All confirmed artists already have a link.');
}

/** Finds the booked artist for a /listamenn link token. */
function artistForToken_(k) {
  if (!k || !/^[a-f0-9]{20}$/.test(k)) return null;
  const rows = sheet_('Booking').getDataRange().getValues();
  const head = rows[0];
  const cStatus = head.indexOf('Status'), cLink = head.indexOf('Form link'), cArtist = head.indexOf('Artist');
  for (let r = 1; r < rows.length; r++) {
    if (String(rows[r][cLink]).indexOf('k=' + k) !== -1 && rows[r][cStatus] !== 'Declined') return String(rows[r][cArtist]);
  }
  return null;
}

/* ---------------- web app ---------------- */

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'artist') {
    const a = artistForToken_(p.k);
    return out_(a ? { ok: true, artist: a } : { ok: false, error: 'invalid-link' });
  }
  return out_({ ok: true, service: 'innipukinn-forms' });
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad-json' }); }
  try {
    switch (d.action) {
      case 'apply': return out_(handleApply_(d));
      case 'volunteer': return out_(handleVolunteer_(d));
      case 'artist': return out_(handleArtist_(d));
      case 'startUpload': return out_(startUpload_(d));
      case 'uploadChunk': return out_(uploadChunk_(d));
      default: return out_({ ok: false, error: 'unknown-action' });
    }
  } catch (err) {
    console.error(err);
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

/* ---------------- checks ---------------- */

// Stops values like "=IMPORTXML(...)" from becoming formulas in the sheet.
function clean_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 2000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function guard_(d) {
  if (d.website) throw new Error('rejected');                         // honeypot field
  const secret = props_().getProperty('TURNSTILE_SECRET');
  if (secret) {
    const r = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post', payload: { secret: secret, response: d.turnstile || '' }, muteHttpExceptions: true,
    });
    if (!JSON.parse(r.getContentText()).success) throw new Error('bot-check');
  }
  const key = 'subs_' + Utilities.formatDate(new Date(), 'GMT', 'yyyyMMdd');
  const n = Number(props_().getProperty(key) || 0);
  if (n >= LIMITS.maxSubmissionsPerDay) throw new Error('daily-limit');
  props_().setProperty(key, String(n + 1));
  const email = String(d.email || '').trim();
  if (email) {
    const cache = CacheService.getScriptCache();
    const ck = 'em_' + Utilities.base64EncodeWebSafe(email.toLowerCase()).slice(0, 200);
    if (cache.get(ck)) throw new Error('slow-down');
    cache.put(ck, '1', 30);
  }
}

function notify_(subject, lines) {
  const to = props_().getProperty('NOTIFY_EMAIL') || 'puki@innipukinnfestival.is';
  const url = SpreadsheetApp.getActive().getUrl();
  MailApp.sendEmail({ to: to, subject: subject, body: lines.join('\n') + '\n\n' + url, name: 'Innipúkinn website' });
}

/* ---------------- handlers ---------------- */

function handleApply_(d) {
  guard_(d);
  if (!d.name || !d.email || !d.artist) throw new Error('missing-fields');
  sheet_('Applications').appendRow([
    new Date(), 'New', clean_(d.artist, 200), clean_(d.name, 200), clean_(d.email, 254), clean_(d.phone, 60),
    clean_(d.spotify, 500), clean_(d.social, 300), clean_(d.plans, 5000), '', '',
  ]);
  notify_(`New artist application: ${d.artist}`, [`${d.artist} (${d.name}, ${d.email})`, d.spotify || '', '', d.plans || '']);
  return { ok: true };
}

function handleVolunteer_(d) {
  guard_(d);
  if (!d.name || !d.email) throw new Error('missing-fields');
  let cvLink = '';
  if (d.cv && d.cv.data) {
    const bytes = Utilities.base64Decode(d.cv.data);
    if (bytes.length > LIMITS.maxCvBytes) throw new Error('cv-too-big');
    const folder = subFolder_('Volunteer CVs');
    const f = folder.createFile(Utilities.newBlob(bytes, d.cv.type || 'application/octet-stream', `${clean_(d.name, 80)} - ${clean_(d.cv.name, 120)}`));
    cvLink = f.getUrl();
  }
  const on = (x) => (x ? true : false);
  sheet_('Volunteers').appendRow([
    new Date(), 'New', clean_(d.name, 200), clean_(d.email, 254), clean_(d.phone, 60),
    on(d.role_production), on(d.role_tech), on(d.role_creative), on(d.role_other),
    on(d.day_fri), on(d.day_sat), on(d.day_sun),
    clean_(d.availability, 500), clean_(d.experience, 3000), cvLink, '', false, '',
  ]);
  notify_(`New volunteer: ${d.name}`, [`${d.name} (${d.email}, ${d.phone || ''})`, d.experience || '']);
  return { ok: true };
}

function handleArtist_(d) {
  const artist = artistForToken_(d.k);
  if (!artist) throw new Error('invalid-link');
  guard_(d);
  const folder = artistFolder_(artist);
  sheet_('Artists').appendRow([
    new Date(), clean_(d.contact, 200), clean_(d.artist || artist, 200), clean_(d.email, 254), clean_(d.phone, 60),
    clean_(d.spotify, 500), clean_(d.instagram, 300), clean_(d.tiktok, 300), clean_(d.members, 60), clean_(d.bio, 2000),
    Number(d.riderCount) > 0 ? folder.getUrl() : '', Number(d.photoCount) > 0 ? folder.getUrl() : '', clean_(d.photoLink, 500), '', '',
  ]);
  notify_(`Artist info received: ${artist}`, [`${artist}: ${d.contact} (${d.email}, ${d.phone})`, `Files: ${folder.getUrl()}`]);
  return { ok: true };
}

/* ---------------- Drive folders and uploads ---------------- */

function rootFolder_() {
  const id = props_().getProperty('UPLOAD_FOLDER_ID');
  if (!id) throw new Error('uploads-not-configured');
  return DriveApp.getFolderById(id);
}
function subFolder_(name) {
  const root = rootFolder_();
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}
function artistFolder_(artist) { return subFolder_(artist.replace(/[\\/:*?"<>|]/g, '').slice(0, 100) || 'Unnamed'); }

/** Opens a resumable Drive upload for one file. The browser then sends the file in chunks. */
function startUpload_(d) {
  const artist = artistForToken_(d.k);
  if (!artist) throw new Error('invalid-link');
  const size = Number(d.size), type = String(d.type || '');
  if (!(size >= 0) || size > LIMITS.maxFileBytes) throw new Error('file-too-big');
  if (!ALLOWED_TYPES.test(type)) throw new Error('file-type');

  const p = props_();
  const cKey = 'files_' + d.k, count = Number(p.getProperty(cKey) || 0);
  if (count >= LIMITS.maxFilesPerArtist) throw new Error('too-many-files');
  const dayKey = 'bytes_' + Utilities.formatDate(new Date(), 'GMT', 'yyyyMMdd');
  const today = Number(p.getProperty(dayKey) || 0);
  if (today + size > LIMITS.maxBytesPerDay) throw new Error('daily-limit');

  const folder = artistFolder_(artist);
  // Rename to "Artist 01.jpg" for photos and "Artist - Rider.pdf" for riders
  const isRider = d.kind === 'rider';
  const nKey = (isRider ? 'nr_' : 'np_') + d.k, n = Number(p.getProperty(nKey) || 0) + 1;
  const extMatch = String(d.name || '').match(/\.([A-Za-z0-9]{1,5})$/);
  const ext = extMatch ? '.' + extMatch[1].toLowerCase() : (type === 'application/pdf' ? '.pdf' : '');
  const base = artist.replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 100) || 'Artist';
  const fileName = isRider ? base + ' - Rider' + (n > 1 ? ' ' + n : '') + ext
                           : base + ' ' + String(n).padStart(2, '0') + ext;
  const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post',
    contentType: 'application/json; charset=UTF-8',
    payload: JSON.stringify({ name: fileName, parents: [folder.getId()], mimeType: type }),
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      'X-Upload-Content-Type': type,
      'X-Upload-Content-Length': String(size),
      Origin: p.getProperty('SITE_ORIGIN') || SITE,
    },
    muteHttpExceptions: true,
  });
  const loc = res.getHeaders()['Location'] || res.getHeaders()['location'];
  if (!loc) throw new Error('upload-start-failed ' + res.getResponseCode());
  p.setProperty(cKey, String(count + 1));
  p.setProperty(nKey, String(n));
  p.setProperty(dayKey, String(today + size));
  return { ok: true, session: loc, folderUrl: folder.getUrl() };
}

/** Fallback: forwards one chunk to Drive when the browser can't send it directly. */
function uploadChunk_(d) {
  if (!artistForToken_(d.k)) throw new Error('invalid-link');
  if (!/^https:\/\/www\.googleapis\.com\/upload\/drive\//.test(String(d.session))) throw new Error('bad-session');
  const bytes = Utilities.base64Decode(d.data);
  const start = Number(d.start), total = Number(d.total);
  const end = start + bytes.length - 1;
  const res = UrlFetchApp.fetch(d.session, {
    method: 'put', payload: bytes, contentType: 'application/octet-stream',
    headers: { 'Content-Range': `bytes ${start}-${end}/${total}` }, muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code === 308) return { ok: true, done: false };
  if (code === 200 || code === 201) return { ok: true, done: true, id: JSON.parse(res.getContentText()).id };
  throw new Error('chunk-failed ' + code);
}
