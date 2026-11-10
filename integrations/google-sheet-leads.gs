/**
 * RWD website leads → Google Sheet.
 *
 * Every form on rwd.in posts to /api/lead/, and that endpoint POSTs each lead
 * here as JSON (the LEAD_WEBHOOK_URL sink). This script appends it as one row.
 *
 * SETUP (once, by whoever owns the sheet)
 *   1. Create a Google Sheet. Extensions → Apps Script. Replace the editor's
 *      contents with this file. Save.
 *   2. Project Settings (gear) → Script properties → Add property:
 *        LEAD_KEY = <a long random string>
 *   3. Run `setup` once from the editor (pick it in the function dropdown,
 *      press Run, accept the permission prompt). It creates the Leads tab.
 *   4. Deploy → New deployment → type "Web app".
 *        Execute as: Me      Who has access: Anyone
 *      Copy the Web app URL (ends in /exec).
 *   5. In Vercel → Project → Settings → Environment Variables, set
 *        LEAD_WEBHOOK_URL = <that URL>?key=<the same LEAD_KEY>
 *      for Production, then redeploy.
 *
 * "Anyone" only means the URL accepts posts; it does not expose the sheet.
 * Posts without the right key are refused. The sheet itself is private to
 * its owner and whoever they share it with.
 *
 * After editing this script later: Deploy → Manage deployments → edit the
 * existing deployment → Version: New version. That keeps the same URL.
 */

var SHEET = 'Leads';

/* Fixed columns first, so sales can sort and filter on them. Anything a form
   sends that is not listed here goes into "Other details", so a new form
   field never gets lost and never needs this script changed. Status and
   Notes are for the sales team to fill in by hand. */
var COLUMNS = [
  ['receivedAt', 'Received (IST)'],
  ['label',      'Form'],
  ['name',       'Name'],
  ['phone',      'Phone'],
  ['email',      'Email'],
  ['project',    'Project'],
  ['date',       'Visit date'],
  ['time',       'Visit time'],
  ['message',    'Message'],
  ['_other',     'Other details'],
  ['page',       'Page'],
  ['_status',    'Status'],
  ['_notes',     'Notes'],
];

var SKIP = { name: 1, phone: 1, email: 1, project: 1, date: 1, time: 1, message: 1, page: 1 };

/* Any crash must still answer {ok:false}. Left alone, Apps Script answers a
   crash with an HTML error page and status 200, which the website would read
   as delivered, and the lead would be lost without anyone knowing. */
function doPost(e) {
  try {
    return handle(e);
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function handle(e) {
  var key = PropertiesService.getScriptProperties().getProperty('LEAD_KEY');
  if (!key || !e || !e.parameter || e.parameter.key !== key) {
    return reply({ ok: false, error: 'unauthorised' });
  }

  var lead;
  try {
    lead = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: 'bad json' });
  }
  var f = lead.fields || {};

  var other = Object.keys(f)
    .filter(function (k) { return !SKIP[k]; })
    .map(function (k) { return k.replace(/_/g, ' ') + ': ' + f[k]; })
    .join('\n');

  var row = COLUMNS.map(function (c) {
    switch (c[0]) {
      case 'receivedAt':
        return Utilities.formatDate(new Date(lead.receivedAt || Date.now()), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
      case 'label': return safe(lead.label || lead.route || '');
      case 'page':  return safe(lead.page || f.page || '');
      case '_other': return safe(other);
      case '_status': return 'New';
      case '_notes': return '';
      default: return safe(f[c[0]] || '');
    }
  });

  /* Two leads arriving together must not land on the same row. */
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet().appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true });
}

/* A value starting with = + - @ would be run as a formula (and a phone
   number like +91… would be turned into a number). The leading apostrophe
   keeps it plain text and is not shown in the cell. */
function safe(v) {
  v = String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET) || setup();
}

/* Run once from the editor. Safe to run again: it only adds what is missing. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLUMNS.map(function (c) { return c[1]; }));
  }
  var head = sh.getRange(1, 1, 1, COLUMNS.length);
  head.setFontWeight('bold').setBackground('#100F0E').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.getRange('C:E').setNumberFormat('@');
  sh.getRange('I:J').setWrap(true);
  sh.setColumnWidth(9, 280);
  sh.setColumnWidth(10, 260);

  var statusCol = COLUMNS.length - 1;
  sh.getRange(2, statusCol, sh.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(['New', 'Called', 'Visit booked', 'Follow up', 'Closed', 'Not interested'], true)
      .setAllowInvalid(true)
      .build()
  );
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), COLUMNS.length).createFilter();
  return sh;
}

/* Run from the editor to check the sheet side without the website. */
function testRow() {
  var key = PropertiesService.getScriptProperties().getProperty('LEAD_KEY');
  var res = doPost({
    parameter: { key: key },
    postData: { contents: JSON.stringify({
      route: 'visit', label: 'Site visit request (TEST)',
      receivedAt: new Date().toISOString(), page: '/projects/test/',
      fields: { name: 'Test Lead', phone: '+91 90000 00000', project: 'Test', date: '2026-11-10', callback: 'Evening' },
    }) },
  });
  Logger.log(res.getContent());
}
