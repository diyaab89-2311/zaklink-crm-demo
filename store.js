/* ZAKLINK CRM demo: the data. Everything is made up and saved only in this browser. */
const KEY = 'zaklink-demo-3';
const OWNER = 'Firas Zakout';
let ME = OWNER; /* who is looking: changed by "See the CRM as" on My account */
const DEAL_STAGES = ['New lead', 'Contacted', 'Quote sent', 'Decision', 'Won', 'Lost'];
const PROJECT_STAGES = ['Not started', 'In progress', 'Waiting on client', 'Waiting on authority', 'Completed'];
const REMIND = [90, 60, 30, 15, 5, 0];
const ROLES = ['Account Manager', 'PRO', 'Bookkeeper', 'Admin'];
const CLIENT_TYPES = ['Mainland', 'Free zone', 'Offshore', 'Individual'];
const AUTHORITIES = ['Dubai DET', 'IFZA', 'ADGM', 'Expo City Dubai', 'RAKEZ', 'DMCC', 'JAFZA Offshore', 'RAK ICC', 'ICP', 'Other'];
/* Expiry rules: company licence 1 year, Golden Visa 10 years, other visas 2 years, all from the issue date */
const TERMS = { 'Trade licence': 1, 'Establishment card': 1, 'Ejari': 1, 'Golden Visa': 10, 'Investor visa': 2, 'Employment visa': 2, 'Partner visa': 2, 'Dependant visa': 2, 'Other': 1 };
const VISAS = ['Golden Visa', 'Investor visa', 'Employment visa', 'Partner visa', 'Dependant visa'];
const SIGNINS = ['Google', 'Temporary password', 'Invite email'];

/* ---------- Dates: whole days, so nothing shifts with time zones ---------- */
const Day = {
  of(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); },
  date(n) { return new Date(n * 864e5); },
  fmt(n, year) { return this.date(n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' }); },
  long(n) { return this.date(n).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); },
  short(n) { return this.date(n).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', ''); },
  iso(n) { return this.date(n).toISOString().slice(0, 10); },
  parse(s) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? Math.floor(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5) : null; },
  addYears(n, y) { const d = this.date(n); d.setUTCFullYear(d.getUTCFullYear() + y); return Math.floor(d.getTime() / 864e5); },
  /* Month ends stay month ends: 31 Dec + 9 months = 30 Sep */
  addMonths(n, m) { const d = this.date(n), y = d.getUTCFullYear(), mo = d.getUTCMonth() + m, last = (a, b) => new Date(Date.UTC(a, b + 1, 0)).getUTCDate(), end = d.getUTCDate() === last(y, d.getUTCMonth()); return Math.floor(Date.UTC(y, mo, end ? last(y, mo) : Math.min(d.getUTCDate(), last(y, mo))) / 864e5); },
  monthEnd(n) { const d = this.date(n); return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0) / 864e5); },
  month(n) { const d = this.date(n); return d.getUTCFullYear() * 12 + d.getUTCMonth(); },
  rel(n, t) { return n === t ? 'Today' : n === t + 1 ? 'Tomorrow' : n === t - 1 ? 'Yesterday' : this.fmt(n); }
};
const money = (v) => (v || v === 0 ? Number(v).toLocaleString('en-US', Number.isInteger(Number(v)) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
/* Lower-case the first letter in the middle of a sentence, but keep names and month names. */
const low = (s) => (/^(Today|Tomorrow|Yesterday|Trade|Establishment|Residence|Insurance|[A-Z][a-z]+ (?!Visa|ID|Tax))/.test(s) && !/^(Emirates|Golden|Corporate|Ejari)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };

/* ---------- Sample data ---------- */
const AM = 'Account Manager', PRO = 'PRO', BK = 'Bookkeeper';
const PROCESSES = [
  ['Mainland Formation', [['Collect KYC: passport, photo, visa/entry stamp', AM], ['Trade name reservation (DET)', PRO], ['Initial approval', PRO], ['MOA drafting and notarisation', PRO], ['Ejari / office lease', PRO], ['External approvals (if required)', PRO], ['Pay licence fees and issue trade licence', PRO], ['Establishment card (MOHRE and GDRFA)', PRO], ['Add licence and Ejari expiry to Renewals', PRO]]],
  ['Free Zone Formation', [['Collect KYC: passport, photo, visa/entry stamp, proof of address', AM], ['Choose free zone, licence activities and package', PRO], ['Name reservation / initial approval', PRO], ['Submit application and shareholder documents', PRO], ['Pay free zone fees', PRO], ['Sign MOA / AOA and lease agreement', PRO], ['Licence issued, send to client', AM], ['Establishment card', PRO], ['Add licence expiry to Renewals', PRO]]],
  ['Golden Visa', [['Eligibility check (property / investor / professional)', AM], ['Collect passport, photo, title deed or Oqood', AM], ['Submit application (DLD / ICP)', PRO], ['Medical fitness test', PRO], ['Emirates ID biometrics', PRO], ['Golden Visa issued', PRO], ['Dependants applied', PRO], ['Add visa and Emirates ID expiry to Renewals', PRO]]],
  ['Visa Processing', [['Collect passport, photo and supporting documents', AM], ['Entry permit application', PRO], ['Change of status / entry to UAE', PRO], ['Medical fitness test', PRO], ['Emirates ID biometrics', PRO], ['Visa stamping / e-visa issued', PRO], ['Add visa and Emirates ID expiry to Renewals', PRO]]],
  ['Company Deregistration', [['Client information form', AM], ['Board resolution and notary', PRO], ['Newspaper advertisement', PRO], ['Liquidation report', PRO], ['Cancel visas and immigration card', PRO], ['Close Ejari, bank, tax registrations', PRO], ['Licence cancelled, deregistration letter', PRO]]],
  ['Renewals', [['Notify client and confirm renewal', AM], ['Send quote / invoice (Zoho Books)', AM], ['Collect updated documents', AM], ['Submit renewal', PRO], ['Renewed documents sent to client', AM], ['Update expiry date in Renewals', PRO]]],
  ['VAT/CT Registration', [['Collect licence, MOA, passports, EID, turnover evidence', AM], ['Create EmaraTax account', BK], ['Submit registration', BK], ['Respond to FTA queries', BK], ['TRN / certificate received, send to client', AM], ['Add first filing deadline to Renewals', BK]]],
  ['VAT/CT Filing', [['Collect period records', AM], ['Prepare return', BK], ['Client review and approval', AM], ['File on EmaraTax', BK], ['Payment confirmed', BK], ['Add next filing deadline to Renewals', BK]]],
  ['Bank Account Opening', [['Collect company and shareholder KYC pack', AM], ['Select bank and book appointment', AM], ['Submit application', PRO], ['Bank compliance questions answered', PRO], ['Account opened, details sent to client', AM]]],
  ['Bookkeeping', [['Collect bank statements and receipts', AM], ['Reconcile bank accounts', BK], ['Categorise transactions', BK], ['Month-end review', BK], ['Send monthly report to client', AM]]],
  ['Licence Amendment', [['Confirm changes (activity / name / visa quota)', AM], ['Name reservation if needed', PRO], ['Amend MOA', PRO], ['Pay authority fees', PRO], ['Amended licence issued, send to client', AM]]],
  ['Visa Cancellation', [['Collect original EID and NOC', AM], ['Submit cancellation', PRO], ['Cancellation paper issued, send to client', AM], ['Close renewal records', PRO]]]
];

function seed(T) {
  const db = { v: 2, as: OWNER, start: T, skip: 0, lastRun: T, seq: 100, inv: 142, clients: [], deals: [], projects: [], tasks: [], renewals: [], invoices: [], quotes: [], vendors: [], people: [], docs: [], sent: [], qt: 60, log: [], done: [], noteClosed: false, settings: { sender: 'ZAKLINK Corporate Services', email: '', copyAM: true, copyAdmin: true, copyPRO: false, stages: REMIND.map((d) => ({ d, client: true, team: true })) }, checklist: {} };
  db.team = [
    { name: ME, role: 'Admin', signin: 'Google', email: 'firas@example.com', alerts: true, status: 'Active' }, { name: 'Layla', role: AM, signin: 'Google', email: 'layla@example.com', alerts: true, status: 'Active' },
    { name: 'Imran', role: PRO, signin: 'Temporary password', email: 'imran@example.com', alerts: true, status: 'Active' }, { name: 'Maria', role: BK, signin: 'Temporary password', email: 'maria@example.com', alerts: true, status: 'Active' }];
  db.processes = PROCESSES.map((p) => ({ name: p[0], service: p[0], def: true, steps: p[1].map((s, i) => ({ title: s[0], role: s[1], day: i * 2 })) }));
  const C = (name, short, group, type, auth, manager, contact, x) => db.clients.push(Object.assign({ id: 'ZL-' + String(db.clients.length + 1).padStart(4, '0'), name, short, group, type, auth, manager, contact, email: short.toLowerCase().replace(/[^a-z0-9]+/g, '') + '@example.com', phone: '+971 50 000 00' + String(db.clients.length + 10), licence: type === 'Individual' ? '' : 'Sample-' + (1001 + db.clients.length), form: type === 'Individual' ? '' : (/(L\.L\.C S\.O\.C|FZ L\.L\.C|L\.L\.C|FZCO|LTD)$/i.exec(name) || [''])[0], address: type === 'Individual' ? '' : 'Sample address, ' + (auth === 'ADGM' ? 'Abu Dhabi' : 'Dubai'), country: 'United Arab Emirates', whatsapp: '+971 50 000 00' + String(db.clients.length + 10), notes: '', folder: '', activity: '', tx: {} }, x || {}));
  C('NORTHGATE HR CONSULTANCY L.L.C', 'Northgate HR Consultancy', 'Northgate Group', 'Mainland', 'Dubai DET', ME, 'Adam Reid', { activity: 'HR consultancy (change pending)' });
  C('MERIDIAN MANAGEMENT SERVICES - FZCO', 'Meridian Management', 'Northgate Group', 'Free zone', 'IFZA', 'Layla', 'Emma Thornton', { activity: 'Management services', notes: 'Visa quota is 3. An upgrade to 4 is quoted.' });
  C('NG HOLDINGS SPV LTD', 'NG Holdings SPV Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { activity: 'Holding company' });
  C('HARBOUR LANE 2 SPV LTD', 'Harbour Lane 2 SPV Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { activity: 'Holding company' });
  C('NG LIFTWORKS HOLDINGS LTD', 'NG Liftworks Holdings Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { activity: 'Holding company' });
  C('Brightline Marketing L.L.C S.O.C', 'Brightline Marketing', '', 'Mainland', 'Dubai DET', ME, 'Nikos Vale', { activity: 'Marketing management' });
  C('SANDCREST FZ L.L.C', 'Sandcrest FZ', '', 'Free zone', 'Expo City Dubai', ME, 'James Porter', {});
  C('ORBITAL TECH FZ L.L.C', 'Orbital Tech FZ L.L.C', 'Internal', 'Free zone', 'Expo City Dubai', ME, ME, { activity: 'Software' });
  C('Haddad Family', 'Haddad Family', '', 'Individual', 'ICP', 'Layla', 'Lina Haddad', {});
  C('Karim Nassar', 'Karim Nassar', '', 'Individual', 'ICP', 'Layla', 'Karim Nassar', {});

  const D = (name, service, stage, value, source, step, due, owner, clientId, about) => db.deals.push({ id: 'D' + (db.deals.length + 1), name, service, stage, value, source, step, due: T + due, owner, clientId: clientId || '', about: about || '', phone: '', email: '', wonOn: stage === 4 ? T + due : null, log: [{ day: T + Math.min(due, 0) - 6, text: 'Lead added from ' + source }] });
  D('Daniel', 'Mainland business services', 0, 0, 'Website', 'First call', 0, ME);
  D('Hana', 'Business services', 0, 0, 'WhatsApp', 'First call', 1, 'Layla');
  D('Oliver Grant', 'Free zone company + visa routes', 1, 0, 'Referral', 'Send comparison', 0, ME);
  D('Sami Rahal', 'Hydration drinks company + family visa', 1, 0, 'GoHighLevel', 'Confirm activities', 3, ME);
  D('Omar', 'Mainland formation: tiles trading', 2, 20550, 'GoHighLevel', 'Follow up', 1, ME);
  D('Tom & Sarah', 'Golden Visa (property) + 2 dependants', 2, 22785, 'Referral', 'Follow up', 4, ME);
  D('Faisal', 'Mainland formation: juice and soft drinks', 2, 17080, 'GoHighLevel', 'Follow up', 5, 'Layla');
  D('Marcus Webb Family', 'Dependant Golden Visas', 2, 14305, 'Referral', 'Follow up', 7, 'Layla');
  D('Leena', 'Investor visa (property based)', 2, 13950, 'WhatsApp', 'Follow up', 8, ME);
  D('Kestrel Consulting', '3 companies + visas + bookkeeping', 2, 0, 'Referral', 'Price the quote', 2, ME);
  D('Northgate HR Consultancy', 'De-registration', 3, 9869, 'Existing client', 'Renew or close?', 2, ME, 'ZL-0001');
  D('Meridian Management', 'Licence upgrade to 4 visas', 3, 8345, 'Existing client', 'Awaiting go-ahead', 9, 'Layla', 'ZL-0002');
  D('Brightline Marketing', 'Establishment card + investor visa', 4, 4895, 'Existing client', 'Won', -5, ME, 'ZL-0006');
  D('Haddad Family', 'Dependant Golden Visas', 4, 14305, 'Referral', 'Won', -9, 'Layla', 'ZL-0009');

  const P = (clientId, title, process, stage, done, fee, due, cost) => {
    const c = db.clients.find((x) => x.id === clientId), p = { id: 'P' + (db.projects.length + 1), clientId, title, process, stage, fee, started: T + due - done * 2 };
    db.projects.push(p);
    if (cost) db.vendors.push({ id: 'V' + (db.vendors.length + 1), projectId: p.id, vendor: 'Sample Vendor LLC', amount: cost, ok: true });
    db.processes.find((x) => x.name === process).steps.forEach((s, i) => db.tasks.push({ id: 'T' + (++db.seq), projectId: p.id, clientId, title: s.title, role: s.role, who: s.role === AM ? c.manager : s.role === PRO ? 'Imran' : 'Maria', order: i, due: T + due + (i - done) * 2, done: i < done, doneOn: i < done ? T + due + (i - done) * 2 : null }));
  };
  P('ZL-0001', 'Licence renewal + change of activity and name', 'Renewals', 1, 0, 29500, -3, 24360.5);
  P('ZL-0006', 'Establishment card + investor visa (fast-track)', 'Visa Processing', 1, 2, 4895, 2, 3600);
  P('ZL-0009', 'Dependant Golden Visas: Lina, Maya, Zara', 'Golden Visa', 1, 2, 14305, 0, 11200);
  P('ZL-0002', 'Employee visas: Daniel and Emma Thornton', 'Visa Processing', 2, 0, 17820.5, 3, 14100);
  P('ZL-0007', 'Investor visa: James Porter', 'Visa Processing', 2, 0, 0, -1);
  P('ZL-0010', 'Golden Visa: property investor', 'Golden Visa', 4, 8, 11328, -20, 9000);
  P('ZL-0006', 'Mainland formation: marketing management', 'Mainland Formation', 4, 9, 16550, -60, 13200);
  P('ZL-0002', 'Licence upgrade to 3 visas', 'Licence Amendment', 4, 5, 18279, -40, 14800);
  P('ZL-0001', 'Investor visa cancellation', 'Visa Cancellation', 4, 4, 1180, -30, 590);
  const K = (clientId, title, role, who, due) => db.tasks.push({ id: 'T' + (++db.seq), projectId: '', clientId, title, role, who, order: 0, due: T + due, done: false, doneOn: null });
  K('ZL-0006', 'Get the signed office lease', AM, ME, 0);
  K('ZL-0001', 'Agree: renew the licence or close the company', AM, ME, 2);
  K('ZL-0009', 'Confirm the family\'s visa expiry dates', AM, ME, 9);
  K('ZL-0001', 'Check the Corporate Tax return was filed', BK, 'Maria', 9);

  const R = (clientId, item, due, years) => db.renewals.push({ id: 'R' + (db.renewals.length + 1), clientId, item, expires: T + due, years, alerts: !/ADGM/.test(item) });
  R('ZL-0001', 'Trade licence', -19, 1); R('ZL-0001', 'Ejari', -17, 1); R('ZL-0001', 'Establishment card', 22, 1);
  R('ZL-0003', 'Trade licence (ADGM)', 64, 1); R('ZL-0004', 'Trade licence (ADGM)', 71, 1); R('ZL-0002', 'Trade licence', 149, 1); R('ZL-0005', 'Trade licence (ADGM)', 196, 1);
  R('ZL-0006', 'Trade licence', 303, 1); R('ZL-0008', 'Trade licence', 331, 1); R('ZL-0007', 'Trade licence', 332, 1); 
  /* People: contacts, visas and Emirates IDs. Each visa date is also a renewal. */
  const H = (clientId, name, rel, visa, left, eid) => {
    const p = { id: 'H' + (db.people.length + 1), clientId, name, rel, visa, issued: null, eid: eid || '', email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', phone: '', nat: '', file: '', uid: '', eidExp: null };
    db.people.push(p);
    if (left != null) { p.nat = 'Australian'; p.file = 'Sample-201/' + (db.people.length); p.uid = 'Sample-UID-' + db.people.length; p.issued = Day.addYears(T + left + 1, -TERMS[visa]); db.renewals.push({ id: 'R' + (db.renewals.length + 1), clientId, personId: p.id, item: visa + ' + Emirates ID', expires: T + left, years: TERMS[visa], alerts: true }); }
  };
  H('ZL-0010', 'Karim Nassar', 'Investor', 'Golden Visa', 3599, '784-0000-0000001-0'); H('ZL-0002', 'Adam Reid', 'Employee', 'Employment visa', 642, '784-0000-0000002-0');
  H('ZL-0001', 'Adam Reid', 'Owner', '', null); H('ZL-0002', 'Daniel Thornton', 'Employee', 'Employment visa', null); H('ZL-0002', 'Emma Thornton', 'Employee', 'Employment visa', null);
  H('ZL-0006', 'Nikos Vale', 'Owner', 'Investor visa', null); H('ZL-0007', 'James Porter', 'Owner', 'Investor visa', null);
  H('ZL-0009', 'Lina Haddad', 'Dependant', 'Golden Visa', null); H('ZL-0009', 'Maya Haddad', 'Dependant', 'Golden Visa', null); H('ZL-0009', 'Zara Haddad', 'Dependant', 'Golden Visa', null);

  /* Tax: the next Corporate Tax and VAT deadlines are kept as renewals */
  const X = (clientId, tx) => { const c = db.clients.find((x) => x.id === clientId); c.tx = tx; taxDates(db, c); };
  const y = Day.date(T).getUTCFullYear(), yEnd = Math.floor(Date.UTC(y, 11, 31) / 864e5), qEnd = Day.monthEnd(Day.addMonths(Math.floor(Date.UTC(y, Math.floor(Day.date(T).getUTCMonth() / 3) * 3 + 2, 1) / 864e5), 0));
  X('ZL-0002', { inc: T - 220, fyEnd: yEnd, ct: 'Yes', ctn: 'Sample-CT-0001', ctFrom: T - 220, vat: 'Yes', vatn: 'Sample-VAT-0001', vatFrom: T - 190, vatEvery: 3, vatEnd: qEnd });
  X('ZL-0008', { inc: T - 34, fyEnd: firstYearEnd(T - 34, 11), ct: 'Yes', ctn: 'Sample-CT-0002', ctFrom: T - 34, vat: 'No', vatn: '', vatEnd: null });

  const I = (no, clientId, what, amount, day, paid, projectId) => db.invoices.push({ id: 'INV-' + String(no).padStart(6, '0'), clientId, projectId: projectId || '', what, amount, day: T + day, paid });
  I(118, 'ZL-0001', 'Investor visa cancellation', 1180, -30, true); I(121, 'ZL-0001', 'Family visa cancellations', 2360, -26, true);
  I(130, 'ZL-0010', 'Golden Visa: property investor', 11328, -22, true); I(135, 'ZL-0002', 'Employee visas', 17820.5, -14, true);
  I(139, 'ZL-0001', 'Licence renewal, first payment', 7555, -1, false, 'P1'); I(141, 'ZL-0009', 'Dependant Golden Visas', 14305, -9, true);
  I(142, 'ZL-0006', 'Establishment card + investor visa', 4895, -5, false, 'P2');

  const V = (d) => db.quotes.push({ id: 'QT-' + String(++db.qt).padStart(6, '0'), clientId: d.clientId, dealId: d.id, projectId: '', what: d.service, amount: d.value, day: T - 6, status: d.stage === 4 ? 'Accepted' : 'Sent' });
  db.deals.filter((d) => d.value).forEach(V);
  const F = (clientId, name, kind, day) => db.docs.push({ id: 'F' + (db.docs.length + 1), clientId, name, kind, who: 'Layla', day: T + day });
  F('ZL-0001', 'Trade licence.pdf', 'Trade licence', -340); F('ZL-0001', 'Ejari.pdf', 'Ejari', -340); F('ZL-0006', 'Trade licence.pdf', 'Trade licence', -60); F('ZL-0010', 'Emirates ID.pdf', 'Emirates ID', -22); F('ZL-0010', 'Title deed.pdf', 'Title deed', -50);
  /* Reminders that already went out before the demo starts */
  db.renewals.forEach((r) => REMIND.forEach((s) => { if (r.expires - s <= T) db.sent.push(sentRow(r, db.clients.find((c) => c.id === r.clientId), s, r.expires - s)); }));
  const L = (clientId, text, who, day) => db.log.push({ clientId, text, who, day: T + day, k: /^Deal won/.test(text) ? 'change' : 'work' });
  L('ZL-0001', 'Family visa cancellations (4) completed', 'Imran', -24); L('ZL-0001', 'Investor visa cancellation completed', 'Imran', -30);
  L('ZL-0006', 'Deal won: Establishment card + investor visa', ME, -5); L('ZL-0009', 'Deal won: Dependant Golden Visas', 'Layla', -9);
  L('ZL-0010', 'Golden Visa issued', 'Imran', -22); L('ZL-0002', 'Licence upgraded to 3 visas', 'Imran', -40);
  return db;
}

/* ---------- Rules ---------- */
/* First financial year end: the first year-end month at least 6 months after the company was set up (6 to 18 months) */
function firstYearEnd(inc, month) { let n = Day.monthEnd(Day.addMonths(inc, 6)); while (Day.date(n).getUTCMonth() !== month) n = Day.monthEnd(Day.addMonths(n, 1)); return n; }
/* Corporate Tax return: 9 months after the year end. VAT return: 28 days after the period end. */
function taxDates(db, c) {
  const t = c.tx || {}, set = (kind, item, expires, alerts) => {
    let r = db.renewals.find((x) => x.clientId === c.id && x.kind === kind);
    if (expires == null) { db.renewals = db.renewals.filter((x) => x !== r); return; }
    if (!r) { r = { id: 'R' + kind + c.id, clientId: c.id, kind, item, years: 0 }; db.renewals.push(r); }
    r.expires = expires; r.alerts = alerts;
  };
  set('ct', 'Corporate Tax return', t.ct !== 'No' && t.fyEnd ? Day.addMonths(t.fyEnd, 9) : null, t.ct === 'Yes');
  set('vat', 'VAT return', t.vat === 'Yes' && t.vatEnd ? t.vatEnd + 28 : null, true);
}
const sentRow = (r, c, s, day, g) => ({ day, clientId: c.id, what: r.item + (s ? ', ' + s + ' days before ' + (r.kind ? 'the deadline' : 'expiry') : ', on the day'), to: r.alerts && (!g || g.client) ? (c.contact || c.short) + (!g || g.team ? ' and the team' : '') : 'Team only', how: 'Email', status: 'Sent' });

/* ---------- Store: load, save, undo ---------- */
const S = {
  db: null, _undo: null,
  real() { return Day.of(new Date()); },
  get today() { return this.real() + this.db.skip; },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage blocked: the demo still works for this page */ }
    this.db = d && d.v === 2 ? d : seed(this.real());
    ME = this.db.as || OWNER;
    const n = this.catchUp();
    this.save();
    return n;
  },
  save() { ME = this.db.as || OWNER; try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch (e) { /* see load */ } },
  reset() { this.db = seed(this.real()); this._undo = null; this.save(); },
  act(fn) { const before = JSON.stringify(this.db); const r = fn(this.db); this._undo = before; this.save(); return r; },
  undo() { if (!this._undo) return; this.db = JSON.parse(this._undo); this._undo = null; this.save(); },
  id(p) { return p + (++this.db.seq); },

  /* Admins see everything. Staff see only clients they manage or have a task for. */
  get admin() { const m = this.db.team.find((x) => x.name === ME); return !m || m.role === 'Admin'; },
  get v() {
    const d = this.db; if (this._all || this.admin) return d;
    const mine = new Set(d.clients.filter((c) => c.manager === ME).map((c) => c.id).concat(d.tasks.filter((t) => t.who === ME && !t.done).map((t) => t.clientId)));
    const f = (l) => l.filter((x) => mine.has(x.clientId));
    return Object.assign({}, d, { clients: d.clients.filter((c) => mine.has(c.id)), deals: d.deals.filter((x) => x.owner === ME || mine.has(x.clientId)), projects: f(d.projects), tasks: f(d.tasks), renewals: f(d.renewals), invoices: f(d.invoices), quotes: f(d.quotes), people: f(d.people), docs: f(d.docs), sent: f(d.sent), log: f(d.log) });
  },
  client(id) { return this.db.clients.find((c) => c.id === id); },
  deal(id) { return this.db.deals.find((d) => d.id === id); },
  project(id) { return this.db.projects.find((p) => p.id === id); },
  cname(id) { const c = this.client(id); return c ? c.short : ''; },
  /* k: work = what was done for the client, change = who changed what */
  log(clientId, text, who, k) { this.db.log.push({ clientId, text, who: who || ME, day: this.today, k: k || 'work' }); },
  changed(clientId, text, who) { this.log(clientId, text, who, 'change'); },
  cost(pid) { return this.db.vendors.filter((x) => x.projectId === pid && x.ok).reduce((a, x) => a + x.amount, 0); },
  /* Reminder days, each with who gets it. Changed in Settings > Reminders. */
  stages() { return (this.db.settings.stages || REMIND.map((d) => ({ d, client: true, team: true }))).slice().sort((a, b) => b.d - a.d); },
  daysText() { const l = this.stages().map((x) => x.d), b = l.filter(Boolean), t = b.length > 1 ? b.slice(0, -1).join(', ') + ' and ' + b[b.length - 1] : String(b[0] || ''); return [b.length ? t + ' days before' : '', l.includes(0) ? 'on the day' : ''].filter(Boolean).join(', and '); },
  steps(pid) { return this.db.tasks.filter((t) => t.projectId === pid).sort((a, b) => a.order - b.order); },
  /* Normally only the next step of each project is shown, so lists stay short. every = all open steps. */
  openTasks(every) {
    const next = {}, d = this.v;
    d.projects.filter((p) => p.stage < 4).forEach((p) => { const t = this.steps(p.id).find((x) => !x.done); if (t) next[t.id] = 1; });
    return d.tasks.filter((t) => !t.done && (!t.projectId || (every ? (this.project(t.projectId) || {}).stage < 4 : next[t.id]))).sort((a, b) => a.due - b.due);
  },
  openDeals() { return this.v.deals.filter((d) => d.stage < 4); },
  quoted() { return this.v.deals.filter((d) => d.stage === 2 || d.stage === 3).reduce((a, d) => a + d.value, 0); },
  unpaid(cid) { return this.v.invoices.filter((i) => !i.paid && (!cid || i.clientId === cid)).reduce((a, i) => a + i.amount, 0); },
  overdue() { return this.v.renewals.filter((r) => r.expires < this.today); },
  late() { return this.openTasks().filter((t) => t.due < this.today); },
  roleWho(role, client) { if (role === AM && client && client.manager) return client.manager; const m = this.db.team.find((x) => x.role === role); return m ? m.name : ME; },

  addClient(o) {
    const top = this.db.clients.reduce((a, c) => Math.max(a, +c.id.slice(3)), 0);
    const c = Object.assign({ id: 'ZL-' + String(top + 1).padStart(4, '0'), short: o.name, group: '', type: 'Mainland', auth: '', manager: ME, contact: '', email: '', phone: '', licence: '', activity: '', form: '', address: '', country: '', whatsapp: '', notes: '', folder: '', tx: {} }, o);
    this.db.clients.push(c); this.changed(c.id, 'Client added'); return c;
  },
  /* who: { role: person } chosen for this project; otherwise the client's account manager or the first person with that role */
  addSteps(p, process, start, who) {
    const c = this.client(p.clientId), pr = this.db.processes.find((x) => x.name === process), from = this.steps(p.id).length;
    pr.steps.forEach((s, i) => this.db.tasks.push({ id: this.id('T'), projectId: p.id, clientId: p.clientId, title: s.title, role: s.role, who: (who && who[s.role]) || this.roleWho(s.role, c), order: from + i, due: start + s.day, done: false, doneOn: null }));
    return pr.steps.length;
  },
  addProject(clientId, title, process, fee, start, who) {
    const p = { id: this.id('P'), clientId, title, process, stage: 0, fee: fee || 0, started: start, fresh: true };
    this.db.projects.push(p); this.addSteps(p, process, start, who); this.changed(clientId, 'Project started: ' + title); return p;
  },
  applyProcess(ids, process, start, who) {
    ids.forEach((id) => { const p = this.project(id); this.addSteps(p, process, start, who); if (p.stage === 4) p.stage = 1; this.changed(p.clientId, process + ' process added to ' + p.title); });
  },
  defaultFor(service) { const l = this.db.processes; return (l.find((p) => p.service === service && p.def) || l.find((p) => p.service === service) || l[0]).name; },
  addQuote(clientId, what, amount, o) {
    const q = Object.assign({ id: 'QT-' + String(++this.db.qt).padStart(6, '0'), clientId: clientId || '', dealId: '', projectId: '', what, amount, day: this.today, status: 'Sent' }, o);
    this.db.quotes.push(q); if (clientId) this.changed(clientId, 'Quote ' + q.id + ' created, AED ' + money(amount)); return q;
  },
  quoteOf(dealId) { return this.db.quotes.filter((q) => q.dealId === dealId).pop(); },
  savePerson(id, v) {
    const db = this.db; let p = db.people.find((x) => x.id === id);
    if (!p) { p = { id: this.id('H') }; db.people.push(p); }
    Object.assign(p, v);
    const sep = p.visa && p.issued != null && p.eidExp != null && p.eidExp !== Day.addYears(p.issued, TERMS[p.visa]) - 1;
    let r = db.renewals.find((x) => x.personId === p.id && !x.eid), e = db.renewals.find((x) => x.personId === p.id && x.eid);
    if (p.visa && p.issued != null) {
      if (!r) { r = { id: this.id('R'), clientId: p.clientId, personId: p.id, alerts: true }; db.renewals.push(r); }
      r.item = p.visa + (sep ? '' : ' + Emirates ID'); r.years = TERMS[p.visa]; r.expires = Day.addYears(p.issued, r.years) - 1;
    } else if (r) db.renewals = db.renewals.filter((x) => x !== r);
    /* An Emirates ID with its own expiry date gets its own renewal */
    if (p.eidExp != null && (sep || !r || !(p.visa && p.issued != null))) { if (!e) { e = { id: this.id('R'), clientId: p.clientId, personId: p.id, eid: true, item: 'Emirates ID', years: 2, alerts: true }; db.renewals.push(e); } e.expires = p.eidExp; }
    else if (e) db.renewals = db.renewals.filter((x) => x !== e);
    this.changed(p.clientId, p.name + (id ? ' updated' : ' added') + ' in People and visas'); return p;
  },
  saveTax(id, v) { const c = this.client(id); c.tx = Object.assign({}, c.tx, v); v = c.tx; if (!v.fyEnd && v.inc) v.fyEnd = firstYearEnd(v.inc, 11); taxDates(this.db, c); this.changed(id, 'Tax details updated'); return c; },
  /* Marking a renewal done creates the next one */
  renew(id) {
    const db = this.db, r = db.renewals.find((x) => x.id === id), c = this.client(r.clientId);
    if (r.kind === 'ct') { (c.tx.filed = c.tx.filed || []).push({ end: c.tx.fyEnd, on: this.today }); c.tx.fyEnd = Day.addMonths(c.tx.fyEnd, 12); taxDates(db, c); }
    else if (r.kind === 'vat') { c.tx.vatEnd = Day.addMonths(c.tx.vatEnd, +c.tx.vatEvery || 3); taxDates(db, c); }
    else { do { r.expires = Day.addYears(r.expires, r.years); } while (r.expires < this.today); const p = r.personId && db.people.find((x) => x.id === r.personId); if (p && r.eid) p.eidExp = r.expires; else if (p) p.issued = Day.addYears(r.expires + 1, -r.years); }
    this.changed(c.id, r.item + (r.kind ? ' filed, next one due ' : ' renewed until ') + Day.fmt(r.expires, true)); return r;
  },
  addInvoice(clientId, what, amount, projectId) {
    const i = { id: 'INV-' + String(++this.db.inv).padStart(6, '0'), clientId, projectId: projectId || '', what, amount, day: this.today, paid: false, fresh: true };
    this.db.invoices.push(i); this.changed(clientId, 'Invoice ' + i.id + ' created, AED ' + money(amount)); return i;
  },
  /* Returns a short sentence about what happens next. */
  finish(id) {
    const t = this.db.tasks.find((x) => x.id === id); if (!t || t.done) return '';
    t.done = true; t.doneOn = this.today; this.log(t.clientId, 'Done: ' + t.title, t.who);
    const p = t.projectId && this.project(t.projectId); if (!p) return 'Task done.';
    const next = this.steps(p.id).find((x) => !x.done);
    if (!next) { p.stage = 4; this.changed(p.clientId, 'Project completed: ' + p.title); return 'Last step done. The project is now completed.'; }
    if (p.stage === 0) p.stage = 1;
    if (next.due <= this.today) next.due = this.today + 2;
    return 'Done. Next step: ' + next.title + ' (' + next.who + ').';
  },
  guess(service) {
    const s = service.toLowerCase(), has = (re) => re.test(s), exact = this.db.processes.find((p) => p.name.toLowerCase() === s);
    if (exact) return exact.name;
    const n = has(/golden/) ? 'Golden Visa' : has(/de-?reg|clos/) ? 'Company Deregistration' : has(/cancel/) ? 'Visa Cancellation' : has(/free zone/) ? 'Free Zone Formation' : has(/upgrade|amend|change/) ? 'Licence Amendment' : has(/renew/) ? 'Renewals' : has(/formation|compan|mainland/) ? 'Mainland Formation' : has(/visa|establishment/) ? 'Visa Processing' : has(/vat|tax/) ? 'VAT/CT Registration' : has(/book/) ? 'Bookkeeping' : has(/bank/) ? 'Bank Account Opening' : 'Mainland Formation';
    return this.db.processes.some((p) => p.name === n) ? n : this.db.processes[0].name;
  },
  win(dealId, o) {
    const d = this.deal(dealId);
    const c = d.clientId ? this.client(d.clientId) : this.addClient({ name: d.name, type: o.type, auth: o.type === 'Individual' ? 'ICP' : o.type === 'Mainland' ? 'Dubai DET' : '', manager: d.owner, contact: d.name, email: d.email, phone: d.phone });
    d.clientId = c.id; d.stage = 4; d.wonOn = this.today; d.value = o.value; d.step = 'Won'; d.log.push({ day: this.today, text: 'Won' });
    this.changed(c.id, 'Deal won: ' + d.service, d.owner); this.db.quotes.forEach((q) => { if (q.dealId === d.id) { q.clientId = c.id; q.status = 'Accepted'; } });
    const p = this.addProject(c.id, d.service, o.process, o.value, this.today, o.who);
    const i = o.value > 0 ? this.addInvoice(c.id, d.service, o.value, p.id) : null;
    return { c, p, i };
  },
  moveDeal(id, stage) {
    const d = this.deal(id); d.stage = stage; d.log.push({ day: this.today, text: 'Moved to ' + DEAL_STAGES[stage] });
    const next = { 1: ['Send information', 2], 2: d.value ? ['Follow up', 3] : ['Price the quote', 1], 3: ['Get the decision', 3] }[stage];
    if (next) { d.step = next[0]; d.due = this.today + next[1]; }
    if (stage === 5) { d.step = 'Lost'; this.db.quotes.forEach((q) => { if (q.dealId === id) q.status = 'Declined'; }); }
  },
  moveProject(id, stage) {
    const p = this.project(id); p.stage = stage;
    if (stage === 4) this.steps(id).forEach((t) => { if (!t.done) { t.done = true; t.doneOn = this.today; } });
    this.changed(p.clientId, p.title + ': ' + PROJECT_STAGES[stage]);
  },

  /* ---------- What the CRM does on its own ---------- */
  jobs(day) {
    const out = [], db = this.db;
    db.renewals.forEach((r) => {
      const left = r.expires - day, c = this.client(r.clientId);
      const g = this.stages().find((x) => x.d === left), cl = g && g.client && r.alerts; if (!g || !c || (!cl && !g.team)) return;
      const when = left ? left + '-day reminder' : 'Expiry-day reminder';
      out.push({ kind: 'Reminder', day, clientId: c.id, sent: sentRow(r, c, left, day, g), what: when + (cl ? ' to ' + c.short : ' to your team about ' + c.short) + ': ' + low(r.item) + ' expires ' + Day.fmt(r.expires, true) });
    });
    db.deals.forEach((d) => { if (d.stage === 2 && d.step === 'Follow up' && d.due === day) out.push({ kind: 'Email', day, sent: { day, clientId: d.clientId, what: 'Quote follow-up: ' + d.service, to: d.name, how: 'Email', status: 'Sent' }, dealId: d.id, clientId: d.clientId, what: 'Follow-up to ' + d.name + ' about the quote: ' + d.service }); });
    db.invoices.forEach((i) => { const age = day - i.day; if (!i.paid && age > 0 && age % 7 === 0) out.push({ kind: 'Zoho Books', day, sent: { day, clientId: i.clientId, what: 'Payment reminder for ' + i.id, to: this.cname(i.clientId), how: 'Zoho Books', status: 'Sent' }, clientId: i.clientId, what: 'Payment reminder for ' + i.id + ' to ' + this.cname(i.clientId) + ', AED ' + money(i.amount) }); });
    this._all = true; const open = this.openTasks(); this._all = false;
    open.forEach((t) => { if (t.due === day - 1) out.push({ kind: 'Nudge', day, clientId: t.clientId, what: t.who + ' is told a task is now late: ' + t.title + ', ' + this.cname(t.clientId) }); });
    return out;
  },
  upcoming(days) { let out = []; for (let i = 1; i <= days; i++) out = out.concat(this.jobs(this.today + i).filter((j) => j.kind !== 'Nudge')); const seen = new Set(this.v.clients.map((c) => c.id)); return this.admin ? out : out.filter((j) => seen.has(j.clientId)); },
  catchUp() {
    const made = [];
    if (this.today - this.db.lastRun > 60) this.db.lastRun = this.today - 60;
    for (let day = this.db.lastRun + 1; day <= this.today; day++) {
      this.jobs(day).forEach((j) => {
        made.push(j); this.db.done.unshift(j);
        if (j.clientId && j.sent) this.db.sent.push(j.sent);
        if (j.dealId) { const d = this.deal(j.dealId); d.log.push({ day, text: 'Follow-up email sent' }); d.step = 'Call, no reply yet'; d.due = day + 2; }
      });
      this.db.lastRun = day;
    }
    this.db.done = this.db.done.slice(0, 40);
    return made;
  },
  nextDay() { this.db.skip += 1; const m = this.catchUp(); this._undo = null; this.save(); return m; }
};
if (typeof module !== 'undefined') module.exports = { S, Day, seed, DEAL_STAGES, PROJECT_STAGES, ME };
