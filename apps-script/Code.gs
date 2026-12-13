// Terminkalender Studio Alice – Speicher in Google (Apps Script)
// Ohne Parameter: Kalender-Seite (für Google-Site). Mit ?api=getAll: Daten für die App.
function doGet(e) {
  if (e && e.parameter && e.parameter.api === 'getAll') return json_({ days: getAll() });
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Terminkalender Studio Alice')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Speichern aus der App
function doPost(e) {
  try {
    var o = JSON.parse(e.postData.contents);
    if (o.fn === 'saveDays') return json_({ days: saveDays(o.a || {}) });
    return json_({ error: 'unbekannte Aktion' });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function props_() { return PropertiesService.getScriptProperties(); }
function valid_(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }

function getAll() {
  var all = props_().getProperties(), days = {};
  for (var k in all) if (k.indexOf('m-') === 0) {
    var m = JSON.parse(all[k]);
    for (var d in m) days[d] = m[d];
  }
  return days;
}

function saveDays(map) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var p = props_(), by = {};
    for (var k in map) if (valid_(k)) {
      var m = 'm-' + k.slice(0, 7);
      (by[m] = by[m] || []).push(k);
    }
    for (var mk in by) {
      var cur = JSON.parse(p.getProperty(mk) || '{}');
      by[mk].forEach(function (k) { if (map[k]) cur[k] = map[k]; else delete cur[k]; });
      if (Object.keys(cur).length) p.setProperty(mk, JSON.stringify(cur));
      else p.deleteProperty(mk);
    }
  } finally { lock.releaseLock(); }
  return getAll();
}

// Exportiertes Bild in Google Drive ablegen und Download-Link zurückgeben
function saveImage(o) {
  var name = String(o.name || 'Kalender.png').replace(/[^\wäöüÄÖÜß .\-]/g, '');
  var it = DriveApp.getFoldersByName('Kalender Studio Alice – Bilder');
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder('Kalender Studio Alice – Bilder');
  // ältere Exporte (über 30 Tage) aufräumen
  var old = folder.getFiles(), limit = Date.now() - 30 * 864e5;
  while (old.hasNext()) { var f = old.next(); if (f.getDateCreated().getTime() < limit) f.setTrashed(true); }
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(o.b64), 'image/png', name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { view: file.getUrl(), dl: 'https://drive.google.com/uc?export=download&id=' + file.getId() };
}

// Einmal im Editor ausführen, damit Google den Zugriff auf Drive freigibt
function berechtigen() {
  DriveApp.getRootFolder();
}
