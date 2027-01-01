/**
 * NHS A&E four-hour tracker
 * Question: which NHS trusts are falling behind the four-hour target?
 *
 * What it does
 *  1. Loads the monthly NHS A&E files saved in a Google Drive folder.
 *  2. Checks every month against the NHS's own TOTAL row.
 *  3. Ranks trusts with a major (Type 1) A&E, using sheet formulas.
 *  4. Emails a summary when a file for a new month is added.
 *
 * Source: NHS England, A&E Attendances and Emergency Admissions 2026-27
 * (Open Government Licence v3.0)
 */

// The NHS site does not serve its page to scripts, so the files are downloaded by hand
// (one a month) and dropped into this folder. Everything after that is automatic.
const FOLDER_NAME = 'NHS A&E files';

const DATA_HEADERS = ['Month', 'Code', 'Region', 'Trust', 'Type 1 attendances', 'Type 1 over 4h',
  'All attendances', 'All over 4h', 'Waited 12h+ for a bed', 'Type 1 within 4h', 'All within 4h', 'Key'];

const CHECK_HEADERS = ['Month', 'Organisations', 'Our attendances', 'NHS total', 'Difference',
  'England within 4h', 'England Type 1 within 4h', 'Trusts with Type 1', 'Loaded'];

const FIRST_ROW = 8;      // first trust row on the Tracker tab
const TRACKER_ROWS = 200; // room for every trust

// ---------------------------------------------------------------- menu

function onOpen() {
  SpreadsheetApp.getUi().createMenu('A&E tracker')
    .addItem('1. Set up the tabs', 'setUp')
    .addItem('2. Load files from the Drive folder', 'refreshFromMenu')
    .addItem('3. Send me a test alert', 'sendTestAlert')
    .addItem('4. Check the folder every day', 'createDailyCheck')
    .addToUi();
}

// ---------------------------------------------------------------- set-up

function setUp() {
  const ss = SpreadsheetApp.getActive();
  ['Tracker', 'Data', 'Checks', 'Settings'].forEach(name => {
    if (!ss.getSheetByName(name)) ss.insertSheet(name);
  });

  const settings = ss.getSheetByName('Settings');
  if (!settings.getRange('A2').getValue()) {
    settings.getRange(1, 1, 6, 3).setValues([
      ['Setting', 'Value', 'Why'],
      ['Target', 0.82, 'Every trust is asked to reach 82% by March 2027'],
      ['Fall that triggers an alert', 0.03, '0.03 means 3 percentage points in one month'],
      ['Smallest Type 1 attendances', 1, 'Leaves out walk-in centres and other small units'],
      ['Alert email', Session.getEffectiveUser().getEmail(), 'Who receives the summary'],
      ['Last month alerted', '', 'Filled in by the script']
    ]);
    settings.getRange('B2:B3').setNumberFormat('0%');
    settings.getRange('B6').setNumberFormat('@');
    settings.setColumnWidths(1, 3, 260);
  }
  settings.getRange('A7:C7').setValues([['Folder for NHS files', getFolder_().getUrl(),
    'Save each monthly CSV here']]);
  buildTracker_(ss.getSheetByName('Tracker'));
  ['Settings', 'Tracker', 'Data', 'Checks'].forEach(name =>
    ss.getSheetByName(name).getRange(name === 'Tracker' ? '7:7' : '1:1').setFontWeight('bold'));
}

function buildTracker_(sheet) {
  sheet.getRange('A1:A5').setValues([['Month'], ['Previous month'], ['England, seen within 4 hours'],
    ['Trusts at target'], ['Trusts falling fast']]);
  sheet.getRange('B1:B2').setNumberFormat('@');
  sheet.getRange('B2').setNumberFormat('General').setFormula(
    '=IFERROR(INDEX(SORT(FILTER(Checks!A2:A, Checks!A2:A<>"", Checks!A2:A<B1), 1, FALSE), 1), "")');
  sheet.getRange('B3').setFormula('=IFERROR(XLOOKUP(B1, Checks!A2:A, Checks!F2:F), "")').setNumberFormat('0.0%');
  sheet.getRange('B4').setFormula('=COUNTIF(J8:J, "At target") & " of " & COUNTIF(A8:A, "?*")');
  sheet.getRange('B5').setFormula('=COUNTIF(J8:J, "Falling fast")');

  sheet.getRange(7, 1, 1, 11).setValues([['Code', 'Trust', 'Region', 'Attendances', 'Within 4h',
    'Previous month', 'Change', 'Gap to target', 'Extra patients needed within 4h', 'Status', 'Trend']]);

  // One QUERY lists the trusts for the chosen month, worst first.
  sheet.getRange('A8').setFormula(
    '=IFERROR(QUERY(Data!A2:L, "select B, D, C, G, K where A = \'" & B1 & "\' and E >= " & ' +
    'Settings!B4 & " order by K", 0), "")');

  const formulas = [];
  for (let r = FIRST_ROW; r < FIRST_ROW + TRACKER_ROWS; r++) {
    formulas.push([
      `=IF($A${r}="", "", XLOOKUP($A${r} & "|" & $B$2, Data!$L$2:$L, Data!$K$2:$K, ""))`,
      `=IF(OR($A${r}="", F${r}=""), "", E${r}-F${r})`,
      `=IF($A${r}="", "", E${r}-Settings!$B$2)`,
      `=IF($A${r}="", "", MAX(0, ROUNDUP((Settings!$B$2-E${r})*D${r}, 0)))`,
      `=IF($A${r}="", "", IF(E${r}>=Settings!$B$2, "At target", ` +
        `IF(N(G${r})<=-Settings!$B$3, "Falling fast", "Below target")))`,
      `=IF($A${r}="", "", SPARKLINE(FILTER(Data!$K$2:$K, Data!$B$2:$B=$A${r})))`
    ]);
  }
  sheet.getRange(FIRST_ROW, 6, TRACKER_ROWS, 6).setFormulas(formulas);
  sheet.getRange(FIRST_ROW, 4, TRACKER_ROWS, 1).setNumberFormat('#,##0');
  sheet.getRange(FIRST_ROW, 5, TRACKER_ROWS, 4).setNumberFormat('0.0%');
  sheet.getRange(FIRST_ROW, 9, TRACKER_ROWS, 1).setNumberFormat('#,##0');
  sheet.setFrozenRows(7);
  sheet.setColumnWidth(2, 380);

  const status = sheet.getRange(FIRST_ROW, 10, TRACKER_ROWS, 1);
  const rule = (text, colour) => SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(text).setBackground(colour).setRanges([status]).build();
  sheet.setConditionalFormatRules([rule('Falling fast', '#f4c7c3'), rule('At target', '#cfe2f3')]);
}

// ---------------------------------------------------------------- loading

function refreshFromMenu() {
  const ui = SpreadsheetApp.getUi();
  try {
    const months = refresh_();
    ui.alert('Loaded ' + months.length + ' months, up to ' + months[months.length - 1] +
      '. Look at the Checks tab next: every difference should be 0.');
  } catch (e) {
    ui.alert('The data did not load.\n\n' + e.message);
  }
}

/** Loads every file in the Drive folder and returns the months now in the tracker. */
function refresh_() {
  const tables = readFolder_();
  if (!tables.length) {
    throw new Error('There are no CSV files in the "' + FOLDER_NAME + '" folder yet. ' +
      'The link to it is on the Settings tab.');
  }
  return saveMonths_(tables.map(readMonth_));
}

/** Finds the folder by its saved ID, or creates it the first time. */
function getFolder_() {
  const store = PropertiesService.getDocumentProperties();
  const id = store.getProperty('folderId');
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(FOLDER_NAME);
  store.setProperty('folderId', folder.getId());
  return folder;
}

/** Reads the files oldest first, so a revised file added later replaces the earlier one. */
function readFolder_() {
  const files = [], list = getFolder_().getFiles();
  while (list.hasNext()) files.push(list.next());
  return files
    .filter(f => /\.csv$/i.test(f.getName()) || f.getMimeType() === 'application/vnd.google-apps.spreadsheet')
    .sort((a, b) => a.getDateCreated() - b.getDateCreated())
    .map(f => f.getMimeType() === 'application/vnd.google-apps.spreadsheet' ?
      SpreadsheetApp.openById(f.getId()).getSheets()[0].getDataRange().getValues() : // Drive converted it
      Utilities.parseCsv(f.getBlob().getDataAsString()));
}

/** Turns one NHS file into tidy rows plus the NHS's own total. */
function readMonth_(table) {
  const header = table[0].map(h => String(h).replace(/^\uFEFF/, '').trim());
  const col = name => {
    const i = header.indexOf(name);
    if (i === -1) throw new Error('Column missing from the NHS file: "' + name + '"');
    return i;
  };
  const types = ['Type 1', 'Type 2', 'Other A&E Department'];
  const booked = ['Type 1', 'Type 2', 'Other Department'].map(t => 'Booked Appointments ' + t);
  // Since August 2020, NHS attendance figures include booked appointments.
  const seen = types.concat(booked).map(t => col('A&E attendances ' + t));
  const late = ['Type 1', 'Type 2', 'Other Department'].concat(booked).map(t => col('Attendances over 4hrs ' + t));
  const period = col('Period'), code = col('Org Code'), region = col('Parent Org'), name = col('Org name');
  const bed = col('Patients who have waited 12+ hrs from DTA to admission');

  const num = v => Number(String(v).replace(/,/g, '')) || 0;
  const sum = (row, cols) => cols.reduce((total, c) => total + num(row[c]), 0);
  const share = (all, over) => all ? 1 - over / all : '';

  let month = '', nhsTotal = null;
  const rows = [];
  table.slice(1).forEach(row => {
    const label = String(row[period]).trim();
    if (!label) return;
    // The word TOTAL is usually in the Period column, but in some months only in the code or name.
    const isTotal = [period, code, name].some(c => String(row[c]).trim().toUpperCase() === 'TOTAL');
    if (isTotal) { nhsTotal = sum(row, seen); return; }
    month = monthFromPeriod_(label);
    const t1 = num(row[seen[0]]) + num(row[seen[3]]);
    const t1Late = num(row[late[0]]) + num(row[late[3]]);
    const all = sum(row, seen), allLate = sum(row, late);
    const id = String(row[code]).trim();
    rows.push([month, id, tidyName_(String(row[region]).replace(/^NHS ENGLAND /i, '')), tidyName_(row[name]),
      t1, t1Late, all, allLate, num(row[bed]), share(t1, t1Late), share(all, allLate), id + '|' + month]);
  });
  if (!rows.length) throw new Error('One NHS file had no data rows.');
  return { month: month, rows: rows, nhsTotal: nhsTotal };
}

/** "MSitAE-NOVEMBER-2026" becomes "2026-11". Text avoids time-zone errors with dates. */
function monthFromPeriod_(label) {
  const names = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST',
    'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const parts = label.toUpperCase().split('-');
  const m = names.indexOf(parts[1]) + 1;
  if (!m || !/^\d{4}$/.test(parts[2])) throw new Error('Unexpected period in the NHS file: ' + label);
  return parts[2] + '-' + String(m).padStart(2, '0');
}

function tidyName_(text) {
  return String(text).trim().toLowerCase()
    .replace(/(^|[\s(\-.&])([a-z])/g, (all, before, letter) => before + letter.toUpperCase())
    .replace(/\bNhs\b/g, 'NHS').replace(/\b(Of|And|The|On|Upon)\b/g, w => w.toLowerCase())
    .replace(/\b(Gp|Utc|Wic|Ucc|Cic|Phl)\b/g, w => w.toUpperCase())
    .replace(/^the /, 'The ');
}

/** Replaces any month that is being reloaded, because the NHS revises old months. */
function saveMonths_(loaded) {
  const ss = SpreadsheetApp.getActive();
  const data = ss.getSheetByName('Data'), checks = ss.getSheetByName('Checks');
  if (!data || !checks) throw new Error('Run "1. Set up the tabs" first.');
  loaded = [...new Map(loaded.map(m => [m.month, m])).values()]; // one file per month, newest wins
  const fresh = new Set(loaded.map(m => m.month));
  const keep = sheet => sheet.getLastRow() < 2 ? [] :
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
      .filter(r => r[0] && !fresh.has(String(r[0])));
  const byMonth = (a, b) => String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0;

  const rows = keep(data).concat(...loaded.map(m => m.rows)).sort(byMonth);
  const sheetChecks = keep(checks).concat(loaded.map(checkMonth_)).sort(byMonth);
  writeTable_(data, DATA_HEADERS, rows);
  writeTable_(checks, CHECK_HEADERS, sheetChecks);
  data.getRange(2, 10, rows.length, 2).setNumberFormat('0.0%');
  checks.getRange(2, 6, sheetChecks.length, 2).setNumberFormat('0.0%');

  const months = sheetChecks.map(r => String(r[0]));
  const picker = ss.getSheetByName('Tracker').getRange('B1');
  picker.setNumberFormat('@').setValue(months[months.length - 1]);
  picker.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(months, true).build());
  return months;
}

function checkMonth_(m) {
  const add = i => m.rows.reduce((total, r) => total + r[i], 0);
  const ours = add(6);
  return [m.month, m.rows.length, ours, m.nhsTotal === null ? 'No total row' : m.nhsTotal,
    m.nhsTotal === null ? '' : ours - m.nhsTotal, 1 - add(7) / ours, 1 - add(5) / add(4),
    m.rows.filter(r => r[4] > 0).length, new Date()];
}

function writeTable_(sheet, headers, rows) {
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(2, 1, rows.length, 1).setNumberFormat('@'); // keep months as text
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sheet.setFrozenRows(1);
}

// ---------------------------------------------------------------- alerts

function readSettings_() {
  const v = SpreadsheetApp.getActive().getSheetByName('Settings').getRange('B2:B6').getValues();
  return { target: Number(v[0][0]), fall: Number(v[1][0]), smallest: Number(v[2][0]),
    email: String(v[3][0]).trim(), lastAlerted: String(v[4][0]) };
}

/** Works out the message from the Data tab. Returns null when there is no data. */
function buildAlert_(rows, settings) {
  const months = [...new Set(rows.map(r => String(r[0])))].sort();
  if (!months.length) return null;
  const now = months[months.length - 1], before = months[months.length - 2];
  const earlier = new Map(rows.filter(r => String(r[0]) === before).map(r => [r[1], r[10]]));
  const trusts = rows.filter(r => String(r[0]) === now && r[4] >= settings.smallest && r[10] !== '')
    .map(r => ({ name: r[3], share: r[10],
      change: earlier.has(r[1]) && earlier.get(r[1]) !== '' ? r[10] - earlier.get(r[1]) : null }));
  const falling = trusts.filter(t => t.share < settings.target && t.change !== null && t.change <= -settings.fall)
    .sort((a, b) => a.change - b.change);
  const pct = x => (x * 100).toFixed(1) + '%';
  const list = falling.slice(0, 15).map(t =>
    t.name + ': ' + pct(t.share) + ', down ' + Math.abs(t.change * 100).toFixed(1) + ' points');
  const body = [
    trusts.filter(t => t.share >= settings.target).length + ' of ' + trusts.length +
      ' trusts with a major A&E met the ' + pct(settings.target) + ' target in ' + now + '.', '',
    falling.length + ' trusts below target fell by ' + (settings.fall * 100).toFixed(1) +
      ' points or more since ' + (before || 'the previous month') + ':',
    ...(list.length ? list : ['None']),
    ...(falling.length > 15 ? ['and ' + (falling.length - 15) + ' more in the tracker.'] : [])
  ].join('\n');
  return { month: now, falling: falling.length, subject: 'A&E tracker ' + now + ': ' + falling.length + ' trusts falling fast', body: body };
}

function sendAlert_(onlyIfNew) {
  const ss = SpreadsheetApp.getActive(), data = ss.getSheetByName('Data'), settings = readSettings_();
  if (data.getLastRow() < 2) throw new Error('Load the NHS data first.');
  const alert = buildAlert_(data.getRange(2, 1, data.getLastRow() - 1, 12).getValues(), settings);
  if (onlyIfNew && alert.month === settings.lastAlerted) return false;
  MailApp.sendEmail(settings.email, (onlyIfNew ? '' : 'TEST: ') + alert.subject, alert.body + '\n\n' + ss.getUrl());
  if (onlyIfNew) ss.getSheetByName('Settings').getRange('B6').setValue(alert.month);
  return true;
}

function sendTestAlert() {
  const ui = SpreadsheetApp.getUi();
  try {
    sendAlert_(false);
    ui.alert('Test alert sent to ' + readSettings_().email);
  } catch (e) {
    ui.alert(e.message);
  }
}

/** Runs every day, but only emails when a file for a new month appears. */
function dailyCheck() {
  if (!readFolder_().length) return;
  refresh_();
  sendAlert_(true);
}

function createDailyCheck() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'dailyCheck')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyCheck').timeBased().everyDays(1).atHour(11).create();
  SpreadsheetApp.getUi().alert('Done. The tracker will check once a day and email you when you add a new month.');
}
