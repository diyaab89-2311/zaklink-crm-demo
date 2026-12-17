/* ZAKLINK CRM demo: the data. Everything is made up and saved only in this browser. */
const KEY = 'zaklink-demo-1';
const ME = 'Firas Zakout';
const DEAL_STAGES = ['New lead', 'Contacted', 'Quote sent', 'Decision', 'Won', 'Lost'];
const PROJECT_STAGES = ['Not started', 'In progress', 'Waiting on client', 'Waiting on authority', 'Completed'];
const REMIND = [90, 60, 30, 15, 5, 0];
const ROLES = ['Account Manager', 'PRO', 'Bookkeeper', 'Admin'];
const CLIENT_TYPES = ['Mainland', 'Free zone', 'Individual'];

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
  const db = { v: 1, start: T, skip: 0, lastRun: T, seq: 100, inv: 142, clients: [], deals: [], projects: [], tasks: [], renewals: [], invoices: [], log: [], done: [], noteClosed: false, settings: { sender: 'ZAKLINK Corporate Services', email: '', copyAM: true, copyAdmin: true, copyPRO: false }, checklist: {} };
  db.team = [
    { name: ME, role: 'Admin', signin: 'Google', status: 'Active' }, { name: 'Layla', role: AM, signin: 'Google', status: 'Active' },
    { name: 'Imran', role: PRO, signin: 'Email + password', status: 'Active' }, { name: 'Maria', role: BK, signin: 'Email + password', status: 'Active' }];
  db.processes = PROCESSES.map((p) => ({ name: p[0], steps: p[1].map((s, i) => ({ title: s[0], role: s[1], day: i * 2 })) }));
  const C = (name, short, group, type, auth, manager, contact, x) => db.clients.push(Object.assign({ id: 'ZL-' + String(db.clients.length + 1).padStart(4, '0'), name, short, group, type, auth, manager, contact, email: short.toLowerCase().replace(/[^a-z0-9]+/g, '') + '@example.com', phone: '+971 50 000 00' + String(db.clients.length + 10), licence: '', activity: '', tax: '', vat: '', alerts: true }, x || {}));
  C('NORTHGATE HR CONSULTANCY L.L.C', 'Northgate HR Consultancy', 'Northgate Group', 'Mainland', 'Dubai DET', ME, 'Adam Reid', { activity: 'HR consultancy (change pending)', tax: 'First return due 30 Sep 2026, confirm filed' });
  C('MERIDIAN MANAGEMENT SERVICES - FZCO', 'Meridian Management', 'Northgate Group', 'Free zone', 'IFZA', 'Layla', 'Emma Thornton', { activity: 'Management services' });
  C('NG HOLDINGS SPV LTD', 'NG Holdings SPV Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { alerts: false, activity: 'Holding company' });
  C('HARBOUR LANE 2 SPV LTD', 'Harbour Lane 2 SPV Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { alerts: false, activity: 'Holding company' });
  C('NG LIFTWORKS HOLDINGS LTD', 'NG Liftworks Holdings Ltd', 'Northgate Group', 'Free zone', 'ADGM', ME, 'Adam Reid', { alerts: false, activity: 'Holding company' });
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

  const P = (clientId, title, process, stage, done, cost, due) => {
    const c = db.clients.find((x) => x.id === clientId), p = { id: 'P' + (db.projects.length + 1), clientId, title, process, stage, cost, started: T + due - done * 2 };
    db.projects.push(p);
    db.processes.find((x) => x.name === process).steps.forEach((s, i) => db.tasks.push({ id: 'T' + (++db.seq), projectId: p.id, clientId, title: s.title, role: s.role, who: s.role === AM ? c.manager : s.role === PRO ? 'Imran' : 'Maria', order: i, due: T + due + (i - done) * 2, done: i < done, doneOn: i < done ? T + due + (i - done) * 2 : null }));
  };
  P('ZL-0001', 'Licence renewal + change of activity and name', 'Renewals', 1, 0, 24360.5, -3);
  P('ZL-0006', 'Establishment card + investor visa (fast-track)', 'Visa Processing', 1, 2, 4895, 2);
  P('ZL-0009', 'Dependant Golden Visas: Lina, Maya, Zara', 'Golden Visa', 1, 2, 14305, 0);
  P('ZL-0002', 'Employee visas: Daniel and Emma Thornton', 'Visa Processing', 2, 0, 17820.5, 3);
  P('ZL-0007', 'Investor visa: James Porter', 'Visa Processing', 2, 0, 0, -1);
  P('ZL-0010', 'Golden Visa: property investor', 'Golden Visa', 4, 8, 11328, -20);
  P('ZL-0006', 'Mainland formation: marketing management', 'Mainland Formation', 4, 9, 16550, -60);
  P('ZL-0002', 'Licence upgrade to 3 visas', 'Licence Amendment', 4, 5, 18279, -40);
  P('ZL-0001', 'Investor visa cancellation', 'Visa Cancellation', 4, 4, 590, -30);
  const K = (clientId, title, role, who, due) => db.tasks.push({ id: 'T' + (++db.seq), projectId: '', clientId, title, role, who, order: 0, due: T + due, done: false, doneOn: null });
  K('ZL-0006', 'Get the signed office lease', AM, ME, 0);
  K('ZL-0001', 'Agree: renew the licence or close the company', AM, ME, 2);
  K('ZL-0009', 'Confirm the family\'s visa expiry dates', AM, ME, 9);
  K('ZL-0001', 'Check the Corporate Tax return was filed', BK, 'Maria', 9);

  const R = (clientId, item, due, years) => db.renewals.push({ id: 'R' + (db.renewals.length + 1), clientId, item, expires: T + due, years });
  R('ZL-0001', 'Trade licence', -19, 1); R('ZL-0001', 'Ejari', -17, 1); R('ZL-0001', 'Establishment card', 22, 1);
  R('ZL-0003', 'Trade licence (ADGM)', 64, 1); R('ZL-0004', 'Trade licence (ADGM)', 71, 1); R('ZL-0002', 'Trade licence', 149, 1); R('ZL-0005', 'Trade licence (ADGM)', 196, 1);
  R('ZL-0006', 'Trade licence', 303, 1); R('ZL-0008', 'Trade licence', 331, 1); R('ZL-0007', 'Trade licence', 332, 1); R('ZL-0010', 'Golden Visa + Emirates ID', 3599, 10);

  const I = (no, clientId, what, amount, day, paid, projectId) => db.invoices.push({ id: 'INV-' + String(no).padStart(6, '0'), clientId, projectId: projectId || '', what, amount, day: T + day, paid });
  I(118, 'ZL-0001', 'Investor visa cancellation', 1180, -30, true); I(121, 'ZL-0001', 'Family visa cancellations', 2360, -26, true);
  I(130, 'ZL-0010', 'Golden Visa: property investor', 11328, -22, true); I(135, 'ZL-0002', 'Employee visas', 17820.5, -14, true);
  I(139, 'ZL-0001', 'Licence renewal, first payment', 7555, -1, false, 'P1'); I(141, 'ZL-0009', 'Dependant Golden Visas', 14305, -9, true);
  I(142, 'ZL-0006', 'Establishment card + investor visa', 4895, -5, false, 'P2');

  const L = (clientId, text, who, day) => db.log.push({ clientId, text, who, day: T + day });
  L('ZL-0001', 'Family visa cancellations (4) completed', 'Imran', -24); L('ZL-0001', 'Investor visa cancellation completed', 'Imran', -30);
  L('ZL-0006', 'Deal won: Establishment card + investor visa', ME, -5); L('ZL-0009', 'Deal won: Dependant Golden Visas', 'Layla', -9);
  L('ZL-0010', 'Golden Visa issued', 'Imran', -22); L('ZL-0002', 'Licence upgraded to 3 visas', 'Imran', -40);
  return db;
}

/* ---------- Store: load, save, undo ---------- */
const S = {
  db: null, _undo: null,
  real() { return Day.of(new Date()); },
  get today() { return this.real() + this.db.skip; },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage blocked: the demo still works for this page */ }
    this.db = d && d.v === 1 ? d : seed(this.real());
    const n = this.catchUp();
    this.save();
    return n;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch (e) { /* see load */ } },
  reset() { this.db = seed(this.real()); this._undo = null; this.save(); },
  act(fn) { const before = JSON.stringify(this.db); const r = fn(this.db); this._undo = before; this.save(); return r; },
  undo() { if (!this._undo) return; this.db = JSON.parse(this._undo); this._undo = null; this.save(); },
  id(p) { return p + (++this.db.seq); },

  client(id) { return this.db.clients.find((c) => c.id === id); },
  deal(id) { return this.db.deals.find((d) => d.id === id); },
  project(id) { return this.db.projects.find((p) => p.id === id); },
  cname(id) { const c = this.client(id); return c ? c.short : ''; },
  log(clientId, text, who) { this.db.log.push({ clientId, text, who: who || ME, day: this.today }); },
  steps(pid) { return this.db.tasks.filter((t) => t.projectId === pid).sort((a, b) => a.order - b.order); },
  /* Only the next step of each project is shown, so lists stay short. */
  openTasks() {
    const next = {};
    this.db.projects.filter((p) => p.stage < 4).forEach((p) => { const t = this.steps(p.id).find((x) => !x.done); if (t) next[t.id] = 1; });
    return this.db.tasks.filter((t) => !t.done && (!t.projectId || next[t.id])).sort((a, b) => a.due - b.due);
  },
  openDeals() { return this.db.deals.filter((d) => d.stage < 4); },
  quoted() { return this.db.deals.filter((d) => d.stage === 2 || d.stage === 3).reduce((a, d) => a + d.value, 0); },
  unpaid(cid) { return this.db.invoices.filter((i) => !i.paid && (!cid || i.clientId === cid)).reduce((a, i) => a + i.amount, 0); },
  overdue() { return this.db.renewals.filter((r) => r.expires < this.today); },
  late() { return this.openTasks().filter((t) => t.due < this.today); },
  roleWho(role, client) { if (role === AM && client && client.manager) return client.manager; const m = this.db.team.find((x) => x.role === role); return m ? m.name : ME; },

  addClient(o) {
    const top = this.db.clients.reduce((a, c) => Math.max(a, +c.id.slice(3)), 0);
    const c = Object.assign({ id: 'ZL-' + String(top + 1).padStart(4, '0'), short: o.name, group: '', type: 'Mainland', auth: '', manager: ME, contact: '', email: '', phone: '', licence: '', activity: '', tax: '', vat: '', alerts: true }, o);
    this.db.clients.push(c); this.log(c.id, 'Client added'); return c;
  },
  addProject(clientId, title, process, cost, start) {
    const c = this.client(clientId), pr = this.db.processes.find((x) => x.name === process), p = { id: this.id('P'), clientId, title, process, stage: 0, cost: cost || 0, started: start, fresh: true };
    this.db.projects.push(p);
    pr.steps.forEach((s, i) => this.db.tasks.push({ id: this.id('T'), projectId: p.id, clientId, title: s.title, role: s.role, who: this.roleWho(s.role, c), order: i, due: start + s.day, done: false, doneOn: null }));
    this.log(clientId, 'Project started: ' + title); return p;
  },
  addInvoice(clientId, what, amount, projectId) {
    const i = { id: 'INV-' + String(++this.db.inv).padStart(6, '0'), clientId, projectId: projectId || '', what, amount, day: this.today, paid: false, fresh: true };
    this.db.invoices.push(i); this.log(clientId, 'Invoice ' + i.id + ' created, AED ' + money(amount)); return i;
  },
  /* Returns a short sentence about what happens next. */
  finish(id) {
    const t = this.db.tasks.find((x) => x.id === id); if (!t || t.done) return '';
    t.done = true; t.doneOn = this.today; this.log(t.clientId, 'Done: ' + t.title, t.who);
    const p = t.projectId && this.project(t.projectId); if (!p) return 'Task done.';
    const next = this.steps(p.id).find((x) => !x.done);
    if (!next) { p.stage = 4; this.log(p.clientId, 'Project completed: ' + p.title); return 'Last step done. The project is now completed.'; }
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
    this.log(c.id, 'Deal won: ' + d.service, d.owner);
    const p = this.addProject(c.id, d.service, o.process, o.value, this.today);
    const i = o.value > 0 ? this.addInvoice(c.id, d.service, o.value, p.id) : null;
    return { c, p, i };
  },
  moveDeal(id, stage) {
    const d = this.deal(id); d.stage = stage; d.log.push({ day: this.today, text: 'Moved to ' + DEAL_STAGES[stage] });
    const next = { 1: ['Send information', 2], 2: d.value ? ['Follow up', 3] : ['Price the quote', 1], 3: ['Get the decision', 3] }[stage];
    if (next) { d.step = next[0]; d.due = this.today + next[1]; }
    if (stage === 5) d.step = 'Lost';
  },
  moveProject(id, stage) {
    const p = this.project(id); p.stage = stage;
    if (stage === 4) this.steps(id).forEach((t) => { if (!t.done) { t.done = true; t.doneOn = this.today; } });
    this.log(p.clientId, p.title + ': ' + PROJECT_STAGES[stage]);
  },

  /* ---------- What the CRM does on its own ---------- */
  jobs(day) {
    const out = [], db = this.db;
    db.renewals.forEach((r) => {
      const left = r.expires - day, c = this.client(r.clientId);
      if (!REMIND.includes(left) || !c) return;
      const when = left ? left + '-day reminder' : 'Expiry-day reminder';
      out.push({ kind: 'Reminder', day, clientId: c.id, what: when + (c.alerts ? ' to ' + c.short : ' to your team about ' + c.short) + ': ' + low(r.item) + ' expires ' + Day.fmt(r.expires, true) });
    });
    db.deals.forEach((d) => { if (d.stage === 2 && d.step === 'Follow up' && d.due === day) out.push({ kind: 'Email', day, dealId: d.id, clientId: d.clientId, what: 'Follow-up to ' + d.name + ' about the quote: ' + d.service }); });
    db.invoices.forEach((i) => { const age = day - i.day; if (!i.paid && age > 0 && age % 7 === 0) out.push({ kind: 'Zoho Books', day, clientId: i.clientId, what: 'Payment reminder for ' + i.id + ' to ' + this.cname(i.clientId) + ', AED ' + money(i.amount) }); });
    this.openTasks().forEach((t) => { if (t.due === day - 1) out.push({ kind: 'Nudge', day, clientId: t.clientId, what: t.who + ' is told a task is now late: ' + t.title + ', ' + this.cname(t.clientId) }); });
    return out;
  },
  upcoming(days) { let out = []; for (let i = 1; i <= days; i++) out = out.concat(this.jobs(this.today + i).filter((j) => j.kind !== 'Nudge')); return out; },
  catchUp() {
    const made = [];
    if (this.today - this.db.lastRun > 60) this.db.lastRun = this.today - 60;
    for (let day = this.db.lastRun + 1; day <= this.today; day++) {
      this.jobs(day).forEach((j) => {
        made.push(j); this.db.done.unshift(j);
        if (j.clientId && j.kind !== 'Nudge') this.db.log.push({ clientId: j.clientId, text: j.what, who: 'Automatic', day });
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
