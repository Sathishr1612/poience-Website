/**
 * POIENCE enquiry endpoint (Google Apps Script web app).
 *
 * What it does for every POST from the website form:
 *   1. validates the data on the server and rejects bots (honeypot, minimum fill time)
 *   2. ignores a repeated submission (same idempotency key) and returns the same reference
 *   3. writes exactly ONE row to the private Google Sheet
 *   4. creates the enquiry reference only after the row is stored
 *   5. emails ONE matching inbox (see ROUTES below: maintenance, support, owner, tenant, enquiry, info). Any inbox that is not set falls back to INFO_EMAIL
 *   6. emails an acknowledgement to the customer if they gave an email address
 *
 * Setup is in apps-script/README.md. Emails and the sheet ID are stored in Script Properties, never in the website code.
 */
var TYPES = {
  'owner-registration': 'Owner registration', 'property-assessment': 'Property assessment', 'property-management': 'Property management',
  'tenant-home': 'Tenant requirement: find a home', 'notice-period': 'Notice period', 'earn-while-you-exit': 'Earn While You Exit',
  'exit-valuation': 'Exit valuation', 'property-maintenance': 'Property maintenance', 'product-enquiry': 'Product enquiry',
  'provider-registration': 'Service provider registration', 'business-partnership': 'Business partnership', 'general-enquiry': 'General enquiry',
  'support-owner': 'Existing owner support', 'support-tenant': 'Existing tenant support'
};
var EXISTING = { 'support-owner': 1, 'support-tenant': 1 };

/* Which inbox receives which enquiry. Values are Script Property names. A request goes to exactly one inbox, never to all of them.
   If that property is empty, the enquiry goes to INFO_EMAIL instead, so nothing is lost while the other mailboxes are being created. */
var ROUTES = {
  'property-maintenance': 'MAINTENANCE_EMAIL',
  'support-owner': 'SUPPORT_EMAIL', 'support-tenant': 'SUPPORT_EMAIL',
  'owner-registration': 'OWNER_EMAIL', 'property-assessment': 'OWNER_EMAIL', 'property-management': 'OWNER_EMAIL',
  'tenant-home': 'TENANT_EMAIL', 'notice-period': 'TENANT_EMAIL', 'earn-while-you-exit': 'TENANT_EMAIL',
  'exit-valuation': 'BY_ROLE',                       // owner -> OWNER_EMAIL, tenant -> TENANT_EMAIL
  'product-enquiry': 'ENQUIRY_EMAIL', 'provider-registration': 'ENQUIRY_EMAIL', 'business-partnership': 'ENQUIRY_EMAIL', 'general-enquiry': 'ENQUIRY_EMAIL'
};
function route_(d, props) {
  var key = ROUTES[d.type] || 'INFO_EMAIL';
  if (key === 'BY_ROLE') key = (String(d.role).toLowerCase() === 'tenant') ? 'TENANT_EMAIL' : 'OWNER_EMAIL';
  return props.getProperty(key) || props.getProperty('INFO_EMAIL') || '';
}
var COLUMNS = ['Timestamp', 'Reference', 'Customer relationship', 'Customer type', 'Enquiry type', 'Full name', 'Mobile', 'Email', 'Contact method', 'Contact time',
  'Property location', 'Building', 'Property type', 'Configuration', 'Furnishing', 'Property status', 'Expected rent', 'Available from',
  'Preferred location', 'Budget', 'Move-in date', 'Parking', 'Current address', 'Move-out date', 'Owner details',
  'Maintenance category', 'Service date', 'Inspection date', 'Product category', 'Service category', 'Issue category', 'Requirement', 'Consent',
  'Enquiry status', 'Notification to', 'Notification status', 'Idempotency key', 'Page'];
var MAXLEN = { message: 1500, default: 160 };

function doGet() { return json_({ ok: true, service: 'POIENCE enquiry endpoint' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var err = validate_(d);
    if (err) return json_({ ok: false, error: err });

    var sheet = sheet_();
    ensureHeader_(sheet);
    var dupe = findKey_(sheet, d.key);
    if (dupe) return json_({ ok: true, ref: dupe, duplicate: true });

    var props = PropertiesService.getScriptProperties();
    var n = Number(props.getProperty('COUNTER') || '0') + 1;
    var ref = 'POI-' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyMMdd') + '-' + ('0000' + n).slice(-4);
    var existing = !!EXISTING[d.type];
    var to = route_(d, props);
    var row = [new Date(), ref, existing ? 'Existing customer' : 'New customer', d.role, TYPES[d.type], d.name, d.mobile, d.email, d.contact_method, d.contact_time,
      d.location, d.building, d.property_type, d.configuration, d.furnishing, d.property_status, d.expected_rent, d.available_date,
      d.pref_location, d.budget, d.movein_date, d.parking, d.current_address, d.moveout_date, d.owner_details,
      d.maint_category, d.service_date, d.inspection_date, d.product_category, d.service_category, d.issue_category, d.message, 'Yes',
      'New Enquiry', to || '(not set)', 'Pending', d.key, d.page].map(safe_);
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    props.setProperty('COUNTER', String(n));                     // counter and reference are final only after the row exists
    var rowNum = sheet.getLastRow();
    var status = notify_(d, ref, to, existing);
    sheet.getRange(rowNum, COLUMNS.indexOf('Notification status') + 1).setValue(status);
    return json_({ ok: true, ref: ref });
  } catch (ex) {
    return json_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function validate_(d) {
  if (!d || typeof d !== 'object') return 'bad request';
  if (!TYPES[d.type]) return 'bad type';
  if (d.website) return 'rejected';                                                    // honeypot
  if (Number(d.elapsed) < 2000) return 'too fast';                                      // bots fill instantly
  if (d.consent !== true) return 'consent required';
  if (!d.key || !/^[A-Za-z0-9-]{8,64}$/.test(d.key)) return 'bad key';
  if (!d.name || String(d.name).length > 120) return 'name required';
  var digits = String(d.mobile || '').replace(/\D/g, '');
  if (!/^[+0-9()\s-]+$/.test(String(d.mobile || '')) || digits.length < 10 || digits.length > 13) return 'mobile invalid';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return 'email invalid';
  if (!d.message || !String(d.message).trim()) return 'description required';
  return '';
}

/** Stops spreadsheet formula injection and trims length. Text that starts with = + - @ is stored as plain text. */
function safe_(v) {
  if (v instanceof Date) return v;
  if (v === undefined || v === null) return '';
  var s = String(v).slice(0, 1600).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function sheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName('Enquiries') || ss.insertSheet('Enquiries');
}
function ensureHeader_(sh) {
  if (sh.getLastRow() === 0) { sh.appendRow(COLUMNS); sh.setFrozenRows(1); sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold'); }
}
function findKey_(sh, key) {
  var last = sh.getLastRow(); if (last < 2) return '';
  var col = COLUMNS.indexOf('Idempotency key') + 1;
  var keys = sh.getRange(2, col, last - 1, 1).getValues();
  for (var i = keys.length - 1; i >= 0; i--) if (keys[i][0] === key) return sh.getRange(i + 2, COLUMNS.indexOf('Reference') + 1).getValue();
  return '';
}

function notify_(d, ref, to, existing) {
  var out = [];
  var name = String(d.name).replace(/[\r\n]+/g, ' ').slice(0, 80);
  var lines = ['Reference: ' + ref, 'Type: ' + TYPES[d.type], 'Customer: ' + (existing ? 'Existing' : 'New') + ' ' + d.role, 'Name: ' + name, 'Mobile: ' + d.mobile,
    'Email: ' + (d.email || '-'), 'Preferred contact: ' + (d.contact_method || '-') + ' ' + (d.contact_time || ''), '', 'Details:'];
  ['location', 'building', 'property_type', 'configuration', 'furnishing', 'property_status', 'expected_rent', 'available_date', 'pref_location', 'budget', 'movein_date', 'parking',
    'current_address', 'moveout_date', 'owner_details', 'maint_category', 'service_date', 'inspection_date', 'product_category', 'service_category', 'issue_category'].forEach(function (k) {
    if (d[k]) lines.push(k.replace(/_/g, ' ') + ': ' + d[k]);
  });
  lines.push('', 'Requirement:', d.message);
  try {
    if (!to) { out.push('Team email not set'); }
    else {
      var opts = { name: 'POIENCE website' };
      if (d.email) opts.replyTo = d.email;
      MailApp.sendEmail(to, '[' + ref + '] ' + TYPES[d.type] + ' - ' + name, lines.join('\n'), opts);
      out.push('Team emailed');
    }
  } catch (e1) { out.push('Team email failed'); }
  if (d.email) {
    try {
      MailApp.sendEmail(d.email, 'POIENCE: we have received your enquiry (' + ref + ')',
        'Hello ' + name + ',\n\nThank you for contacting POIENCE. Your reference number is ' + ref + '.\n' +
        'Our team will review your requirement and contact you with the next steps.\n\nPOIENCE Private Limited\nYour Property. Every Need. One Place.',
        { name: 'POIENCE' });
      out.push('Customer acknowledged');
    } catch (e2) { out.push('Customer email failed'); }
  }
  return out.join('; ');
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor to check configuration (sends nothing). */
function checkSetup() {
  var p = PropertiesService.getScriptProperties();
  ['INFO_EMAIL', 'SUPPORT_EMAIL', 'MAINTENANCE_EMAIL', 'ENQUIRY_EMAIL', 'OWNER_EMAIL', 'TENANT_EMAIL'].forEach(function (k) {
    Logger.log(k + ': ' + (p.getProperty(k) || (k === 'INFO_EMAIL' ? 'NOT SET (required)' : 'not set (falls back to INFO_EMAIL)')));
  });
  Logger.log('SHEET_ID: ' + (p.getProperty('SHEET_ID') || '(using the sheet this script is attached to)'));
}
