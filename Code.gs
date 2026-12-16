/**
 * BOE Christmas Party 2026 - check-in backend (Google Apps Script, bound to the attendance sheet)
 *
 * Deploy: Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone
 * First run: choose setup in the toolbar and press Run. It builds every tab and loads the BOE names.
 *
 * Rules
 *  - One phone, one person. The first name checked in on a phone is locked to that phone.
 *  - One person, one check-in. The same name can't be checked in twice, even if typed differently.
 *  - Blocked tries are written to "Flags": who owns the phone, and whose name they tried.
 *  - To undo a check-in, delete that person's row in "Attendance". The name and the phone are free again.
 *
 * Nothing private is kept in this file. The party code, links and masterlist ID live in the "Settings" tab.
 */
const TZ = 'Asia/Manila';
const TAB = { SUMMARY: 'Summary', LOG: 'Attendance', FLAGS: 'Flags', LIST: 'Guest List', SET: 'Settings' };
const LOG_HEAD = ['Guest No.', 'Timestamp', 'Time', 'Full Name', 'Office / Agency', 'Group', 'Entry', 'Phone', 'Device ID'];
const FLAG_HEAD = ['Timestamp', 'Time', 'What happened', 'Logged by (phone owner)', 'Logged for (name tried)', 'Tries', 'Result', 'Phone', 'Device ID', 'Details'];
const LIST_HEAD = ['Full Name', 'Office / Agency', 'Group'];
const UNKNOWN = 'Unknown phone (not checked in yet)';
const PINE = '#0C3A2D', RUBY = '#B5152B', GOLD = '#F3B93F', CREAM = '#FFF9EC';
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

/* ------------------------------ Sheet menu ------------------------------ */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Christmas Party')
    .addItem('Check in someone without a phone', 'deskCheckIn')
    .addSeparator()
    .addItem('Open check-in now', 'openNow')
    .addItem('Close check-in', 'closeNow')
    .addItem('Automatic (event day only)', 'autoOpen')
    .addSeparator()
    .addItem('New party code', 'newPartyCode')
    .addItem('Refresh BOE names from masterlist', 'refreshBoeNames')
    .addToUi();
}
function openNow() { setSetting_('Check-in status', 'OPEN'); }
function closeNow() { setSetting_('Check-in status', 'CLOSED'); }
function autoOpen() { setSetting_('Check-in status', 'AUTO'); }
function newPartyCode() { setSetting_('Party code', random_(4)); }

/** For drivers, staff and guests with no phone. Same duplicate rules apply. */
function deskCheckIn() {
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt('Check in someone without a phone', 'Full name:', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK || !clean_(a.getResponseText())) return;
  const name = clean_(a.getResponseText());
  const hit = guestList_().filter(g => samePerson_(g.name, name));
  let office = '', group = 'Guest', full = name, entry = 'Help desk';
  if (hit.length === 1) { full = hit[0].name; office = hit[0].office; group = hit[0].group; }
  else {
    const b = ui.prompt('Not on the Guest List', 'Office or agency of ' + name + ':', ui.ButtonSet.OK_CANCEL);
    if (b.getSelectedButton() !== ui.Button.OK) return;
    office = clean_(b.getResponseText());
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const row = logRows_().find(r => samePerson_(r.name, full));
    if (row) { ui.alert(row.name + ' is already checked in (Guest No. ' + row.no + ', ' + row.time + ').'); return; }
    const me = addRow_({ name: full, office: office, group: group, entry: entry, phone: 'No phone', device: 'DESK-' + Date.now() });
    ui.alert(full + ' is checked in. Guest No. ' + me.no + '.');
  } finally { lock.releaseLock(); }
}

/* ------------------------------ First-time setup ------------------------------ */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);

  let log = ss.getSheetByName(TAB.LOG);
  if (!log) { log = ss.getSheets()[0]; log.setName(TAB.LOG); }
  head_(log, LOG_HEAD, PINE, [85, 150, 90, 290, 290, 80, 100, 190, 130]);
  log.getRange('B2:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');

  const flags = tab_(ss, TAB.FLAGS);
  head_(flags, FLAG_HEAD, RUBY, [150, 90, 260, 270, 270, 60, 90, 190, 130, 520]);
  flags.getRange('A2:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  flags.setTabColor(RUBY);

  const list = tab_(ss, TAB.LIST);
  head_(list, LIST_HEAD, PINE, [300, 340, 90]);
  list.getRange('D1').setFormula('={"Status";ARRAYFORMULA(IF(A2:A="","",IF(COUNTIF(Attendance!D2:D,A2:A)>0,"Present","")))}')
    .setBackground(PINE).setFontColor('#FFFFFF').setFontWeight('bold');
  list.setColumnWidth(4, 90);
  list.getRange('F1').setValue('Add non-BOE guests below the last name: Full Name and Office / Agency. Leave Group blank or type Guest.')
    .setFontColor('#5C6B63').setFontStyle('italic');

  settingsTab_(ss);
  summaryTab_(ss);
  refreshBoeNames();

  [TAB.SUMMARY, TAB.LOG, TAB.FLAGS, TAB.LIST, TAB.SET].forEach((n, i) => {
    ss.setActiveSheet(ss.getSheetByName(n)); ss.moveActiveSheet(i + 1);
  });
  ss.setActiveSheet(ss.getSheetByName(TAB.SUMMARY));
}

function tab_(ss, name) { return ss.getSheetByName(name) || ss.insertSheet(name); }

function head_(sh, heads, color, widths) {
  sh.getRange(1, 1, 1, heads.length).setValues([heads])
    .setBackground(color).setFontColor('#FFFFFF').setFontWeight('bold').setVerticalAlignment('middle');
  sh.setRowHeight(1, 32);
  sh.setFrozenRows(1);
  widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function settingsTab_(ss) {
  const sh = tab_(ss, TAB.SET);
  head_(sh, ['Setting', 'Value', 'What it does'], PINE, [190, 460, 560]);
  const rows = [
    ['Event title', 'Christmas Party 2026', 'Shown on the check-in page.'],
    ['Event date', '2026-12-17', 'Year-month-day. Used by AUTO.'],
    ['Check-in status', 'AUTO', 'AUTO opens only on the event date. OPEN or CLOSED overrides it.'],
    ['Party code', random_(4), 'Guests need this code. It is already inside the QR. Change it if the link leaks.'],
    ['Page address', '', 'Address of the check-in page. Update this after the custom domain is connected.'],
    ['Check-in link', '', 'Share or print this one. The party code is included.'],
    ['Welcome screen key', random_(12), 'Keep private. It unlocks the welcome screen.'],
    ['Welcome screen link', '', 'Open this on the projector or the registration laptop.'],
    ['BOE masterlist ID', '', 'The Google Sheet that holds the BOE employee Directory.']
  ];
  const have = settings_(true);
  rows.forEach((r, i) => { if (have[r[0]]) r[1] = have[r[0]]; });
  sh.getRange(2, 1, rows.length, 3).setNumberFormat('@').setValues(rows);
  const at = n => 2 + rows.findIndex(r => r[0] === n);
  const link = (row, q, v) => sh.getRange(row, 2).setNumberFormat('General')
    .setFormula('=IF(B' + at('Page address') + '="","",B' + at('Page address') + '&"?' + q + '="&B' + at(v) + ')');
  link(at('Check-in link'), 'k', 'Party code');
  link(at('Welcome screen link'), 'screen', 'Welcome screen key');
  sh.getRange(at('Check-in status'), 2).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['AUTO', 'OPEN', 'CLOSED'], false).setAllowInvalid(false).build());
  sh.getRange(2, 1, rows.length, 1).setFontWeight('bold');
  sh.getRange(2, 3, rows.length, 1).setFontColor('#5C6B63');
  sh.getRange(at('Party code'), 2).setFontWeight('bold').setFontColor(RUBY).setFontSize(13);
  CacheService.getScriptCache().remove('settings');
}

function summaryTab_(ss) {
  const sh = tab_(ss, TAB.SUMMARY);
  sh.clear();
  sh.setHiddenGridlines(true);
  sh.setTabColor(GOLD);
  [230, 330, 130].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange('A1').setValue('BOE Christmas Party 2026').setFontSize(20).setFontWeight('bold').setFontColor(RUBY);
  sh.getRange('A2').setValue('Live attendance').setFontColor('#5C6B63');
  sh.getRange('A4:B7').setValues([['Total present', ''], ['BOE', ''], ['Guests', ''], ['Tries flagged', '']]);
  sh.getRange('B4').setFormula('=COUNTA(Attendance!D2:D)');
  sh.getRange('B5').setFormula('=COUNTIF(Attendance!F2:F,"BOE")');
  sh.getRange('B6').setFormula('=B4-B5');
  sh.getRange('B7').setFormula('=SUM(Flags!F2:F)');
  sh.getRange('A4:A7').setFontWeight('bold');
  sh.getRange('A4:B7').setBackground(CREAM);
  sh.getRange('B4:B7').setFontSize(16).setFontWeight('bold').setFontColor(PINE).setHorizontalAlignment('left');
  sh.getRange('B7').setFontColor(RUBY);
  sh.getRange('A9:C9').setValues([['Group', 'Office / Agency', 'Present']])
    .setBackground(PINE).setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange('A10').setFormula('=IFERROR(QUERY(Attendance!D2:F,"select F, E, count(D) where D is not null group by F, E order by count(D) desc label F \'\', E \'\', count(D) \'\'",0),"No one yet")');
}

/** Copies active BOE names and offices from the masterlist. Guests you added by hand are kept. */
function refreshBoeNames() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const id = settings_(true)['BOE masterlist ID'];
  if (!id) return;
  const rows = SpreadsheetApp.openById(id).getSheetByName('Directory').getDataRange().getDisplayValues();
  const h = rows.shift();
  const cN = h.indexOf('Full Name'), cS = h.indexOf('Current Status'), cC = h.indexOf('Assigned Office Code'), cO = h.indexOf('Assigned Office');
  const seen = {}, boe = [];
  rows.forEach(r => {
    const name = clean_(r[cN]);
    if (!name || !r[cS] || seen[norm_(name)]) return; // no current status = no longer active
    seen[norm_(name)] = 1;
    boe.push([name, officeLabel_(r[cC], r[cO]), 'BOE']);
  });
  boe.sort((a, b) => a[0].localeCompare(b[0]));
  const sh = ss.getSheetByName(TAB.LIST);
  const old = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues() : [];
  const guests = old.filter(r => r[0] && r[2] !== 'BOE' && !seen[norm_(r[0])]);
  if (old.length) sh.getRange(2, 1, old.length, 3).clearContent();
  const all = boe.concat(guests);
  if (all.length) sh.getRange(2, 1, all.length, 3).setValues(all);
  CacheService.getScriptCache().remove('list');
}

function officeLabel_(code, office) {
  const d = String(code || '').split('-')[0];
  return { OD: 'Office of the Director', EPD: 'Equipment Planning Division',
    EOMD: 'Equipment Operation and Maintenance Division', FED: 'Floating Equipment Division' }[d] || clean_(office) || 'Bureau of Equipment';
}

/* ------------------------------ Web app ------------------------------ */

function doGet() { return json_({ ok: true, service: 'BOE Christmas Party check-in' }); }

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action === 'boot') return json_(boot_(d));
    if (d.action === 'checkin') return json_(checkIn_(d));
    if (d.action === 'screen') return json_(screen_(d));
    return json_({ ok: false, message: 'Unknown request.' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, busy: true, message: 'The sheet is busy. Please try again.' });
  }
}

/** Is check-in open, and is the party code right? */
function gate_(s, code) {
  const status = String(s['Check-in status'] || 'AUTO').toUpperCase();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (status === 'CLOSED') return 'closed';
  if (status !== 'OPEN' && today !== s['Event date']) return today < s['Event date'] ? 'early' : 'closed';
  if (String(code || '').trim().toUpperCase() !== String(s['Party code']).toUpperCase()) return 'code';
  return 'open';
}

function boot_(d) {
  const s = settings_();
  const state = gate_(s, d.code);
  const device = device_(d.device);
  const mine = device && logRows_().find(r => r.device === device);
  const out = { ok: true, state: state, title: s['Event title'], date: s['Event date'], me: mine ? pass_(mine) : null };
  if (state === 'open') out.names = guestList_().map(g => [g.name, g.office]);
  return out;
}

function checkIn_(d) {
  const s = settings_();
  const state = gate_(s, d.code);
  if (state !== 'open') return { ok: false, state: state };

  const device = device_(d.device);
  const phone = clean_(d.phone).slice(0, 60);
  let name = clean_(d.name), office = clean_(d.office), group = 'Guest', entry = 'Typed in';
  if (!device) return { ok: false, message: 'Please refresh the page and try again.' };
  if (name.replace(/[^A-Za-zÀ-ɏ]/g, '').length < 4 || !/\s/.test(name)) return { ok: false, message: 'Please enter your first and last name.' };

  const list = guestList_();
  const exact = list.find(g => norm_(g.name) === norm_(name));
  let near = [];
  if (exact) { name = exact.name; office = exact.office; group = exact.group; entry = 'From list'; }
  else {
    if (!office) return { ok: false, message: 'Please enter your office or agency.' };
    near = list.filter(g => samePerson_(g.name, name) || similar_(g.name, name)).slice(0, 3);
    if (near.length && !d.notListed) return { ok: false, similar: near.map(g => [g.name, g.office]) };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) return { ok: false, busy: true, message: 'Many guests are checking in. Trying again.' };
  try {
    const rows = logRows_();
    const mine = rows.find(r => r.device === device);
    const taken = rows.find(r => r.device !== device && samePerson_(r.name, name));

    if (mine) {
      if (samePerson_(mine.name, name)) return { ok: true, again: true, me: pass_(mine) };
      flag_('Tried to check in another person', mine.name, name, 'Blocked', phone, device,
        'This phone is checked in as ' + mine.name + ' (Guest No. ' + mine.no + ') and tried to check in ' + name + '.');
      return { ok: false, blocked: 'phone', owner: mine.name, tried: name };
    }
    if (taken) {
      flag_('Name already checked in on another phone', UNKNOWN, name, 'Blocked', phone, device,
        taken.name + ' checked in at ' + taken.time + ' on another phone (' + (taken.phone || 'unknown') + '). A different phone then tried the same name.');
      return { ok: false, blocked: 'name', tried: taken.name, time: taken.time };
    }
    const me = addRow_({ name: name, office: office, group: group, entry: entry, phone: phone, device: device });
    const alike = near.map(g => g.name).concat(rows.filter(r => similar_(r.name, name)).map(r => r.name));
    if (entry === 'Typed in' && alike.length) {
      flag_('Typed name looks like someone else', name, alike[0], 'Review', phone, device,
        name + ' said they are not on the list, but the name is close to ' + alike.filter((n, i) => alike.indexOf(n) === i).join('; '));
    }
    ownFlags_(device, name);
    SpreadsheetApp.flush();
    return { ok: true, me: pass_(me) };
  } finally { lock.releaseLock(); }
}

/** Big welcome screen: QR, live count and latest arrivals. */
function screen_(d) {
  const s = settings_();
  if (!d.key || d.key !== s['Welcome screen key']) return { ok: false, message: 'This welcome screen link is not valid.' };
  const rows = logRows_();
  return { ok: true, title: s['Event title'], date: s['Event date'], code: s['Party code'], state: gate_(s, s['Party code']),
    count: rows.length, latest: rows.slice(-6).reverse().map(r => [r.name, r.office, r.no]) };
}

/* ------------------------------ Sheet helpers ------------------------------ */

function book_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function settings_(fresh) {
  const cache = CacheService.getScriptCache();
  const hit = !fresh && cache.get('settings');
  if (hit) return JSON.parse(hit);
  const sh = book_().getSheetByName(TAB.SET), out = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(r => { if (r[0]) out[r[0]] = r[1]; });
  if (!fresh) cache.put('settings', JSON.stringify(out), 15);
  return out;
}
function setSetting_(key, value) {
  const sh = book_().getSheetByName(TAB.SET);
  const i = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().findIndex(r => r[0] === key);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(value);
  CacheService.getScriptCache().remove('settings');
}

function guestList_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('list');
  if (hit) return JSON.parse(hit);
  const sh = book_().getSheetByName(TAB.LIST);
  const out = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues()
    .filter(r => r[0].trim()).map(r => ({ name: clean_(r[0]), office: clean_(r[1]), group: r[2] === 'BOE' ? 'BOE' : 'Guest' }));
  const txt = JSON.stringify(out);
  if (txt.length < 90000) cache.put('list', txt, 30); // new names you add show up within 30 seconds
  return out;
}

function logRows_() {
  const sh = book_().getSheetByName(TAB.LOG), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, LOG_HEAD.length).getDisplayValues().filter(r => r[3])
    .map(r => ({ no: Number(r[0]) || 0, time: r[2], name: r[3], office: r[4], group: r[5], phone: r[7], device: r[8] }));
}

function addRow_(p) {
  const sh = book_().getSheetByName(TAB.LOG), now = new Date();
  const no = logRows_().reduce((m, r) => Math.max(m, r.no), 0) + 1;
  const time = Utilities.formatDate(now, TZ, 'h:mm a');
  sh.appendRow([no, now, "'" + time, p.name, p.office, p.group, p.entry, p.phone, p.device]);
  SpreadsheetApp.flush();
  return { no: no, time: time, name: p.name, office: p.office };
}

/** One line per phone + name pair. Repeats add to "Tries" instead of filling the sheet. */
function flag_(what, by, forWhom, result, phone, device, details) {
  const sh = book_().getSheetByName(TAB.FLAGS), now = new Date(), n = sh.getLastRow();
  const time = Utilities.formatDate(now, TZ, 'h:mm a');
  if (n > 1) {
    const rows = sh.getRange(2, 1, n - 1, FLAG_HEAD.length).getDisplayValues();
    const i = rows.findIndex(r => r[2] === what && r[4] === forWhom && r[8] === device);
    if (i >= 0) { sh.getRange(i + 2, 6).setValue((Number(rows[i][5]) || 1) + 1); SpreadsheetApp.flush(); return; }
  }
  sh.appendRow([now, "'" + time, what, by, forWhom, 1, result, phone, device, details]);
  sh.getRange(sh.getLastRow(), 1, 1, FLAG_HEAD.length).setBackground(result === 'Review' ? '#FFF4D6' : '#FDECEC');
  SpreadsheetApp.flush();
}

/** When an unknown phone finally checks in, put its owner on the tries it made earlier. */
function ownFlags_(device, name) {
  const sh = book_().getSheetByName(TAB.FLAGS), n = sh.getLastRow();
  if (n < 2) return;
  sh.getRange(2, 1, n - 1, FLAG_HEAD.length).getDisplayValues().forEach((r, i) => {
    if (r[8] === device && r[3] === UNKNOWN) sh.getRange(i + 2, 4).setValue(name);
  });
}

function pass_(r) { return { no: r.no, time: r.time, name: r.name, office: r.office }; }

/* ------------------------------ Name matching ------------------------------ */

function clean_(v) {
  return String(v == null ? '' : v).replace(/[<>\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[=+\-@']+/, '').trim().slice(0, 120);
}
function device_(v) { return String(v || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64); }

/** Lower case, no accents or punctuation, common short forms spelled out. */
function norm_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bde la\b/g, 'dela').replace(/\bde los\b/g, 'delos').replace(/\bsta\b/g, 'santa').replace(/\bsto\b/g, 'santo').replace(/\bma\b/g, 'maria');
}
/** Splits a name so "NICER, VINCENT JAN A." and "Vincent Jan Nicer" compare as the same person. */
function parts_(s) {
  const t = norm_(s).split(' ').filter(Boolean), suf = /^(jr|sr|ii|iii|iv)$/;
  return { core: t.filter(w => w.length > 1 && !suf.test(w)).sort(), init: t.filter(w => w.length === 1).sort().join(''), suf: t.filter(w => suf.test(w)).join('') };
}
function samePerson_(a, b) {
  const x = parts_(a), y = parts_(b);
  return x.core.length > 1 && x.core.join(' ') === y.core.join(' ') &&
    (!x.init || !y.init || x.init === y.init) && (!x.suf || !y.suf || x.suf === y.suf);
}
/** Close, but not certain: a missing second name or a small typo. */
function similar_(a, b) {
  if (samePerson_(a, b)) return false;
  const x = parts_(a).core, y = parts_(b).core;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  if (s.length < 2) return false;
  if (s.every(w => l.indexOf(w) >= 0)) return true;
  const p = x.join(''), q = y.join('');
  return Math.abs(p.length - q.length) <= 2 && edits_(p, q) <= 2;
}
function edits_(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

function random_(n) {
  let s = '';
  while (s.length < n) s += CODE_LETTERS.charAt(Math.floor(Math.random() * CODE_LETTERS.length));
  return s;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
