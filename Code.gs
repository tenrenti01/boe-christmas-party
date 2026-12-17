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
 * Raffle (run setupRaffle once to add it)
 *  - The raffle screen needs the "Raffle key" from Settings. Without it nothing can be read or drawn.
 *  - Each person can win once. Winners are written to "Winners" the moment they are drawn.
 *  - "Not present" rows are not winners, but they stay out of later draws.
 *  - To put someone back in the draw, delete their row in "Winners".
 *
 * Nothing private is kept in this file. The private link and masterlist ID live in the "Settings" tab.
 */
const TZ = 'Asia/Manila';
const TAB = { SUMMARY: 'Summary', LOG: 'Attendance', FLAGS: 'Flags', LIST: 'Guest List', SET: 'Settings', PICS: 'Photos', WIN: 'Winners', PRIZE: 'Prizes' };
const LOG_HEAD = ['Guest No.', 'Timestamp', 'Time', 'Full Name', 'Office / Agency', 'Group', 'Entry', 'Phone', 'Device ID'];
const FLAG_HEAD = ['Timestamp', 'Time', 'What happened', 'Logged by (phone owner)', 'Logged for (name tried)', 'Tries', 'Result', 'Phone', 'Device ID', 'Details'];
const LIST_HEAD = ['Full Name', 'Office / Agency', 'Group'];
const WIN_HEAD = ['No.', 'Timestamp', 'Time', 'Full Name', 'Office / Agency', 'Group', 'Prize', 'Result', 'Guest No.', 'Draw ID', 'Given by', 'Prize ID'];
const PRIZE_HEAD = ['ID', 'Prize', 'Given by', 'How many', 'Won so far', 'Left'];
const PRIZE_SEED = [ // the first prizes announced; add more on the Prizes tab or with "Add prize" on the raffle screen
  ['P1', '₱500', 'Concrete Master Inc. (c/o Mr. Cris Imperial)', 20],
  ['P2', '₱1,000', 'Concrete Master Inc. (c/o Mr. Cris Imperial)', 10],
  ['P3', '₱2,000', 'Director Ilao', 5]
];
const WON = 'Won', ABSENT = 'Not present';
const BOE_DIVISIONS = ['Office of the Director', 'Equipment Planning Division', 'Equipment Operation and Maintenance Division', 'Floating Equipment Division'];
const CREWS = ['LQ Janitorial', 'Security Services']; // counted on their own in the Summary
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
    .addItem('Refresh BOE names and photos', 'refreshBoeNames')
    .addSeparator()
    .addItem('Raffle: start over (clear all winners)', 'clearWinners')
    .addToUi();
}
function openNow() { setSetting_('Check-in status', 'OPEN'); }
function closeNow() { setSetting_('Check-in status', 'CLOSED'); }
function autoOpen() { setSetting_('Check-in status', 'AUTO'); }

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
    const b = ui.prompt('Not on the Guest List', 'Division or company of ' + name + ' (for example LQ Janitorial, Security Services or Guest):', ui.ButtonSet.OK_CANCEL);
    if (b.getSelectedButton() !== ui.Button.OK) return;
    office = clean_(b.getResponseText()) || 'Guest';
    group = groupOf_(office);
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
  head_(log, LOG_HEAD, PINE, [85, 150, 90, 290, 320, 130, 180, 190, 130]);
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
  list.getRange('F1').setValue('Add non-BOE names below the last row: Full Name and Office / Agency (for example LQ Janitorial, Security Services or their agency). Group can stay blank.')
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
    ['Division choices', BOE_DIVISIONS.concat(CREWS).join('; '), 'The choices people can pick from, separated by semicolons. Guest is always added at the end.'],
    ['Page address', '', 'The check-in link to share or print. Update this after the custom domain is connected.'],
    ['Welcome screen key', random_(12), 'Keep private. It unlocks the welcome screen.'],
    ['Welcome screen link', '', 'Open this on the projector or the registration laptop.'],
    ['BOE masterlist ID', '', 'The Google Sheet that holds the BOE employee Directory.'],
    ['Raffle key', random_(12), 'Keep private. It unlocks the raffle screen.'],
    ['Raffle link', '', 'Open this on the projector laptop when it is time to draw.'],
    ['Reset password', '1', 'Needed for the Reset button on the raffle screen. It clears every winner.'],
    ['Raffle pool', 'CHECKED IN', 'CHECKED IN: only people who checked in can win. GUEST LIST: everyone on the Guest List can win, even without checking in.']
  ];
  const have = settings_(true);
  rows.forEach((r, i) => { if (have[r[0]]) r[1] = have[r[0]]; });
  sh.getRange('A2:C30').clear().clearDataValidations();
  sh.getRange(2, 1, rows.length, 3).setNumberFormat('@').setValues(rows);
  const at = n => 2 + rows.findIndex(r => r[0] === n);
  const page = 'B' + at('Page address');
  sh.getRange(at('Welcome screen link'), 2).setNumberFormat('General')
    .setFormula('=IF(' + page + '="","",' + page + '&"?screen="&B' + at('Welcome screen key') + ')');
  sh.getRange(at('Check-in status'), 2).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['AUTO', 'OPEN', 'CLOSED'], false).setAllowInvalid(false).build());
  sh.getRange(at('Raffle link'), 2).setNumberFormat('General')
    .setFormula('=IF(' + page + '="","",' + page + '&IF(RIGHT(' + page + ',1)="/","","/")&"stage.html#k="&B' + at('Raffle key') + ')');
  sh.getRange(at('Raffle pool'), 2).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['CHECKED IN', 'GUEST LIST'], false).setAllowInvalid(false).build());
  sh.getRange(2, 1, rows.length, 1).setFontWeight('bold');
  sh.getRange(2, 3, rows.length, 1).setFontColor('#5C6B63');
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
  sh.getRange('A4:B9').setValues([['Total present', ''], ['BOE', ''], [CREWS[0], ''], [CREWS[1], ''], ['Guests', ''], ['Tries flagged', '']]);
  sh.getRange('B4').setFormula('=COUNTA(Attendance!D2:D)');
  [5, 6, 7].forEach(r => sh.getRange('B' + r).setFormula('=COUNTIF(Attendance!F2:F,A' + r + ')'));
  sh.getRange('B8').setFormula('=B4-SUM(B5:B7)');
  sh.getRange('B9').setFormula('=SUM(Flags!F2:F)');
  sh.getRange('A4:A9').setFontWeight('bold').setVerticalAlignment('middle');
  sh.getRange('A4:B9').setBackground(CREAM);
  sh.getRange('B4:B9').setFontSize(16).setFontWeight('bold').setFontColor(PINE).setHorizontalAlignment('left');
  sh.getRange('B9').setFontColor(RUBY);
  sh.getRange('A11:C11').setValues([['Group', 'Office / Agency', 'Present']])
    .setBackground(PINE).setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange('A12').setFormula('=IFERROR(QUERY(Attendance!D2:F,"select F, E, count(D) where D is not null group by F, E order by count(D) desc label F \'\', E \'\', count(D) \'\'",0),"No one yet")');
}

/** Copies active BOE names, offices and photos from the masterlist. Guests you added by hand are kept. */
function refreshBoeNames() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const id = settings_(true)['BOE masterlist ID'];
  if (!id) return;
  const source = SpreadsheetApp.openById(id);
  const rows = source.getSheetByName('Directory').getDataRange().getDisplayValues();
  const h = rows.shift();
  const cE = h.indexOf('Employee Number'), nameOf = {};
  const cN = h.indexOf('Full Name'), cS = h.indexOf('Current Status'), cC = h.indexOf('Assigned Office Code'), cO = h.indexOf('Assigned Office');
  const seen = {}, boe = [];
  rows.forEach(r => {
    const name = clean_(r[cN]);
    if (name && r[cS]) nameOf[r[cE]] = name;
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
  copyPhotos_(ss, source.getSheetByName('Photos'), nameOf);
  CacheService.getScriptCache().remove('list');
}

/** Keeps a private copy of the photos in a hidden "Photos" tab, so the page never opens the masterlist. */
function copyPhotos_(ss, from, nameOf) {
  if (!from || from.getLastRow() < 2) return;
  const rows = from.getDataRange().getDisplayValues(), h = rows.shift();
  const cE = h.indexOf('Employee Number'), cP = h.indexOf('Photo'), cT = h.indexOf('Thumb');
  const out = [], done = {};
  rows.forEach(r => {
    const name = nameOf[r[cE]], ok = v => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(v);
    if (!name || done[name] || !ok(r[cP])) return;
    done[name] = 1;
    out.push([name, r[cP], ok(r[cT]) ? r[cT] : r[cP]]);
  });
  const sh = tab_(ss, TAB.PICS);
  sh.clear();
  head_(sh, ['Full Name', 'Photo', 'Thumb'], PINE, [300, 120, 120]);
  if (out.length) sh.getRange(2, 1, out.length, 3).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP).setValues(out);
  sh.hideSheet();
  const cache = CacheService.getScriptCache();
  cache.removeAll(['A:n'].concat(out.map(r => 'S:' + norm_(r[0])), out.map(r => 'L:' + norm_(r[0]))));
}

function groupOf_(office) {
  return BOE_DIVISIONS.indexOf(office) >= 0 ? 'BOE' : CREWS.indexOf(office) >= 0 ? office : 'Guest';
}
function officeLabel_(code, office) {
  const d = String(code || '').split('-')[0];
  return { OD: BOE_DIVISIONS[0], EPD: BOE_DIVISIONS[1], EOMD: BOE_DIVISIONS[2], FED: BOE_DIVISIONS[3] }[d] || clean_(office) || 'Bureau of Equipment';
}

/* ------------------------------ Web app ------------------------------ */

function doGet() { return json_({ ok: true, service: 'BOE Christmas Party check-in' }); }

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action === 'boot') return json_(boot_(d));
    if (d.action === 'checkin') return json_(checkIn_(d));
    if (d.action === 'screen') return json_(screen_(d));
    if (d.action === 'faces') return json_(faces_(d));
    if (d.action === 'album') return album_(d);
    if (d.action === 'raffle') return json_(raffle_(d));
    if (d.action === 'draw') return json_(draw_(d));
    if (d.action === 'absent') return json_(absent_(d));
    if (d.action === 'reset') return json_(reset_(d));
    if (d.action === 'prize') return json_(addPrize_(d));
    if (d.action === 'prizeDel') return json_(delPrize_(d));
    return json_({ ok: false, message: 'Unknown request.' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, busy: true, message: 'The sheet is busy. Please try again.' });
  }
}

/** Is check-in open right now? */
function gate_(s) {
  const status = String(s['Check-in status'] || 'AUTO').toUpperCase();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (status === 'CLOSED') return 'closed';
  if (status !== 'OPEN' && today !== s['Event date']) return today < s['Event date'] ? 'early' : 'closed';
  return 'open';
}

function boot_(d) {
  const s = settings_();
  const state = gate_(s);
  const device = device_(d.device);
  const mine = device && logRows_().find(r => r.device === device);
  const out = { ok: true, state: state, title: s['Event title'], date: s['Event date'], me: mine ? withPhoto_(pass_(mine)) : null };
  if (state === 'open') out.names = guestList_().map(g => g.pic ? [g.name, g.office, 1] : [g.name, g.office]);
  if (state === 'open') out.divisions = String(s['Division choices'] || '').split(';').map(clean_).filter(v => v && v !== 'Guest');
  return out;
}

function checkIn_(d) {
  const s = settings_();
  const state = gate_(s);
  if (state !== 'open') return { ok: false, state: state };

  const device = device_(d.device);
  const phone = clean_(d.phone).slice(0, 60);
  let name = clean_(d.name), office = clean_(d.office), group = 'Guest', entry = 'Typed in';
  if (!device) return { ok: false, message: 'Please refresh the page and try again.' };
  if (name.replace(/[^A-Za-zÀ-ɏ]/g, '').length < 4 || !/\s/.test(name)) return { ok: false, message: 'Please enter your first and last name.' };

  const list = guestList_();
  const exact = list.find(g => norm_(g.name) === norm_(name));
  let near = [];
  if (exact) {
    name = exact.name;
    office = office || exact.office;
    group = office === exact.office ? exact.group : groupOf_(office);
    entry = office === exact.office ? 'From list' : 'From list, division changed';
  } else {
    if (!office) return { ok: false, message: 'Please choose your division or group.' };
    group = groupOf_(office);
    near = list.filter(g => samePerson_(g.name, name) || similar_(g.name, name)).slice(0, 3);
    if (near.length && !d.notListed) return { ok: false, similar: near.map(g => [g.name, g.office, g.pic ? 1 : 0]) };
  }

  // Only the double-check and the save happen inside the lock, so a crowd moves quickly.
  let rows, mine, taken, done;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'Many guests are checking in. Trying again.' };
  try {
    rows = logRows_();
    mine = rows.find(r => r.device === device);
    taken = !mine && rows.find(r => samePerson_(r.name, name));
    if (!mine && !taken) done = pass_(addRow_({ name: name, office: office, group: group, entry: entry, phone: phone, device: device }, rows));
  } finally { lock.releaseLock(); }

  if (mine) {
    if (samePerson_(mine.name, name)) return { ok: true, again: true, me: withPhoto_(pass_(mine)) };
    flag_('Tried to check in another person', mine.name, name, 'Blocked', phone, device,
      'This phone is checked in as ' + mine.name + ' (Guest No. ' + mine.no + ') and tried to check in ' + name.replace(/\.$/, '') + '.');
    return { ok: false, blocked: 'phone', owner: mine.name, tried: name };
  }
  if (taken) {
    flag_('Name already checked in on another phone', UNKNOWN, name, 'Blocked', phone, device,
      taken.name + ' checked in at ' + taken.time + ' on another phone (' + (taken.phone || 'unknown') + '). A different phone then tried the same name.');
    return { ok: false, blocked: 'name', tried: taken.name, time: taken.time };
  }
  if (entry === 'Typed in') {
    const alike = near.map(g => g.name).concat(rows.filter(r => similar_(r.name, name)).map(r => r.name));
    if (alike.length) {
      flag_('Typed name looks like someone else', name, alike[0], 'Review', phone, device,
        name + ' said they are not on the list, but the name is close to ' + alike.filter((n, i) => alike.indexOf(n) === i).join('; '));
    }
    if (group === 'BOE') {
      flag_('Not on the BOE list, chose a BOE division', name, name, 'Review', phone, device,
        name + ' typed their own name and chose ' + office + '. Please check if they are a BOE employee.');
    }
  }
  ownFlags_(device, name);
  return { ok: true, me: withPhoto_(done) };
}

/** Big welcome screen: QR, live count and latest arrivals. */
function screen_(d) {
  const s = settings_();
  if (!d.key || d.key !== s['Welcome screen key']) return { ok: false, message: 'This welcome screen link is not valid.' };
  const rows = logRows_();
  return { ok: true, title: s['Event title'], date: s['Event date'], state: gate_(s),
    count: rows.length, latest: rows.slice(-6).reverse().map(r => [r.name, r.office, r.no]) };
}

/** Photos for up to 6 names at a time. Small ones for the name list, large ones once a name is picked. */
function faces_(d) {
  const s = settings_();
  if (gate_(s) !== 'open' && d.key !== s['Welcome screen key'] && !host_(d, s)) return { ok: false };
  const names = (Array.isArray(d.names) ? d.names : []).slice(0, 6).map(clean_);
  return { ok: true, faces: photos_(names, d.large ? 1 : 0) };
}
/** Every small photo in one go, loaded while the page opens. Kept in the cache in pieces, since one cache item holds 100 KB. */
function album_(d) {
  const s = settings_();
  if (gate_(s) !== 'open' && !host_(d || {}, s)) return json_({ ok: false });
  const cache = CacheService.getScriptCache(), n = Number(cache.get('A:n')) || 0;
  if (n) {
    const keys = Array.from({ length: n }, (_, i) => 'A:' + i), hit = cache.getAll(keys);
    if (keys.every(k => hit[k])) return ContentService.createTextOutput(keys.map(k => hit[k]).join('')).setMimeType(ContentService.MimeType.JSON);
  }
  const sh = book_().getSheetByName(TAB.PICS), faces = {};
  if (sh && sh.getLastRow() > 1) {
    const rows = sh.getLastRow() - 1, names = sh.getRange(2, 1, rows, 1).getDisplayValues(), small = sh.getRange(2, 3, rows, 1).getDisplayValues();
    names.forEach((r, i) => { if (r[0] && small[i][0]) faces[r[0]] = small[i][0]; });
  }
  const txt = JSON.stringify({ ok: true, faces: faces }), parts = {};
  let k = 0;
  for (let i = 0; i < txt.length; i += 90000) parts['A:' + k++] = txt.slice(i, i + 90000);
  cache.putAll(parts, 21600);
  cache.put('A:n', String(k), 21600);
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}
function withPhoto_(me) { me.photo = photos_([me.name], 1)[me.name] || ''; return me; }

/** Reads photos through the cache, so the sheet is opened only the first time a face is needed. */
function photos_(names, large) {
  const cache = CacheService.getScriptCache(), out = {};
  const key = n => (large ? 'L:' : 'S:') + norm_(n);
  const hit = names.length ? cache.getAll(names.map(key)) : {};
  const miss = names.filter(n => { if (hit[key(n)]) { out[n] = hit[key(n)]; return false; } return true; });
  const sh = miss.length ? book_().getSheetByName(TAB.PICS) : null;
  if (!sh || sh.getLastRow() < 2) return out;
  const have = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(r => norm_(r[0]));
  miss.forEach(n => {
    const i = have.indexOf(norm_(n));
    if (i < 0) return;
    const v = sh.getRange(i + 2, large ? 2 : 3).getDisplayValue();
    out[n] = v;
    if (v.length < 90000) cache.put(key(n), v, 21600);
  });
  return out;
}

/* ------------------------------ Raffle ------------------------------ */

/** Run once from the editor (or again any time): adds the "Winners" tab and the raffle settings. Nothing is erased. */
function setupRaffle() {
  const ss = book_();
  winTab_(ss);
  prizeTab_(ss);
  settingsTab_(ss);
}

/** Prizes tab: one row per prize. "Won so far" and "Left" fill in by themselves. */
function prizeTab_(ss) {
  const fresh = !ss.getSheetByName(TAB.PRIZE), sh = tab_(ss, TAB.PRIZE);
  head_(sh, PRIZE_HEAD, '#8A5A00', [60, 160, 380, 100, 110, 80]);
  sh.getRange(1, 1, 1, PRIZE_HEAD.length).setFontColor('#FFFFFF');
  if (fresh || sh.getLastRow() < 2) sh.getRange(2, 1, PRIZE_SEED.length, 4).setValues(PRIZE_SEED);
  sh.getRange('E1').setFormula('={"Won so far";ARRAYFORMULA(IF(A2:A="",,COUNTIFS(Winners!L2:L,A2:A,Winners!H2:H,"' + WON + '")))}');
  sh.getRange('F1').setFormula('={"Left";ARRAYFORMULA(IF(A2:A="",,D2:D-E2:E))}');
  sh.getRange('D2:F').setHorizontalAlignment('center');
  sh.getRange('H1').setValue('Add a prize on a new row (leave ID blank; it fills in). The raffle screen picks it up within half a minute.').setFontColor('#5C6B63').setFontStyle('italic');
  sh.setTabColor(GOLD);
  return sh;
}

/** Every prize on the Prizes tab, in order. Rows typed without an ID get one. */
function prizes_() {
  const ss = book_(), sh = ss.getSheetByName(TAB.PRIZE) || prizeTab_(ss);
  if (sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues();
  let top = topPid_(rows.map(r => r[0]));
  const out = [];
  rows.forEach((r, i) => {
    const label = clean_(r[1]); if (!label) return;
    let id = clean_(r[0]);
    if (!id) { id = 'P' + (++top); sh.getRange(i + 2, 1).setValue(id); }
    out.push({ id, label: label.slice(0, 40), from: clean_(r[2]).slice(0, 90), qty: Math.max(1, Math.min(500, Math.floor(Number(String(r[3]).replace(/[^\d.]/g, ''))) || 1)) });
  });
  return out;
}
const prizeRow_ = p => [p.id, p.label, p.from, p.qty];
/** Highest prize number used so far, also by removed prizes that already have winners, so an ID is never given twice. */
function topPid_(ids) { return ids.concat(winRows_().map(w => w.pid)).reduce((m, x) => Math.max(m, Number((/^P(\d+)$/.exec(clean_(x)) || [0, 0])[1])), 0); }

/** The remove button on a prize. Winners already drawn for it stay on the Winners tab. */
function delPrize_(d) {
  const s = settings_();
  if (!host_(d, s)) return { ok: false, denied: true };
  const id = clean_(d.id);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'The sheet is busy. Please try again.' };
  try {
    const sh = book_().getSheetByName(TAB.PRIZE);
    if (sh && sh.getLastRow() > 1) {
      const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(r => clean_(r[0]));
      const i = ids.indexOf(id); if (id && i >= 0) sh.deleteRow(i + 2);
    }
    SpreadsheetApp.flush();
    return { ok: true, prizes: prizes_().map(prizeRow_) };      // already gone counts as done, so a repeat does no harm
  } finally { lock.releaseLock(); }
}

/** "Add prize" on the raffle screen. */
function addPrize_(d) {
  const s = settings_();
  if (!host_(d, s)) return { ok: false, denied: true };
  const label = clean_(d.label).slice(0, 40), from = clean_(d.from).slice(0, 90), qty = Math.max(1, Math.min(500, Math.floor(Number(d.qty)) || 1));
  if (!label) return { ok: false, message: 'Type the prize first.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'The sheet is busy. Please try again.' };
  try {
    const list = prizes_(), id = 'P' + (topPid_(list.map(p => p.id)) + 1);
    const sh = book_().getSheetByName(TAB.PRIZE);
    sh.getRange(Math.max(2, sh.getLastRow() + 1), 1, 1, 4).setValues([[id, label, from, qty]]);
    SpreadsheetApp.flush();
    return { ok: true, id, prizes: prizes_().map(prizeRow_) };
  } finally { lock.releaseLock(); }
}
function winTab_(ss) {
  const sh = tab_(ss, TAB.WIN);
  head_(sh, WIN_HEAD, RUBY, [60, 150, 90, 290, 300, 130, 150, 110, 85, 170, 330, 80]);
  sh.getRange('B2:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sh.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([WON, ABSENT], true).setAllowInvalid(true).build());
  sh.getRange('N1').setValue('To put someone back in the draw, delete their row. "Not present" rows are not winners, but they stay out of later draws.')
    .setFontColor('#5C6B63').setFontStyle('italic');
  sh.setTabColor(GOLD);
  return sh;
}

function clearWinners() {
  const ui = SpreadsheetApp.getUi(), sh = book_().getSheetByName(TAB.WIN);
  if (!sh || sh.getLastRow() < 2) { ui.alert('There are no winners to clear.'); return; }
  const n = sh.getLastRow() - 1;
  if (ui.alert('Start the raffle over?', 'This clears all ' + n + ' rows in "Winners". Everyone can win again. This cannot be undone.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  sh.getRange(2, 1, n, WIN_HEAD.length).clearContent();
}

/** Only the raffle screen, opened with the private key, may read the pool or draw. */
function host_(d, s) { return !!(d && d.key) && !!s['Raffle key'] && String(d.key) === s['Raffle key']; }

function winRows_() {
  const sh = book_().getSheetByName(TAB.WIN);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, WIN_HEAD.length).getDisplayValues()
    .map((r, i) => ({ row: i + 2, no: Number(r[0]) || 0, time: r[2], name: r[3], office: r[4], group: r[5], prize: r[6], result: r[7], guest: r[8], draw: r[9], from: r[10], pid: r[11] }))
    .filter(r => r.name);
}

/** Everyone who can still win: checked-in guests (or the whole Guest List), minus anyone already drawn. */
function pool_(s, taken, everyone) {
  const pic = {}, list = guestList_();
  list.forEach(g => { pic[norm_(g.name)] = g.pic; });
  const people = logRows_().map(r => ({ name: r.name, office: r.office, group: r.group || groupOf_(r.office), no: r.no }));
  if (everyone || /LIST/i.test(s['Raffle pool'] || '')) {
    const here = {}, typed = people.filter(p => pic[norm_(p.name)] === undefined); // typed = checked in under a name that is not on the list
    people.forEach(p => { here[norm_(p.name)] = 1; });
    list.forEach(g => { if (!here[norm_(g.name)] && !typed.some(p => samePerson_(p.name, g.name))) people.push({ name: g.name, office: g.office, group: g.group, no: 0 }); });
  }
  const out = {};
  (taken || []).forEach(n => { out[norm_(n)] = 1; });
  return people.filter(p => !out[norm_(p.name)]).map(p => { p.pic = pic[norm_(p.name)] ? 1 : 0; return p; });
}
function winner_(w, pic) { return [w.no, w.name, w.office, w.group, w.prize, w.time, pic[norm_(w.name)] ? 1 : 0, w.guest || '', w.from || '', w.pid || '']; }

/** What the raffle screen shows when it opens: who is still in the draw, and the winners so far. */
function raffle_(d) {
  const s = settings_();
  if (!host_(d, s)) return { ok: false, denied: true };
  const wins = winRows_(), pic = {};
  guestList_().forEach(g => { pic[norm_(g.name)] = g.pic; });
  const person = p => [p.name, p.office, p.group, p.pic, p.no];
  const out = { ok: true, title: s['Event title'], date: s['Event date'], source: /LIST/i.test(s['Raffle pool'] || '') ? 'list' : 'in',
    pool: pool_(s, wins.map(w => w.name)).map(person),
    winners: wins.filter(w => w.result !== ABSENT).map(w => winner_(w, pic)),
    absent: wins.filter(w => w.result === ABSENT).length, here: logRows_().length, prizes: prizes_().map(prizeRow_) };
  if (d.rehearse) out.everyone = pool_(s, [], true).map(person);
  return out;
}

/**
 * Draws 1 to 10 winners and saves them at once. One person can win only once.
 * A rehearsal draws from everyone on the Guest List and saves nothing.
 */
function draw_(d) {
  const s = settings_();
  if (!host_(d, s)) return { ok: false, denied: true };
  let n = Math.max(1, Math.min(10, Math.floor(Number(d.n)) || 1));
  const id = device_(d.id) || 'D' + Date.now(), pid = clean_(d.pid);
  let prize = clean_(d.prize).slice(0, 80), from = clean_(d.from).slice(0, 90), P = null;
  if (pid) {
    P = prizes_().filter(p => p.id === pid)[0];
    if (!P) return { ok: false, message: 'That prize is no longer on the Prizes tab.' };
    prize = P.label; from = P.from;
  }
  const only = Array.isArray(d.groups) && d.groups.length ? d.groups.map(clean_) : null;
  const choose = pool => {
    const from = only ? pool.filter(p => only.indexOf(p.group) >= 0) : pool.slice(), picks = [];
    while (picks.length < n && from.length) picks.push(from.splice(Math.floor(Math.random() * from.length), 1)[0]);
    return picks;
  };
  const time = Utilities.formatDate(new Date(), TZ, 'h:mm a');

  if (d.rehearse) {
    if (P) { const left = Math.floor(Number(d.left)); if (left >= 0) n = Math.min(n, left); if (n < 1) return { ok: false, gone: true, message: 'All ' + P.label + ' prizes have been given out.' }; }
    const skip = (Array.isArray(d.skip) ? d.skip : []).slice(0, 600).map(clean_);
    const pool = pool_(s, skip, true), picks = choose(pool);
    if (!picks.length) return { ok: false, empty: true, message: 'No one is left in the draw.' };
    return { ok: true, rehearse: true, left: pool.length - picks.length,
      winners: picks.map((p, i) => [skip.length + i + 1, p.name, p.office, p.group, prize, time, p.pic, p.no || '', from, pid]) };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'The sheet is busy. Trying again.' };
  try {
    const wins = winRows_(), pic = {};
    guestList_().forEach(g => { pic[norm_(g.name)] = g.pic; });
    const pool = pool_(s, wins.map(w => w.name));
    const same = wins.filter(w => w.draw === id); // the same request arriving twice must not draw twice
    if (same.length) return { ok: true, again: true, left: pool.length, winners: same.map(w => winner_(w, pic)) };
    if (d.absent) {                      // "Not here": mark that winner and draw the replacement in one go
      const a = wins.filter(r => r.result !== ABSENT && norm_(r.name) === norm_(clean_(d.absent))).pop();
      if (a) { (book_().getSheetByName(TAB.WIN) || winTab_(book_())).getRange(a.row, 8).setValue(ABSENT); a.result = ABSENT; }
    }
    if (P) {                             // never give out more of a prize than there is
      const left = P.qty - wins.filter(w => w.pid === P.id && w.result !== ABSENT).length;
      if (left < 1) return { ok: false, gone: true, message: 'All ' + P.label + ' prizes have been given out.' };
      n = Math.min(n, left);
    }
    const picks = choose(pool);
    if (!picks.length) return { ok: false, empty: true, message: 'No one is left in the draw.' };
    const sh = book_().getSheetByName(TAB.WIN) || winTab_(book_()), now = new Date();
    let no = wins.reduce((m, w) => Math.max(m, w.no), 0);
    const saved = picks.map(p => { sh.appendRow([++no, now, "'" + time, p.name, p.office, p.group, prize, WON, p.no || '', id, from, pid]); return [no, p.name, p.office, p.group, prize, time, p.pic, p.no || '', from, pid]; });
    SpreadsheetApp.flush();
    return { ok: true, left: pool.length - picks.length, winners: saved };
  } finally { lock.releaseLock(); }
}

/** The Reset button: clears every winner after the reset password from Settings is given. */
function reset_(d) {
  const s = settings_(true);
  if (!host_(d, s)) return { ok: false, denied: true };
  if (String(d.pass || '') !== String(s['Reset password'] || '1')) return { ok: false, wrong: true };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'The sheet is busy. Please try again.' };
  try {
    const sh = book_().getSheetByName(TAB.WIN);
    const n = sh ? sh.getLastRow() - 1 : 0;
    if (n > 0) sh.getRange(2, 1, n, WIN_HEAD.length).clearContent();
    SpreadsheetApp.flush();
    return { ok: true, cleared: Math.max(0, n) };
  } finally { lock.releaseLock(); }
}

/** The winner did not come up: mark them "Not present". They are no longer a winner and are not drawn again. */
function absent_(d) {
  const s = settings_();
  if (!host_(d, s)) return { ok: false, denied: true };
  const name = clean_(d.name);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, busy: true, message: 'The sheet is busy. Trying again.' };
  try {
    const w = winRows_().filter(r => r.result !== ABSENT && norm_(r.name) === norm_(name)).pop();
    if (!w) return { ok: false, message: 'That name is not on the winners list.' };
    book_().getSheetByName(TAB.WIN).getRange(w.row, 8).setValue(ABSENT);
    SpreadsheetApp.flush();
    return { ok: true, name: w.name, prize: w.prize, pid: w.pid };
  } finally { lock.releaseLock(); }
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
  const pics = book_().getSheetByName(TAB.PICS), withPic = {};
  if (pics && pics.getLastRow() > 1) pics.getRange(2, 1, pics.getLastRow() - 1, 1).getDisplayValues().forEach(r => { withPic[norm_(r[0])] = 1; });
  const sh = book_().getSheetByName(TAB.LIST);
  const out = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues()
    .filter(r => r[0].trim()).map(r => ({ name: clean_(r[0]), office: clean_(r[1]), group: r[2] === 'BOE' ? 'BOE' : groupOf_(clean_(r[1])), pic: withPic[norm_(r[0])] ? 1 : 0 }));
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

function addRow_(p, rows) {
  const sh = book_().getSheetByName(TAB.LOG), now = new Date();
  const no = (rows || logRows_()).reduce((m, r) => Math.max(m, r.no), 0) + 1;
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
