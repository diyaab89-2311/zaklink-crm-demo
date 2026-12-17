/* ZAKLINK CRM demo: connects every page, form and panel to the saved demo data. */
const E = (v) => ZK.esc(v);
const Q = new URLSearchParams(location.search);
const clientHref = (id) => 'client.html?id=' + encodeURIComponent(id || '');

/* Run a change, redraw the page and any open panel, offer Undo. */
function act(fn, msg) {
  const out = S.act(fn), text = typeof msg === 'function' ? msg(out) : msg;
  refresh(); UI.hush(); if (text) UI.toast(text, () => { S.undo(); refresh(); });
  return out;
}
function refresh() { ZK.render(); if (UI.redraw) UI.redraw(); }

const staff = () => S.db.team.filter((m) => m.status !== 'No access');
const team = () => staff().map((m) => [m.name, m.name + (m.name === ME ? '' : ' (' + m.role + ')')]);
const clientOpts = () => S.v.clients.map((c) => [c.id, c.short]);
const procOpts = () => S.db.processes.map((p) => p.name);
const dayField = (k, label, val) => ({ k, label, type: 'date', val: Day.iso(val), req: true });
const dayOf = (s) => { const d = Day.parse(s); return d == null ? S.today : d; };
const tone = (due) => (due < S.today ? 'red' : due === S.today ? 'amber' : 'grey');
const dueText = (due) => (due < S.today ? 'Late ' + (S.today - due) + 'd' : Day.rel(due, S.today));
const left = (r) => { const n = r.expires - S.today; return { n, text: n < 0 ? 'Overdue ' + -n + 'd' : n === 0 ? 'Today' : n + (n === 1 ? ' day' : ' days'), tone: n < 0 ? 'red' : n <= 30 ? 'amber' : 'grey' }; };
const here = () => (ZK.page === 'Client' && S.client(Q.get('id')) ? Q.get('id') : '');
const row = (title, sub, right, attrs, t) => '<li class="zk-row"' + (attrs || '') + '><div><strong>' + E(title) + '</strong>' + (sub ? '<span>' + E(sub) + '</span>' : '') + '</div>' + (right ? '<em class="' + (t || '') + '">' + E(right) + '</em>' : '') + '</li>';

/* ---------- Notifications ---------- */
function NOTES() {
  const out = [], od = S.overdue(), lt = S.late(), un = S.v.invoices.filter((i) => !i.paid);
  const names = (l) => [...new Set(l.map((x) => S.cname(x.clientId)))].slice(0, 3).join(', ');
  if (od.length) out.push([od.length + (od.length === 1 ? ' renewal' : ' renewals') + ' overdue', names(od), 'renewals.html', 'Open renewals']);
  if (lt.length) out.push([lt.length + (lt.length === 1 ? ' task is late' : ' tasks are late'), names(lt), 'tasks.html', 'Open tasks']);
  if (un.length) out.push([un.length + (un.length === 1 ? ' invoice' : ' invoices') + ' unpaid, AED ' + money(S.unpaid()), names(un), clientHref(un[0].clientId), 'Open client']);
  return out;
}

/* One person for each role a process uses */
const roleFields = () => ROLES.map((role, i) => ({ k: 'r' + i, label: role, type: 'select', opts: [['', role === AM ? 'Client\'s account manager' : 'First ' + role]].concat(team()) }));
const roleMap = (v) => { const o = {}; ROLES.forEach((role, i) => { if (v['r' + i]) o[role] = v['r' + i]; }); return o; };
function syncRoles(m, cur) { const run = () => { const p = S.db.processes.find((x) => x.name === cur()), used = new Set(p ? p.steps.map((x) => x.role) : []); ROLES.forEach((role, i) => { m.querySelector('[for="zk-f-r' + i + '"]').hidden = !used.has(role); }); }; ['process', 'service'].forEach((k) => { const el = m.querySelector('#zk-f-' + k); if (el) el.addEventListener('change', run); }); run(); }

/* ---------- Forms ---------- */
const FORMS = {
  lead: () => UI.form('New lead', [
    { k: 'name', label: 'Name', ph: 'Person or company', req: true }, { k: 'service', label: 'Interested in', type: 'select', opts: procOpts() },
    { k: 'source', label: 'Source', type: 'select', opts: ['WhatsApp', 'Website', 'Referral', 'GoHighLevel', 'Walk-in', 'Other'] }, { k: 'phone', label: 'Phone', type: 'tel', ph: '+971' },
    { k: 'email', label: 'Email', type: 'email', ph: 'name@company.com' }, { k: 'owner', label: 'Owner', type: 'select', opts: team() },
    { k: 'step', label: 'Next step', val: 'First call', req: true }, dayField('due', 'Next step date', S.today)
  ], 'Add lead', (v) => act((db) => { db.deals.push({ id: S.id('D'), name: v.name, service: v.service, stage: 0, value: 0, source: v.source, step: v.step, due: dayOf(v.due), owner: v.owner, clientId: '', about: '', phone: v.phone, email: v.email, wonOn: null, log: [{ day: S.today, text: 'Lead added from ' + v.source }] }); }, v.name + ' added to Sales.')),
  client: () => UI.form('New client', [
    { k: 'name', label: 'Company or person name', req: true }, { k: 'type', label: 'Type', type: 'select', opts: CLIENT_TYPES },
    { k: 'auth', label: 'Authority', type: 'select', opts: AUTHORITIES }, { k: 'contact', label: 'Main contact', ph: 'Full name' },
    { k: 'email', label: 'Email', type: 'email', ph: 'name@company.com' }, { k: 'phone', label: 'Phone', type: 'tel', ph: '+971' }, { k: 'manager', label: 'Account manager', type: 'select', opts: team(), val: ME }, { k: 'licence', label: 'Licence no.' }, { k: 'issued', label: 'Licence issue date', type: 'date' }
  ], 'Create client', (v) => act((db) => { const day = Day.parse(v.issued); delete v.issued; const c = S.addClient(v); if (day != null) db.renewals.push({ id: S.id('R'), clientId: c.id, item: 'Trade licence', expires: Day.addYears(day, 1) - 1, years: 1, alerts: true }); return c; }, (c) => c.short + ' created as ' + c.id + '.'), 'With a licence issue date, the expiry (1 year) and its reminders are set for you.'),
  editClient: (id) => { const c = S.client(id); UI.form('Edit details', [
    { k: 'name', label: 'Name', val: c.name, req: true }, { k: 'type', label: 'Type', type: 'select', opts: CLIENT_TYPES, val: c.type }, { k: 'auth', label: 'Authority or free zone', type: 'select', opts: AUTHORITIES, val: c.auth }, { k: 'group', label: 'Group', val: c.group },
    { k: 'form', label: 'Legal form', val: c.form, ph: 'e.g. L.L.C or FZCO' }, { k: 'licence', label: 'Licence no.', val: c.licence }, { k: 'activity', label: 'Activity', val: c.activity }, { k: 'address', label: 'Address', val: c.address }, { k: 'manager', label: 'Account manager', type: 'select', opts: team(), val: c.manager },
    { k: 'contact', label: 'Main contact', val: c.contact }, { k: 'email', label: 'Email', type: 'email', val: c.email }, { k: 'phone', label: 'Phone', type: 'tel', val: c.phone }, { k: 'whatsapp', label: 'WhatsApp', type: 'tel', val: c.whatsapp }, { k: 'country', label: 'Country', val: c.country }, { k: 'folder', label: 'Google Drive folder', type: 'url', val: c.folder, ph: 'https://' }, { k: 'notes', label: 'Notes', type: 'textarea', val: c.notes }
  ], 'Save', (v) => act(() => { const was = Object.keys(v).filter((k) => v[k] !== (c[k] || '')); if (v.name !== c.name) v.short = v.name; Object.assign(S.client(id), v); if (was.length) S.changed(id, 'Details changed: ' + was.map((k) => ({ auth: 'authority', licence: 'licence no.', manager: 'account manager', form: 'legal form', folder: 'Drive folder' }[k] || k)).join(', ')); }, 'Details saved.')); },
  tax: (id) => { const t = S.client(id).tx || {}, yn = [['', 'Not confirmed'], 'Yes', 'No'], d = (k, label, v) => ({ k, label, type: 'date', val: v ? Day.iso(v) : '' }); UI.form('Tax details', [
    d('inc', 'Company set up on', t.inc), d('fyEnd', 'Financial year end', t.fyEnd), { k: 'ct', label: 'Registered for Corporate Tax', type: 'select', opts: yn, val: t.ct }, { k: 'ctn', label: 'Corporate Tax number', val: t.ctn }, d('ctFrom', 'Corporate Tax effective from', t.ctFrom),
    { k: 'vat', label: 'Registered for VAT', type: 'select', opts: yn, val: t.vat }, { k: 'vatn', label: 'VAT number', val: t.vatn }, d('vatFrom', 'VAT effective from', t.vatFrom), { k: 'vatEvery', label: 'VAT returns', type: 'select', opts: [['3', 'Every 3 months'], ['1', 'Every month']], val: t.vatEvery || 3 }, d('vatEnd', 'VAT period ends', t.vatEnd)
  ], 'Save', (v) => act(() => S.saveTax(id, Object.assign(v, { inc: Day.parse(v.inc), fyEnd: Day.parse(v.fyEnd), vatEnd: Day.parse(v.vatEnd), ctFrom: Day.parse(v.ctFrom), vatFrom: Day.parse(v.vatFrom), vatEvery: +v.vatEvery })), 'Tax details saved. The deadlines are in Renewals.'), 'Corporate Tax is due 9 months after the year end, VAT 28 days after each period. Leave the year end blank to use the first 31 December at least 6 months after the company was set up.'); },
  person: (id, cid) => { const h = S.db.people.find((x) => x.id === id) || {}; UI.form(id ? 'Edit ' + h.name : 'Add a person', [
    { k: 'name', label: 'Full name', val: h.name, req: true }, { k: 'rel', label: 'Relation', type: 'select', opts: ['Owner', 'Partner', 'Investor', 'Employee', 'Dependant', 'Contact'], val: h.rel }, { k: 'email', label: 'Email', type: 'email', val: h.email }, { k: 'phone', label: 'Phone', type: 'tel', val: h.phone, ph: '+971' }, { k: 'nat', label: 'Nationality', val: h.nat },
    { k: 'visa', label: 'Visa', type: 'select', opts: [['', 'No visa with us']].concat(VISAS.map((v) => [v, v + ' (' + TERMS[v] + ' years)'])), val: h.visa }, { k: 'issued', label: 'Visa issue date', type: 'date', val: h.issued ? Day.iso(h.issued) : '' }, { k: 'file', label: 'Visa file no.', val: h.file }, { k: 'uid', label: 'UID', val: h.uid }, { k: 'eid', label: 'Emirates ID number', val: h.eid, ph: '784-' }, { k: 'eidExp', label: 'Emirates ID expiry, if different', type: 'date', val: h.eidExp ? Day.iso(h.eidExp) : '' }
  ], 'Save', (v) => act(() => S.savePerson(id, Object.assign(v, { clientId: h.clientId || cid || here(), issued: Day.parse(v.issued), eidExp: Day.parse(v.eidExp) })), (p) => p.name + ' saved.' + (p.visa && p.issued != null ? ' The expiry date is in Renewals.' : '')), 'The expiry is worked out from the issue date. Passport numbers, dates of birth and religion are not stored, on purpose.'); },
  document: () => { const m = UI.form('Add a document', [
    { k: 'file', label: 'File', type: 'file', req: true }, { k: 'kind', label: 'Type', type: 'select', opts: ['Trade licence', 'Passport', 'Emirates ID', 'Visa', 'Ejari', 'MOA', 'Title deed', 'Other'] }
  ], 'Add document', (v) => act((db) => { db.docs.push({ id: S.id('F'), clientId: here(), name: name || v.kind, kind: v.kind, who: ME, day: S.today }); S.changed(here(), 'Document added: ' + (name || v.kind)); }, 'Document listed. In this demo the file itself is not uploaded.'), 'In the real CRM files are kept in private storage. In this demo only the file name is listed and nothing is uploaded.'); let name = ''; m.querySelector('[type=file]').onchange = (e) => { name = e.target.files[0] ? e.target.files[0].name : ''; }; },
  project: (o) => { o = o || {}; const m = UI.form('New project', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: o.client || here() }, { k: 'title', label: 'Project name', ph: 'Leave blank to use the service name' }, { k: 'service', label: 'Service', type: 'select', opts: [...new Set(S.db.processes.map((p) => p.service))], val: o.process && S.db.processes.find((p) => p.name === o.process).service },
    { k: 'process', label: 'Process', type: 'select', opts: [['', 'Default for the service']].concat(procOpts()), val: o.process }, dayField('start', 'Start date', S.today), ].concat(S.admin ? [{ k: 'cost', label: 'Fee (AED)', type: 'number', ph: '0' }] : [], roleFields()), 'Create project', (v) => { const pr = v.process || S.defaultFor(v.service), p = act(() => S.addProject(v.client, v.title || (v.process || v.service), pr, num(v.cost), dayOf(v.start), roleMap(v)), (x) => 'Project created with ' + S.steps(x.id).length + ' steps.'); PANEL.project(p.id); }, 'Every step becomes a task for the person chosen for that role, with a due date.'); syncRoles(m, () => m.querySelector('#zk-f-process').value || S.defaultFor(m.querySelector('#zk-f-service').value)); },
  apply: (o) => { o = o || {}; const cid = o.client || '', list = S.v.projects.filter((p) => p.stage < 4 && (!cid || p.clientId === cid));
    if (!list.length) { FORMS.project({ client: cid, process: o.process }); return; }
    const m = UI.form('Apply a process', [{ k: 'process', label: 'Process', type: 'select', opts: procOpts(), val: o.process }, dayField('start', 'Start date', S.today)].concat(roleFields(), [{ k: 'ids', label: 'Add to these projects', type: 'checks', opts: list.map((p) => [p.id, p.title, S.cname(p.clientId)]), val: o.ids || (list.length === 1 ? [list[0].id] : []) }]), 'Apply process', (v) => {
      if (!v.ids.length) { UI.toast('Tick at least one project first.'); return; }
      if (o.done) o.done(); act(() => S.applyProcess(v.ids, v.process, dayOf(v.start), roleMap(v)), v.process + ' added to ' + v.ids.length + (v.ids.length === 1 ? ' project.' : ' projects.')); }, 'The steps are added after the ones each project already has.'); syncRoles(m, () => m.querySelector('#zk-f-process').value); },
  task: () => UI.form('New task', [
    { k: 'title', label: 'Task', ph: 'What needs doing', req: true }, { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() },
    { k: 'who', label: 'Assign to', type: 'select', opts: team() }, dayField('due', 'Due date', S.today)
  ], 'Add task', (v) => act((db) => { const m = db.team.find((x) => x.name === v.who); db.tasks.push({ id: S.id('T'), projectId: '', clientId: v.client, title: v.title, role: m ? m.role : AM, who: v.who, order: 0, due: dayOf(v.due), done: false, doneOn: null }); }, 'Task added for ' + v.who + '.')),
  renewal: () => { const m = UI.form('New renewal', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() }, { k: 'item', label: 'Item', type: 'select', opts: Object.keys(TERMS) },
    dayField('issue', 'Issue date', S.today), { k: 'years', label: 'Term', type: 'select', opts: [['1', '1 year'], ['2', '2 years'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years']] }, { k: 'to', label: 'Remind', type: 'select', opts: [['1', 'Client and team'], ['', 'Team only']] }, { k: 'ref', label: 'Reference no.', ph: 'e.g. licence number' }
  ], 'Add renewal', (v) => act((db) => { const x = { id: S.id('R'), clientId: v.client, item: v.item, expires: Day.addYears(dayOf(v.issue), +v.years) - 1, years: +v.years, alerts: !!v.to, ref: v.ref }; db.renewals.push(x); S.changed(v.client, v.item + ' added to Renewals'); return x; }, (x) => 'Expires ' + Day.fmt(x.expires, true) + '. Reminders are scheduled.'), ' ');
    const f = (k) => m.querySelector('#zk-f-' + k), show = () => { m.querySelector('.zk-note').textContent = 'Expires ' + Day.fmt(Day.addYears(dayOf(f('issue').value), +f('years').value) - 1, true) + ' (issue date + term − 1 day). Reminders go out ' + S.daysText() + '.'; };
    f('item').onchange = () => { f('years').value = TERMS[f('item').value]; show(); }; f('issue').onchange = f('years').onchange = show; show(); },
  /* Visas are edited on the person, tax deadlines in the tax details */
  editRenewal: (id) => { const r = S.db.renewals.find((x) => x.id === id); if (r.kind) { FORMS.tax(r.clientId); return; } if (r.personId) { FORMS.person(r.personId); return; }
    UI.form('Edit ' + r.item, [{ k: 'item', label: 'Item', val: r.item, req: true }, { k: 'ref', label: 'Reference no.', val: r.ref }, dayField('issue', 'Issue date', Day.addYears(r.expires + 1, -r.years)), { k: 'years', label: 'Term', type: 'select', opts: [['1', '1 year'], ['2', '2 years'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years']], val: r.years }, { k: 'to', label: 'Remind', type: 'select', opts: [['1', 'Client and team'], ['', 'Team only']], val: r.alerts ? '1' : '' }, { k: 'keep', label: 'Tracking', type: 'select', opts: [['1', 'Keep tracking'], ['', 'Stop tracking and remove']] }
    ], 'Save', (v) => act((db) => { if (!v.keep) { db.renewals = db.renewals.filter((x) => x.id !== id); S.changed(r.clientId, r.item + ' removed from Renewals'); return null; } const x = db.renewals.find((y) => y.id === id); Object.assign(x, { item: v.item, ref: v.ref, years: +v.years, alerts: !!v.to, expires: Day.addYears(dayOf(v.issue), +v.years) - 1 }); S.changed(x.clientId, v.item + ' updated, expires ' + Day.fmt(x.expires, true)); return x; }, (x) => (x ? 'Saved. Expires ' + Day.fmt(x.expires, true) + '.' : r.item + ' removed.')), 'The expiry is the issue date + term − 1 day.'); },
  log: () => UI.form('Log work', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() }, { k: 'text', label: 'What was done', type: 'textarea', ph: 'e.g. Submitted the visa application at the typing centre', req: true }
  ], 'Add to log', (v) => act(() => S.log(v.client, v.text), 'Added to the work log of ' + S.cname(v.client) + '.')),
  invoice: (id, o) => { o = o || {}; UI.form('New invoice', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: id || here() }, { k: 'what', label: 'For', ph: 'e.g. Trade licence renewal', val: o.what, req: true }, { k: 'amount', label: 'Amount (AED)', type: 'number', ph: '0', val: o.amount, req: true }
  ], 'Create invoice', (v) => { act(() => S.addInvoice(v.client, v.what, num(v.amount), o.projectId), (i) => i.id + ' created, AED ' + money(i.amount) + '.'); if (o.projectId) PANEL.project(o.projectId, true); }, 'In the real CRM this creates the invoice in Zoho Books.'); },
  quote: (o) => { o = o || {}; UI.form('New quote', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: o.client || here() }, { k: 'what', label: 'For', ph: 'e.g. Investor visa', val: o.what, req: true }, { k: 'amount', label: 'Amount (AED)', type: 'number', ph: '0', val: o.amount, req: true }
  ], 'Create quote', (v) => { act(() => S.addQuote(v.client, v.what, num(v.amount), { projectId: o.projectId || '' }), (q) => q.id + ' created, AED ' + money(q.amount) + '.'); if (o.projectId) PANEL.project(o.projectId, true); }, 'In the real CRM this creates the quote in Zoho Books.'); },
  vendor: (pid) => UI.form('Add a vendor quote', [{ k: 'vendor', label: 'Vendor', req: true }, { k: 'amount', label: 'Amount (AED)', type: 'number', req: true }, { k: 'ok', label: 'Status', type: 'select', opts: [['1', 'Accepted, counts as cost'], ['', 'Comparing']] }
  ], 'Add vendor quote', (v) => { act((db) => db.vendors.push({ id: S.id('V'), projectId: pid, vendor: v.vendor, amount: num(v.amount), ok: !!v.ok, fresh: true }), 'Vendor quote added.'); PANEL.project(pid, true); }),
  fee: (pid) => UI.form('Our fee', [{ k: 'fee', label: 'Fee to the client (AED)', type: 'number', val: S.project(pid).fee || '' }], 'Save', (v) => { act(() => { S.project(pid).fee = num(v.fee); }, 'Fee saved.'); PANEL.project(pid, true); }),
  manage: (name) => { const m = S.db.team.find((x) => x.name === name); UI.form('Manage ' + name, [{ k: 'email', label: 'Email', type: 'email', val: m.email }, { k: 'phone', label: 'WhatsApp', type: 'tel', val: m.phone, ph: '+971' }, { k: 'role', label: 'Role', type: 'select', opts: ROLES, val: m.role }, { k: 'signin', label: 'Signs in with', type: 'select', opts: SIGNINS, val: m.signin }, { k: 'status', label: 'Access', type: 'select', opts: [...new Set([m.status, 'Active', 'No access'])], val: m.status }, { k: 'alerts', label: 'Reminders and alerts', type: 'select', opts: [['1', 'On'], ['', 'Off']], val: m.alerts ? '1' : '' }, { k: 'reset', label: 'Password', type: 'select', opts: [['', 'Keep as it is'], ['link', 'Email a reset link'], ['temp', 'Give a temporary password']] }
  ], 'Save', (v) => { const reset = v.reset; delete v.reset; v.alerts = !!v.alerts; if (name === OWNER && (v.role !== 'Admin' || v.status === 'No access')) { UI.toast('The owner must stay an admin with access.'); return; } act((db) => { Object.assign(db.team.find((x) => x.name === name), v); }, name + ' updated.' + (reset ? ' In the real CRM the ' + (reset === 'link' ? 'reset link' : 'temporary password') + ' is sent now.' : '')); }, 'With No access, the person can no longer sign in or be given work.'); },
  me: () => { const m = S.db.team.find((x) => x.name === ME); UI.form('My details', [{ k: 'email', label: 'Work email', type: 'email', val: m.email, ph: 'name@zaklink.co' }, { k: 'phone', label: 'Phone', type: 'tel', val: m.phone, ph: '+971' }], 'Save', (v) => act((db) => { Object.assign(db.team.find((x) => x.name === ME), v); }, 'Your details are saved.'), 'Your role and your sign-in method are set by an admin in Settings.'); },
  password: () => UI.modal('Change password', '<p class="zk-p">In the real CRM you choose a new password here, and a confirmation goes to your work email. This demo has no passwords.</p>', '<button class="zk-btn" data-close>OK</button>'),
  member: () => UI.form('Add team member', [
    { k: 'name', label: 'Full name', req: true }, { k: 'email', label: 'Email', type: 'email', ph: 'name@zaklink.co', req: true }, { k: 'phone', label: 'WhatsApp', type: 'tel', ph: '+971' }, { k: 'role', label: 'Role', type: 'select', opts: ROLES }, { k: 'signin', label: 'Signs in with', type: 'select', opts: SIGNINS }
  ], 'Add member', (v) => act((db) => { db.team.push({ name: v.name, role: v.role, signin: v.signin, email: v.email, phone: v.phone, alerts: true, status: 'Invited' }); }, v.name + ' added. You can now assign work to them.'), 'Staff see only their own clients. Costs and Analytics are for admins only. No invite is sent from this demo.'),
  process: (copy) => UI.form(copy ? 'Duplicate process' : 'New process', [
    { k: 'name', label: 'Process name', ph: 'e.g. Employee visa (Mainland)', val: copy ? copy + ' (copy)' : '', req: true }, { k: 'from', label: 'Start from', type: 'select', opts: [['', 'Blank']].concat(procOpts().map((p) => [p, 'Copy of ' + p])), val: copy || '' }
  ], 'Create process', (v) => {
    if (procOpts().includes(v.name)) { UI.toast('There is already a process with that name.'); return; }
    act((db) => { const src = db.processes.find((p) => p.name === v.from); db.processes.push({ name: v.name, service: src ? src.service : v.name, def: !src, steps: src ? JSON.parse(JSON.stringify(src.steps)) : [{ title: 'First step', role: AM, day: 0 }] }); }, 'Process created.');
    ZK.inst.p.setState({ pick: S.db.processes.length - 1 });
  }),
  step: (i) => { const p = S.db.processes[ZK.inst.p.state.pick] || S.db.processes[0], old = typeof i === 'number' ? p.steps[i] : null, last = p.steps[p.steps.length - 1]; UI.form(old ? 'Edit step' : 'Add step', [
    { k: 'title', label: 'Step', ph: 'e.g. Medical test', val: old ? old.title : '', req: true }, { k: 'role', label: 'Role', type: 'select', opts: ROLES, val: old && old.role }, { k: 'day', label: 'Due (days after start)', type: 'number', val: old ? old.day : last ? last.day + 2 : 0 }
  ], old ? 'Save' : 'Add step', (v) => act((db) => { const L = db.processes.find((x) => x.name === p.name).steps, n = { title: v.title, role: v.role, day: Math.round(num(v.day)) }; if (old) L[i] = n; else L.push(n); }, old ? 'Step saved.' : 'Step added. New projects will include it.')); },
  steps: () => { const p = S.db.processes[ZK.inst.p.state.pick] || S.db.processes[0]; UI.form('Add several steps', [
    { k: 'list', label: 'One step per line: step | role | day', type: 'textarea', ph: 'Collect passport copies | Account Manager | 0\nSubmit entry permit | PRO | 2\nMedical test | PRO | 5', req: true }, { k: 'role', label: 'Role for lines without one', type: 'select', opts: ROLES }
  ], 'Add these steps', (v) => act((db) => { const L = db.processes.find((x) => x.name === p.name).steps; let n = 0; v.list.split('\n').map((x) => x.split('|').map((y) => y.trim())).filter((x) => x[0]).forEach(([title, role, day]) => { const last = L[L.length - 1], r = ROLES.find((x) => x.toLowerCase() === String(role || '').toLowerCase()); L.push({ title, role: r || v.role, day: day && /^\d+$/.test(day) ? +day : last ? last.day + 2 : 0 }); n++; }); return n; }, (n) => n + (n === 1 ? ' step' : ' steps') + ' added to ' + p.name + '.')); },
  stage: () => UI.form('Add a reminder day', [{ k: 'd', label: 'Days before the expiry', type: 'number', req: true, ph: 'e.g. 45' }, { k: 'to', label: 'Send to', type: 'select', opts: [['both', 'Client and team'], ['client', 'Client only'], ['team', 'Team only']] }], 'Add day', (v) => { const d = Math.round(num(v.d)); if (S.stages().some((x) => x.d === d)) { UI.toast('That reminder day is already there.'); return; } if (d > 365) { UI.toast('Use 365 days or fewer.'); return; } act((db) => { db.settings.stages = S.stages().concat({ d, client: v.to !== 'team', team: v.to !== 'client' }); }, 'Reminder added, ' + (d ? d + ' days before.' : 'on the day.')); }, 'It uses the wording of the nearest reminder.'),
  forgot: () => UI.modal('Reset your password', '<p class="zk-p">In the real CRM, a reset link goes to your work email. This demo needs no password: just press Sign in.</p>', '<button class="zk-btn" data-close>OK</button>'),
  newMenu: () => {
    const items = [['lead', 'Lead', 'A new sales enquiry'], ['client', 'Client', 'A new company or person'], ['project', 'Project', 'Work for a client, from a process'], ['task', 'Task', 'A one-off to-do'], ['renewal', 'Renewal', 'A licence, visa or card with an expiry'], ['person', 'Person or visa', 'A contact, visa and Emirates ID for a client'], ['quote', 'Quote', 'A price for a client'], ['invoice', 'Invoice', 'A bill for a client'], ['log', 'Work log entry', 'Record what was done today']];
    const look = { lead: ['sales', 'blue'], client: ['clients', 'purple'], project: ['projects', 'amber'], task: ['tasks', 'green'], renewal: ['renewals', 'pink'], person: ['person', 'purple'], quote: ['quote', 'blue'], invoice: ['invoice', 'green'], log: ['log', 'grey'] };
    const m = UI.modal('Create new', '<div class="zk-choices">' + items.map((x) => '<button class="zk-choice" data-f="' + x[0] + '"><i class="ic c-' + look[x[0]][1] + '">' + Shell.svg(look[x[0]][0], 18) + '</i><span><strong>' + x[1] + '</strong><span>' + x[2] + '</span></span></button>').join('') + '</div>');
    m.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => (b.dataset.f === 'person' ? FORMS.personFor() : FORMS[b.dataset.f]()); });
  },
  personFor: () => (here() ? FORMS.person('', here()) : UI.form('Person or visa', [{ k: 'client', label: 'Which client?', type: 'select', opts: clientOpts() }], 'Next', (v) => FORMS.person('', v.client))),
  notes: () => {
    const n = NOTES(), done = S.db.done.slice(0, 8);
    UI.modal('Notifications', (n.length ? '<div class="zk-nl">' + n.map((x) => { const k = /renewal/.test(x[0]) ? ['renewals', 'red'] : /task/.test(x[0]) ? ['tasks', 'amber'] : /invoice/.test(x[0]) ? ['invoice', 'purple'] : ['bell', 'blue']; return '<div><i class="ic c-' + k[1] + '">' + Shell.svg(k[0], 18) + '</i><p><strong>' + E(x[0]) + '</strong><span>' + E(x[1]) + '</span></p><a class="zk-btn ghost" href="' + E(x[2]) + '">' + E(x[3]) + '</a></div>'; }).join('') + '</div>' : '<p class="zk-p">Nothing needs your attention.</p>') +
      (done.length ? '<h3 class="zk-h">Done for you</h3><ul class="zk-list">' + done.map((j) => row(j.what, '', Day.rel(j.day, S.today))).join('') + '</ul>' : ''));
  },
  search: () => {
    const m = UI.modal('Search', '<label class="zk-field">Find a client, deal, project or code<input type="search" id="zk-q" placeholder="e.g. Northgate or ZL-0001" autocomplete="off"></label><ul class="zk-list" id="zk-r" aria-live="polite"></ul>');
    const box = m.querySelector('#zk-q'), out = m.querySelector('#zk-r');
    const run = () => {
      const q = box.value.trim().toLowerCase(), hit = (...a) => a.some((x) => String(x || '').toLowerCase().includes(q));
      if (!q) { out.innerHTML = ''; return; }
      const r = S.v.clients.filter((c) => hit(c.name, c.short, c.id, c.contact, c.licence, c.phone, c.email)).map((c) => [c.short, 'Client · ' + c.id, 'c', c.id])
        .concat(S.v.people.filter((h) => hit(h.name, h.eid, h.email)).map((h) => [h.name, h.rel + ' · ' + S.cname(h.clientId), 'c', h.clientId]))
        .concat(S.v.deals.filter((d) => d.stage !== 4 && hit(d.name, d.service, d.phone, d.email)).map((d) => [d.name, 'Deal · ' + d.service, 'd', d.id]))
        .concat(S.v.projects.filter((p) => hit(p.title, S.cname(p.clientId))).map((p) => [p.title, 'Project · ' + S.cname(p.clientId), 'p', p.id])).slice(0, 12);
      out.innerHTML = r.length ? r.map((x) => '<li><button class="zk-hit" data-k="' + x[2] + '" data-id="' + E(x[3]) + '"><strong>' + E(x[0]) + '</strong><span>' + E(x[1]) + '</span></button></li>').join('') : '<li><span>Nothing found.</span></li>';
      out.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => (b.dataset.k === 'c' ? (location.href = clientHref(b.dataset.id)) : b.dataset.k === 'd' ? PANEL.deal(b.dataset.id) : PANEL.project(b.dataset.id)); });
    };
    box.oninput = run; box.onkeydown = (e) => { if (e.key === 'Enter') { const b = out.querySelector('[data-k]'); if (b) b.click(); } };
  }
};

/* ---------- Panels ---------- */
const stageBtns = (names, cur, label, C) => '<div class="zk-stages" role="group" aria-label="' + label + '">' + names.map((n, i) => '<button data-stage="' + i + '"' + (i === cur ? ' class="on c-' + C[i] + '" aria-pressed="true"' : ' aria-pressed="false"') + '>' + n + '</button>').join('') + '</div>';
const moneyBox = (p) => { const cost = S.cost(p.id), list = S.db.vendors.filter((x) => x.projectId === p.id), m = p.fee - cost; return '<div class="zk-money"><div><span>Our fee, AED</span><b>' + (money(p.fee || '') || '–') + '</b><button class="zk-mini" data-a="fee">Edit</button></div><div><span>Vendor cost, AED</span><b>' + (money(cost || '') || '–') + '</b><button class="zk-mini" data-a="vendor">Add quote</button></div><div><span>Margin, AED</span><b>' + (p.fee && cost ? money(m) : '–') + '</b>' + (p.fee && cost ? '<small>' + Math.round(m / p.fee * 100) + '%</small>' : '') + '</div></div>' +
  (list.length ? '<h3 class="zk-h">Vendor quotes</h3><ul class="zk-list">' + list.map((x) => '<li class="zk-row"><label><input type="checkbox" class="check" data-v="' + x.id + '"' + (x.ok ? ' checked' : '') + '><span class="next">' + E(x.vendor) + '<small>' + (x.ok ? 'Accepted' : 'Comparing') + '</small></span></label><em>' + money(x.amount) + '</em></li>').join('') + '</ul>' : ''); };
const PANEL = {
  deal(id, keep) {
    const d = S.deal(id); if (!d) { UI.close(); return; }
    const open = d.stage < 4, contact = [d.phone, d.email].filter(Boolean).join(' · ');
    const m = UI.modal(d.name, '<p class="zk-p">' + E(d.service) + '<br><span>' + E('From ' + d.source + ', looked after by ' + d.owner + (contact ? ' · ' + contact : '')) + '</span></p>' +
      stageBtns(DEAL_STAGES.slice(0, 5), d.stage, 'Stage', DEAL_C) +
      (open ? '<form id="zk-form" class="zk-grid">' + [{ k: 'step', label: 'Next step', val: d.step, req: true }, dayField('due', 'When', d.due), { k: 'value', label: 'Quote (AED)', type: 'number', val: d.value || '', ph: 'Not quoted yet' }, { k: 'owner', label: 'Owner', type: 'select', opts: team(), val: d.owner }].map((f) => UI.field(f)).join('') + '</form>'
        : '<p class="zk-note">' + (d.stage === 4 ? 'Won' + (d.wonOn ? ' on ' + Day.fmt(d.wonOn) : '') + (d.value ? ', AED ' + money(d.value) : '') + '.' : 'This deal was lost. Pick a stage to reopen it.') + '</p>') +
      (S.quoteOf(id) ? '<p class="zk-note">Quote ' + E(S.quoteOf(id).id + ' · AED ' + money(S.quoteOf(id).amount) + ' · ' + S.quoteOf(id).status) + '</p>' : open ? '<button class="zk-mini" data-a="quote">Create the quote in Zoho Books</button>' : '') +
      '<h3 class="zk-h">History</h3><ul class="zk-list">' + d.log.slice().reverse().slice(0, 8).map((l) => row(l.text, '', Day.rel(l.day, S.today))).join('') + '</ul>',
      open ? '<button class="zk-btn ghost" data-a="lost">Mark lost</button><button class="zk-btn ghost" type="submit" form="zk-form">Save</button><button class="zk-btn" data-a="won">Won</button>' : d.clientId ? '<a class="zk-btn" href="' + clientHref(d.clientId) + '">Open client</a>' : '', keep);
    UI.redraw = () => PANEL.deal(id, true);
    m.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => moveDeal(id, +b.dataset.stage); });
    const f = m.querySelector('form'); if (f) f.onsubmit = (e) => { e.preventDefault(); const v = UI.values(f); act(() => { Object.assign(S.deal(id), { step: v.step, due: dayOf(v.due), value: num(v.value), owner: v.owner }); const q = S.quoteOf(id); if (q && q.status === 'Sent' && num(v.value)) q.amount = num(v.value); }, 'Saved.'); };
    const on = (a, fn) => { const b = m.querySelector('[data-a="' + a + '"]'); if (b) b.onclick = fn; };
    on('quote', () => { const v = num(m.querySelector('#zk-f-value').value); if (!v) { UI.toast('Type the quote amount first.'); m.querySelector('#zk-f-value').focus(); return; } act(() => { S.deal(id).value = v; const q = S.addQuote(d.clientId, d.service, v, { dealId: id }); if (S.deal(id).stage < 2) S.moveDeal(id, 2); else { S.deal(id).step = 'Follow up'; S.deal(id).due = S.today + 3; } return q; }, (q) => q.id + ' created. Follow-up is set for ' + Day.fmt(S.deal(id).due) + '.'); });
    on('won', () => moveDeal(id, 4)); on('lost', () => { UI.close(); act(() => S.moveDeal(id, 5), d.name + ' marked as lost.'); });
  },
  won(id) {
    const d = S.deal(id), known = !!d.clientId;
    UI.form('Won: ' + d.name, [
      { k: 'value', label: 'Final price (AED)', type: 'number', val: d.value || '', ph: '0' }, { k: 'process', label: 'Process to start', type: 'select', opts: procOpts(), val: S.guess(d.service) }
    ].concat(known ? [] : [{ k: 'type', label: 'Client type', type: 'select', opts: CLIENT_TYPES, val: /golden|family|investor visa/i.test(d.service) ? 'Individual' : /free zone/i.test(d.service) ? 'Free zone' : 'Mainland' }]), 'Mark as won', (v) => {
      const r = act(() => S.win(id, { value: num(v.value), process: v.process, type: v.type }));
      const n = S.steps(r.p.id).length, first = S.steps(r.p.id)[0];
      const m = UI.modal(d.name + ' is won', '<ul class="zk-list">' + row(known ? 'Client already on file' : 'Client created', r.c.id + ' · ' + r.c.short) + row('Project started', r.p.process + ', ' + n + ' steps with owners and dates') + row('First task', first.title + ' (' + first.who + ', ' + low(Day.rel(first.due, S.today)) + ')') + row(r.i ? 'Invoice created' : 'No invoice yet', r.i ? r.i.id + ' · AED ' + money(r.i.amount) : 'Add a price to create one') + '</ul>',
        '<button class="zk-btn ghost" data-a="undo">Undo</button><a class="zk-btn" href="' + clientHref(r.c.id) + '">Open client</a>');
      m.querySelector('[data-a="undo"]').onclick = () => { S.undo(); UI.close(); refresh(); };
    }, known ? 'This starts the project with its tasks and creates the invoice.' : 'This creates the client, starts the project with its tasks, and creates the invoice.');
  },
  project(id, keep) {
    const p = S.project(id); if (!p) { UI.close(); return; }
    const steps = S.steps(id), done = steps.filter((t) => t.done).length, next = steps.find((t) => !t.done);
    const m = UI.modal(p.title, '<p class="zk-p"><a href="' + clientHref(p.clientId) + '">' + E(S.cname(p.clientId)) + '</a><br><span>' + E(p.process + ' · ' + done + ' of ' + steps.length + ' steps done' + (p.stage < 4 && steps.length ? ' · finish by ' + Day.fmt(Math.max(...steps.map((t) => t.due))) : '')) + '</span></p>' +
      stageBtns(PROJECT_STAGES, p.stage, 'Stage', PROJECT_C) + (S.admin ? moneyBox(p) : '') +
      '<div class="zk-links"><button class="zk-mini" data-a="q">Create quote</button><button class="zk-mini" data-a="i">Create invoice</button><button class="zk-mini" data-a="p">Add another process</button></div>' +
      '<h3 class="zk-h">Steps</h3><ul class="zk-list">' + steps.map((t) => '<li class="zk-row"><label><input type="checkbox" class="check" data-t="' + t.id + '"' + (t.done ? ' checked' : '') + '><span class="' + (t.done ? 'was' : t === next ? 'next' : '') + '">' + E(t.title) + (t.done ? '<small>' + E(t.who) + '</small>' : '') + '</span></label>' + (t.done ? '' : '<select class="zk-who" data-w="' + t.id + '" aria-label="Person for: ' + E(t.title) + '">' + staff().map((s) => '<option' + (s.name === t.who ? ' selected' : '') + '>' + E(s.name) + '</option>').join('') + '</select>') + '<em class="' + (t.done ? '' : t === next ? tone(t.due) : '') + '">' + E(t.done ? 'Done' : t === next ? dueText(t.due) : Day.fmt(t.due)) + '</em></li>').join('') + '</ul>',
      '<a class="zk-btn ghost" href="' + clientHref(p.clientId) + '">Open client</a>', keep);
    UI.redraw = () => PANEL.project(id, true);
    const on = (a, fn) => { const b = m.querySelector('[data-a="' + a + '"]'); if (b) b.onclick = fn; };
    on('q', () => FORMS.quote({ client: p.clientId, what: p.title, amount: p.fee || '', projectId: id })); on('i', () => FORMS.invoice(p.clientId, { what: p.title, amount: p.fee || '', projectId: id })); on('p', () => FORMS.apply({ client: p.clientId, ids: [id] }));
    on('fee', () => FORMS.fee(id)); on('vendor', () => FORMS.vendor(id));
    m.querySelectorAll('[data-v]').forEach((b) => { b.onchange = () => act((db) => { db.vendors.find((x) => x.id === b.dataset.v).ok = b.checked; }, b.checked ? 'Counted as cost.' : 'No longer counted as cost.'); });
    m.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => moveProject(id, +b.dataset.stage); });
    m.querySelectorAll('[data-w]').forEach((b) => { b.onchange = () => act((db) => { db.tasks.find((x) => x.id === b.dataset.w).who = b.value; }, 'Assigned to ' + b.value + '.'); });
    m.querySelectorAll('[data-t]').forEach((b) => { b.onchange = () => { if (b.checked) act(() => S.finish(b.dataset.t), (x) => x); else act(() => { const t = S.db.tasks.find((x) => x.id === b.dataset.t); t.done = false; t.doneOn = null; if (S.project(id).stage === 4) S.project(id).stage = 1; }, 'Step reopened.'); }; });
  },
  day(made) {
    const t = S.today, tasks = S.openTasks().filter((x) => x.due === t), follow = S.openDeals().filter((d) => d.due === t), late = S.late().length;
    const need = tasks.map((x) => row(x.title, S.cname(x.clientId) + ' · ' + x.who)).concat(follow.map((d) => row(d.step + ': ' + d.name, d.service)));
    const m = UI.modal(Day.long(t), '<h3 class="zk-h">Done for you this morning</h3>' + (made.length ? '<ul class="zk-list">' + made.map((j) => row(j.what, j.kind === 'Nudge' ? 'Team alert' : j.kind)).join('') + '</ul>' : '<p class="zk-p">Nothing was due to go out today.</p>') +
      '<h3 class="zk-h">Needs a person today</h3>' + (need.length ? '<ul class="zk-list">' + need.join('') + '</ul>' : '<p class="zk-p">Nothing new today.</p>') + (late ? '<p class="zk-p"><a href="tasks.html">' + late + (late === 1 ? ' task is' : ' tasks are') + ' late</a></p>' : '') +
      '<p class="zk-note">Demo only: no real emails are sent.</p>', '<button class="zk-btn ghost" data-close>Close</button><button class="zk-btn" data-demo="next">Next day</button>');
    return m;
  },
  upcoming() {
    const l = S.upcoming(7);
    UI.modal('Next 7 days, done for you', l.length ? '<ul class="zk-list">' + l.map((j) => row(j.what, j.kind, Day.rel(j.day, S.today))).join('') + '</ul>' : '<p class="zk-p">Nothing is due to go out this week.</p>', '<button class="zk-btn" data-demo="next">Go to the next day</button>');
  }
};
function moveDeal(id, stage) {
  const d = S.deal(id); if (!d || d.stage === stage) return;
  if (d.stage === 4) { UI.toast('This deal is already won. Its project is in Projects.'); return; }
  if (stage === 4) { PANEL.won(id); return; }
  act(() => S.moveDeal(id, stage), () => d.name + ' moved to ' + DEAL_STAGES[stage] + '. Next: ' + low(S.deal(id).step) + ', ' + low(Day.rel(S.deal(id).due, S.today)) + '.');
}
function moveProject(id, stage) {
  const p = S.project(id); if (!p || p.stage === stage) return;
  const open = S.steps(id).filter((t) => !t.done).length, go = () => act(() => S.moveProject(id, stage), p.title + ' moved to ' + PROJECT_STAGES[stage] + '.');
  if (stage !== 4 || !open) { go(); return; }
  const m = UI.modal('Complete this project?', '<p class="zk-p">' + open + (open === 1 ? ' step is' : ' steps are') + ' still open. Completing the project marks them as done.</p>', '<button class="zk-btn ghost" data-close>Cancel</button><button class="zk-btn" data-a="ok">Complete project</button>');
  m.querySelector('[data-a="ok"]').onclick = () => { UI.close(); go(); };
}
function renew(id) { act(() => S.renew(id), (r) => r.item + (r.kind ? ' filed. The next one is due ' : ' renewed until ') + Day.fmt(r.expires, true) + '. New reminders are set.'); }
const alertPick = (e, r) => POP.open(e, 'Who is reminded', [{ label: 'Client and team', on: r.alerts }, { label: 'Team only', on: !r.alerts }], (i) => act((db) => { const x = db.renewals.find((y) => y.id === r.id); x.alerts = !i; S.changed(x.clientId, x.item + ': reminders to ' + (i ? 'the team only' : 'client and team')); }, i ? 'Only the team will be reminded.' : 'The client will be reminded too.'));
const demo = {
  next() { UI.hush(); const made = S.nextDay(); ZK.render(); PANEL.day(made); },
  reset() {
    const m = UI.modal('Start again?', '<p class="zk-p">This clears everything you added or changed in the demo and puts the sample data back.</p>', '<button class="zk-btn ghost" data-close>Cancel</button><button class="zk-btn" data-a="ok">Start again</button>');
    m.querySelector('[data-a="ok"]').onclick = () => { S.reset(); UI.close(); Shell.refresh(); if (ZK.page === 'Client' && !S.client(Q.get('id'))) location.href = 'clients.html'; else { refresh(); UI.toast('The demo is back to the start.'); } };
  }
};

/* ---------- Pages ---------- */
const tabsOf = (self, key, names) => names.map((label) => ({ label, on: self.state[key] === label ? 'true' : 'false', pick: () => self.setState({ [key]: label }) }));
/* Colours carry one meaning each: green done, amber waiting, red late, blue moving. */
const DEAL_C = ['blue', 'purple', 'amber', 'pink', 'green', 'grey'], PROJECT_C = ['grey', 'blue', 'amber', 'purple', 'green'];
const ROLE_C = { [AM]: 'k-blue', [PRO]: 'k-purple', [BK]: 'k-green', Admin: 'k-amber' };
const PEOPLE_C = ['#3A3A40', '#2563B8', '#6C43B5', '#1B7A41', '#A8326F', '#94590A', '#0E6F78'];
const initials = (n) => String(n || '?').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
const person = (name) => { const i = S.db.team.findIndex((m) => m.name === name); return { name, first: String(name).split(' ')[0], ini: initials(name), bg: i < 0 ? '#66636A' : PEOPLE_C[i % PEOPLE_C.length] }; };
const pc = (due) => ({ grey: 'sky' }[tone(due)] || tone(due));
const renewC = (n) => (n < 0 ? 'red' : n <= 30 ? 'amber' : n <= 90 ? 'blue' : 'green');
const projectRow = (p) => {
  const st = S.steps(p.id), done = st.filter((t) => t.done).length, nx = st.find((t) => !t.done), bills = S.db.invoices.filter((i) => i.projectId === p.id), inv = bills.some((i) => !i.paid), paid = bills.length || (p.fee && !p.fresh), open = p.stage < 4, cost = S.cost(p.id), margin = p.fee && cost ? p.fee - cost : null;
  return { id: p.id, i: p.stage, title: p.title, process: p.process, client: S.cname(p.clientId), o: person((S.client(p.clientId) || {}).manager || ME), stage: PROJECT_STAGES[p.stage], c: PROJECT_C[p.stage], tasks: done + '/' + st.length, pct: Math.round(done / (st.length || 1) * 100) + '%', num: p.fee || 0, costN: cost, marginN: margin || 0, fee: money(p.fee || '') || '–', cost: money(cost || '') || '–', margin: margin == null ? '–' : money(margin), mp: margin == null ? '' : Math.round(margin / p.fee * 100) + '%', open,
    next: nx ? nx.title : 'All steps done', due: open && nx ? dueText(nx.due) : '', pc: nx ? pc(nx.due) : '', unpaid: inv, bill: inv ? 'Unpaid' : paid ? 'Paid' : 'No invoice', bc: inv ? 'amber' : paid ? 'green' : '', show: () => PANEL.project(p.id) };
};
const taskRow = (x) => { const p = x.projectId && S.project(x.projectId); return { title: x.title, where: S.cname(x.clientId), href: clientHref(x.clientId), o: person(x.who), role: x.role, rc: ROLE_C[x.role] || '', due: dueText(x.due), pc: pc(x.due), status: p ? PROJECT_STAGES[p.stage] : 'One-off', c: p ? PROJECT_C[p.stage] : 'grey', process: p ? p.process : '' }; };
const workOf = (cid) => { const l = S.db.projects.filter((p) => p.clientId === cid && p.stage < 4); return l.length ? { id: l[0].id, title: l.map((p) => p.title).join(', '), status: PROJECT_STAGES[l[0].stage], c: PROJECT_C[l[0].stage] } : { title: 'Start a project', status: 'No open work', c: 'grey' }; };
/* Remember Table or Board while the browser tab is open */
const seen = (k, d) => { try { return sessionStorage.getItem('zk-view-' + k) || d; } catch (e) { return d; } };

/* Small list that opens under a status or owner cell */
const POP = {
  close() { const p = document.getElementById('zk-pop'); if (p) p.remove(); },
  open(e, title, opts, pick) {
    const el = e.currentTarget, b = el.getBoundingClientRect(), key = el.getAttribute('aria-label'); this.close();
    const p = document.createElement('div'); p.id = 'zk-pop'; p.setAttribute('role', 'menu'); p.setAttribute('aria-label', title);
    p.innerHTML = opts.map((o) => '<button role="menuitemradio" aria-checked="' + !!o.on + '" class="' + (o.c ? 'c-' + o.c : 'p') + '">' + (o.o ? '<span class="av" style="background:' + o.o.bg + '">' + E(o.o.ini) + '</span>' : '') + E(o.label) + '</button>').join('');
    document.body.appendChild(p);
    const w = Math.max(b.width, p.offsetWidth), h = p.offsetHeight; p.style.width = w + 'px';
    p.style.left = Math.max(8, Math.min(b.left + b.width / 2 - w / 2, innerWidth - w - 8)) + 'px'; p.style.top = Math.max(8, b.bottom + 4 + h > innerHeight ? b.top - h - 4 : b.bottom + 4) + 'px';
    const L = [...p.children]; (L.find((x) => x.getAttribute('aria-checked') === 'true') || L[0]).focus({ preventScroll: true });
    const back = () => { const x = [...document.querySelectorAll('#app [aria-label]')].find((y) => y.getAttribute('aria-label') === key); if (x && !document.getElementById('zk-modal')) x.focus({ preventScroll: true }); };
    L.forEach((x, i) => { x.onclick = () => { this.close(); if (!opts[i].on) pick(i); back(); }; });
    p.onkeydown = (k) => { const i = L.indexOf(document.activeElement); if (k.key === 'ArrowDown' || k.key === 'ArrowUp') { k.preventDefault(); L[(i + (k.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length].focus(); } if (k.key === 'Escape' || k.key === 'Tab') { k.preventDefault(); k.stopPropagation(); this.close(); back(); } };
  },
  who(e, cur, pick) { const t = staff(); this.open(e, 'Owner', t.map((m) => ({ label: m.name, o: person(m.name), on: m.name === cur })), (i) => pick(t[i].name)); }
};
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#zk-pop')) POP.close(); });
window.addEventListener('resize', () => POP.close()); document.addEventListener('scroll', (e) => { if (!(e.target.closest && e.target.closest('#zk-pop'))) POP.close(); }, true);

/* Shared by every board page: search, person filter, views, collapsible groups with a colour summary */
class P_ extends DCLogic {
  match(who, ...text) { const q = (this.state.q || '').trim().toLowerCase(); return (!this.state.who || who === this.state.who) && (!q || text.some((x) => String(x || '').toLowerCase().includes(q))); }
  bar() { return { q: this.state.q, type: (e) => this.setState({ q: e.target.value }), people: staff().map((m) => { const on = this.state.who === m.name; return Object.assign(person(m.name), { on: on ? 'on' : '', pressed: String(on), pick: () => this.setState({ who: on ? '' : m.name }) }); }) }; }
  views(page, names) { return tabsOf(this, 'view', names).map((t) => Object.assign(t, { pick: () => { try { sessionStorage.setItem('zk-view-' + page, t.label); } catch (e) { /* not remembered */ } this.setState({ view: t.label }); } })); }
  group(key, label, c, rows, one, many, extra) {
    const shut = this.state.shut || {}, open = !shut[key], by = {}; rows.forEach((r) => { const k = r.stage || r.status || r.due; (by[k] = by[k] || { c: r.c, n: 0 }).n++; });
    const parts = Object.entries(by);
    return Object.assign({ label, c, rows, n: rows.length + ' ' + (rows.length === 1 ? one : many), open, exp: String(open), toggle: () => this.setState({ shut: Object.assign({}, shut, { [key]: open }) }), bat: parts.map(([k, v]) => ({ c: v.c, w: v.n / rows.length * 100 + '%', t: k + ': ' + v.n })), batL: parts.map(([k, v]) => k + ' ' + v.n).join(', ') }, extra);
  }
}
const PAGES = {
  Main: class extends P_ {
    renderVals() {
      const t = S.today, h = new Date().getHours(), mine = S.openTasks().filter((x) => x.who === ME), up = S.upcoming(7), open = S.openDeals(), late = S.overdue().length, m30 = S.v.renewals.filter((r) => r.expires >= t && r.expires - t <= 30).length;
      const projects = S.v.projects.filter((p) => p.stage < 4).map(projectRow), pipe = DEAL_STAGES.slice(0, 4).map((label, i) => ({ label, c: DEAL_C[i], n: open.filter((d) => d.stage === i).length })).filter((s) => s.n);
      const soon = S.v.renewals.filter((r) => r.expires - t <= 120).sort((a, b) => a.expires - b.expires);
      return {
        adm: S.admin, date: Day.long(t), hello: 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening') + ', ' + ME.split(' ')[0], left: mine.length,
        kpis: !S.admin ? [{ value: late, label: 'Renewals overdue' + (m30 ? ' · ' + m30 + ' due in 30 days' : ''), c: late ? 'red' : 'green', href: 'renewals.html' }, { value: projects.length, label: 'Open projects', c: 'blue', href: 'projects.html' }, { value: S.late().length, label: 'Late tasks', c: 'amber', href: 'tasks.html' }, { value: S.v.clients.length, label: 'My clients', c: 'purple', href: 'clients.html' }] : [{ value: late, label: 'Renewals overdue' + (m30 ? ' · ' + m30 + ' due in 30 days' : ''), c: late ? 'red' : 'green', href: 'renewals.html' }, { value: projects.length, label: 'Open projects', c: 'blue', href: 'projects.html' }, { value: money(S.quoted()), label: 'Open quotes, AED', c: 'purple', href: 'sales.html' }, { value: money(S.unpaid()), label: 'Unpaid invoices, AED', c: 'amber', href: 'analytics.html' }],
        tasks: mine.slice(0, 6).map((x) => Object.assign(taskRow(x), { done: false, toggle: () => act(() => S.finish(x.id), (m) => m) })),
        renewals: soon.slice(0, 6).map((r) => ({ item: r.item, client: S.cname(r.clientId), href: clientHref(r.clientId), due: left(r).text, c: renewC(left(r).n) })), noR: !soon.length,
        projects: projects.slice(0, 6), nP: projects.length, nD: open.length,
        pipe: pipe.map((s) => Object.assign(s, { w: s.n / open.length * 100 + '%' })), pipeL: pipe.map((s) => s.label + ' ' + s.n).join(', '),
        follow: open.sort((a, b) => a.due - b.due).slice(0, 3).map((d) => ({ who: d.name, what: d.step, when: dueText(d.due), pc: pc(d.due), show: () => PANEL.deal(d.id) })),
        auto: up.slice(0, 4).map((j) => ({ when: Day.rel(j.day, t), kind: j.kind, k: { Reminder: 'k-purple', Email: 'k-blue', 'Zoho Books': 'k-green' }[j.kind] || '', what: j.what })), more: up.length > 4, all: 'See all ' + up.length, showAll: () => PANEL.upcoming(), next: () => demo.next()
      };
    }
  },
  Sales: class extends P_ {
    constructor(p) { super(p); this.state = { view: seen('Sales', 'Table'), q: '', who: '' }; }
    renderVals() {
      const D = S.v.deals.slice().sort((a, b) => a.due - b.due).map((d) => { const open = d.stage < 4; return {
        id: d.id, title: d.name, service: d.service, i: d.stage, stage: DEAL_STAGES[d.stage], c: DEAL_C[d.stage], num: d.value, value: money(d.value || ''), source: d.source, o: person(d.owner),
        step: open ? d.step : d.stage === 4 ? 'Won' : 'Lost', when: open ? dueText(d.due) : d.wonOn ? Day.fmt(d.wonOn) : '', pc: open ? pc(d.due) : d.stage === 4 ? 'green' : '', show: () => PANEL.deal(d.id),
        setWho: (e) => POP.who(e, d.owner, (n) => act(() => { S.deal(d.id).owner = n; }, d.name + ' is now with ' + n + '.')),
        setStage: (e) => POP.open(e, 'Stage', DEAL_STAGES.map((label, i) => ({ label, c: DEAL_C[i], on: i === d.stage })), (i) => (i === 5 && d.stage < 4 ? act(() => S.moveDeal(d.id, 5), d.name + ' marked as lost.') : moveDeal(d.id, i)))
      }; }).filter((r) => this.match(r.o.name, r.title, r.service, r.stage, r.source));
      const sum = (l) => money(l.reduce((a, r) => a + r.num, 0)), v = this.state.view, f = this.state.q || this.state.who;
      const g = (key, label, c, l, add) => this.group(key, label, c, l.sort((a, b) => (key === 'open' ? b.i - a.i : 0)), 'deal', 'deals', { sum: sum(l), add });
      return Object.assign(this.bar(), { views: this.views('Sales', ['Table', 'Board']), table: v === 'Table', board: v === 'Board', summary: S.openDeals().length + ' open deals · AED ' + (money(S.quoted()) || 0) + ' quoted',
        groups: [g('open', 'Open deals', 'blue', D.filter((r) => r.i < 4), true), g('won', 'Won', 'green', D.filter((r) => r.i === 4)), g('lost', 'Lost', 'grey', D.filter((r) => r.i === 5))].filter((x) => x.rows.length), none: f && !D.length,
        cols: DEAL_STAGES.slice(0, 5).map((name, i) => { const cards = D.filter((r) => r.i === i); return { i, name, c: DEAL_C[i], cards, n: cards.length, sum: cards.some((r) => r.num) ? sum(cards) : '', empty: !cards.length }; }) });
    }
  },
  Clients: class extends P_ {
    constructor(p) { super(p); this.state = { f: 'All', q: '', who: '' }; }
    renderVals() {
      const f = this.state.f;
      const rows = S.v.clients.filter((c) => (f === 'All' || c.type === f) && this.match(c.manager, c.name, c.short, c.id, c.group, c.contact, c.licence)).map((c) => {
        const r = S.v.renewals.filter((x) => x.clientId === c.id).sort((a, b) => a.expires - b.expires)[0], w = workOf(c.id);
        return { title: c.name, code: c.id, type: c.type, sub: c.group ? ' · ' + c.group : '', auth: c.auth || 'Not set', href: clientHref(c.id), o: person(c.manager), contact: c.contact || '', status: w.status, c: w.c, work: w.title, num: S.unpaid(c.id),
          openWork: () => (w.id ? PANEL.project(w.id) : FORMS.project({ client: c.id })), renewal: r ? (r.expires < S.today ? left(r).text : Day.fmt(r.expires, true)) : 'No dates yet', pc: r ? ({ grey: 'sky' }[left(r).tone] || left(r).tone) : '', unpaid: money(S.unpaid(c.id) || '') || '–',
          setWho: (e) => POP.who(e, c.manager, (n) => act(() => { S.client(c.id).manager = n; S.changed(c.id, 'Account manager changed to ' + n); }, c.short + ' is now with ' + n + '.')) };
      });
      const groups = CLIENT_TYPES.map((t, i) => { const l = rows.filter((r) => r.type === t); return this.group(t, t, ['blue', 'purple', 'amber', 'green'][i], l, 'client', 'clients', { sum: money(l.reduce((a, r) => a + r.num, 0)) }); }).filter((g) => g.rows.length);
      return Object.assign(this.bar(), { total: S.v.clients.length, tabs: tabsOf(this, 'f', ['All'].concat(CLIENT_TYPES)), groups, none: !rows.length });
    }
  },
  Client: class extends P_ {
    constructor(p) { super(p); this.state = { tab: 'Overview', act: 'Work log' }; }
    renderVals() {
      const c = S.v.clients.find((x) => x.id === Q.get('id')) || S.v.clients[0] || S.db.clients[0], cur = this.state.tab, all = cur === 'Overview', mineOf = (l) => l.filter((x) => x.clientId === c.id);
      document.title = 'ZAKLINK CRM · ' + c.short;
      const deals = mineOf(S.v.deals).filter((d) => d.stage < 4);
      const projects = mineOf(S.v.projects).sort((a, b) => (a.stage === 4) - (b.stage === 4) || b.started - a.started).map((p) => { const r = projectRow(p); return { name: r.title, meta: p.process + (p.fee && S.admin ? ' · AED ' + money(p.fee) : ''), tasks: r.tasks, pct: r.pct, status: r.stage, c: r.c, show: r.show }; });
      deals.forEach((d) => projects.splice(projects.filter((p) => p.status !== 'Completed').length, 0, { name: d.service, meta: 'In Sales' + (d.value ? ' · AED ' + money(d.value) : ''), tasks: '', pct: '', status: DEAL_STAGES[d.stage], c: DEAL_C[d.stage], show: () => PANEL.deal(d.id) }));
      const dates = mineOf(S.v.renewals).sort((a, b) => a.expires - b.expires).map((r) => ({ item: r.item, word: r.kind ? 'Due' : 'Expires', date: Day.fmt(r.expires, true), left: left(r).text, c: renewC(left(r).n), renew: () => renew(r.id), btn: r.kind ? 'Mark filed' : 'Mark renewed', who: r.personId ? S.db.people.find((x) => x.id === r.personId).name + ' · ' : '', ref: r.ref ? ' · No. ' + r.ref : '', edit: () => FORMS.editRenewal(r.id), alerts: r.alerts ? 'Client and team' : 'Team only', ac: r.alerts ? 'sky' : '', setAlerts: (e) => alertPick(e, r) }));
      const invoices = mineOf(S.v.invoices).slice().reverse().map((i) => ({ no: i.id, what: i.what, amount: money(i.amount), status: i.paid ? 'Paid' : 'Unpaid', tone: i.paid ? 'green' : 'amber', open: !i.paid, pay: () => act(() => { const x = S.v.invoices.find((y) => y.id === i.id); x.paid = true; S.changed(x.clientId, x.id + ' paid, AED ' + money(x.amount)); }, i.id + ' marked as paid. In the real CRM this comes from Zoho Books.') }));
      const kind = cur === 'Activity' && this.state.act === 'Changes' ? 'change' : 'work', log = mineOf(S.v.log).filter((l) => (l.k || 'work') === kind).map((l, i) => Object.assign({ i }, l)).sort((a, b) => b.day - a.day || b.i - a.i).slice(0, all ? 5 : 50).map((l) => ({ text: l.text, o: person(l.who), who: l.who + ' · ' + Day.rel(l.day, S.today) }));
      const v = (x, none) => x || none, w = workOf(c.id), tx = c.tx || {}, yn = (x) => x || 'Not confirmed', day = (n) => (n ? Day.fmt(n, true) : 'Not added'), due = (k) => S.db.renewals.find((r) => r.clientId === c.id && r.kind === k);
      const from = { 'Corporate Tax': tx.ctFrom, VAT: tx.vatFrom }, fyStart = (end) => { const s = Day.addMonths(end, -12) + 1; return tx.inc && s < tx.inc + 200 ? tx.inc : s; };
      const years = !tx.fyEnd || tx.ct === 'No' ? [] : (tx.filed || []).slice(-2).map((f) => ({ end: f.end, on: f.on })).concat([0, 1, 2].map((i) => ({ end: Day.addMonths(tx.fyEnd, i * 12) }))).map((y) => { const d = Day.addMonths(y.end, 9), n = d - S.today, over = y.end < S.today; return { year: Day.date(y.end).getUTCFullYear() + (fyStart(y.end) === tx.inc ? ' (first year)' : ''), period: day(fyStart(y.end)) + ' to ' + day(y.end), due: day(d), status: y.on ? 'Filed' : n < 0 ? 'Late' : over ? 'Ready to file' : fyStart(y.end) > S.today ? 'Not started' : 'Year in progress', c: y.on ? 'green' : n < 0 ? 'red' : over ? 'amber' : fyStart(y.end) > S.today ? 'grey' : 'blue' }; });
      const taxCard = (title, reg, no, r, extra, note) => ({ title, from: day(from[title]), every: title === 'VAT' ? (tx.vat === 'Yes' ? (+tx.vatEvery === 1 ? 'Every month' : 'Every 3 months') : '–') : 'Once a year', reg: { Yes: 'Registered', No: 'Not registered' }[reg] || yn(reg), rc: reg === 'Yes' ? 'green' : reg === 'No' ? 'grey' : 'amber', no: v(no, 'Not added'), extra, due: r ? Day.fmt(r.expires, true) : reg === 'No' ? 'Nothing to file' : 'Needs dates', left: r ? left(r).text : '–', c: r ? renewC(left(r).n) : 'grey', note, file: () => renew(r.id), has: !!r });
      const people = mineOf(S.v.people).map((h) => { const r = S.db.renewals.find((x) => x.personId === h.id && !x.eid), idr = S.db.renewals.find((x) => x.personId === h.id && x.eid) || r; return { name: h.name, rel: [h.rel, h.nat].filter(Boolean).join(' · '), file: h.visa ? 'File ' + (h.file || 'not added') : '', uid: h.uid ? 'UID ' + h.uid : '', eidx: h.eid && idr ? 'Expires ' + Day.fmt(idr.expires, true) : '', reach: [h.email, h.phone].filter(Boolean).join(' · ') || 'No contact details', visa: h.visa || 'No visa', issued: h.issued != null ? Day.fmt(h.issued, true) : '–', exp: r ? Day.fmt(r.expires, true) : '', left: r ? left(r).text : h.visa ? 'Dates missing' : '–', c: r ? renewC(left(r).n) : h.visa ? 'amber' : 'grey', eid: h.eid || 'Not added', edit: () => FORMS.person(h.id) }; });
      const sentL = mineOf(S.v.sent).sort((a, b) => b.day - a.day).map((x) => Object.assign({}, x, { day: Day.fmt(x.day, true) })), docs = mineOf(S.v.docs).map((d) => ({ name: d.name, kind: d.kind, by: 'Added by ' + d.who + ', ' + Day.fmt(d.day, true), open: () => UI.toast('In this demo only the file name is kept.') }));
      const quotes = mineOf(S.v.quotes).slice().reverse().map((q) => ({ no: q.id, what: q.what, day: q.day ? Day.fmt(q.day, true) : '–', amount: money(q.amount), status: q.status, tone: { Accepted: 'green', Declined: 'grey' }[q.status] || 'amber' }));
      return {
        tabs: tabsOf(this, 'tab', ['Overview', 'Projects', 'Renewals', 'People and visas', 'Tax', 'Quotes and invoices', 'Documents', 'Activity']),
        show: { overview: all, projects: all || cur === 'Projects', renewals: all || cur === 'Renewals', invoices: all, quotes: cur === 'Quotes and invoices', people: cur === 'People and visas', tax: cur === 'Tax', docs: cur === 'Documents', acts: cur === 'Activity', log: all || (cur === 'Activity' && this.state.act !== 'Messages sent'), note: all || this.state.act === 'Work log', sent: cur === 'Activity' && this.state.act === 'Messages sent', side: all, main: cur !== 'Quotes and invoices' },
        acts: tabsOf(this, 'act', ['Work log', 'Messages sent', 'Changes']), logTitle: kind === 'change' ? 'Who changed what' : 'Work log', people, noH: !people.length, addPerson: () => FORMS.person('', c.id), sent: sentL, noS: !sentL.length, docs, noD: !docs.length, hasD: docs.length > 0, quotes, noQ: !quotes.length, hasQ: quotes.length > 0, hasI: invoices.length > 0, editTax: () => FORMS.tax(c.id), applyP: () => FORMS.apply({ client: c.id }),
        years, hasY: years.length > 0, fy: tx.fyEnd ? day(tx.inc && Day.addMonths(tx.fyEnd, -12) + 1 < tx.inc + 200 ? tx.inc : Day.addMonths(tx.fyEnd, -12) + 1) + ' to ' + day(tx.fyEnd) : 'Not added', inc: day(tx.inc),
        tax: [taxCard('Corporate Tax', tx.ct, tx.ctn, due('ct'), 'Due 9 months after the financial year ends', tx.ct === 'Yes' ? 'The client and the team are reminded.' : 'Only the team is reminded until the client is registered.'), taxCard('VAT', tx.vat, tx.vatn, due('vat'), tx.vatEnd ? 'Current period ends ' + day(tx.vatEnd) + '. Due 28 days later' : 'Due 28 days after each VAT period', tx.vat === 'Yes' ? 'The client and the team are reminded.' : '')],
        c: { id: c.id, name: c.name, ini: initials(c.short), c: { Mainland: 'blue', 'Free zone': 'purple', Offshore: 'amber' }[c.type] || 'green', tags: [c.type, c.auth, c.group].filter(Boolean), o: person(c.manager), contact: v(c.contact, 'No contact yet'), reach: [c.email, c.phone].filter(Boolean).join(' · ') || 'No email or phone yet', licence: v(c.licence, 'Not added'), form: v(c.form, 'Not added'), address: v(c.address, 'Not added'), since: day(tx.inc), country: v(c.country, ''), wa: v(c.whatsapp, 'Not added'), phone: v(c.phone, 'Not added'), mail: v(c.email, 'Not added'), notes: v(c.notes, 'None'), folder: c.folder, hasF: /^https:\/\//.test(c.folder || ''), noF: !/^https:\/\//.test(c.folder || ''), activity: v(c.activity, 'Not added'), manager: c.manager, tax: { Yes: 'Registered', No: 'Not registered' }[tx.ct] || 'Not confirmed', vat: { Yes: 'Registered', No: 'Not registered' }[tx.vat] || 'Not confirmed' },
        f: { status: w.status, c: w.c, renewal: dates.length ? dates[0].left : 'No dates yet', rc: dates.length ? dates[0].c : 'grey', unpaid: money(S.unpaid(c.id)) },
        decide: all && c.id === 'ZL-0001' && deals.some((d) => d.id === 'D11') && mineOf(S.v.projects).some((p) => p.id === 'P1' && p.stage < 4), seeDeal: () => PANEL.deal('D11'),
        projects, nP: projects.length, noP: !projects.length, dates, nR: dates.length, noR: !dates.length, invoices, noI: !invoices.length, owed: S.unpaid(c.id) ? 'Outstanding AED ' + money(S.unpaid(c.id)) : 'Nothing outstanding', log, noL: !log.length,
        edit: () => FORMS.editClient(c.id),
        add: (e) => { const i = document.querySelector('input[aria-label="Add a note"]'), t = i.value.trim(); if (!t) { i.focus(); return; } act(() => S.log(c.id, t), 'Added to the work log.'); }
      };
    }
  },
  Projects: class extends P_ {
    constructor(p) { super(p); this.state = { view: seen('Projects', 'Board'), q: '', who: '', sel: {} }; }
    renderVals() {
      const rows = S.v.projects.slice().sort((a, b) => a.stage - b.stage).filter((p) => !this.state.who || projectRow(p).o.name === this.state.who || S.steps(p.id).some((t) => !t.done && t.who === this.state.who)).map(projectRow)
        .filter((r) => this.match(this.state.who, r.title, r.client, r.process, r.stage)).map((r) => Object.assign(r, { setStage: (e) => POP.open(e, 'Status', PROJECT_STAGES.map((label, i) => ({ label, c: PROJECT_C[i], on: i === r.i })), (i) => moveProject(r.id, i)) }));
      const v = this.state.view, g = (key, label, c, l, add) => this.group(key, label, c, l, 'project', 'projects', { add, sum: money(l.reduce((a, r) => a + r.num, 0)), sumC: money(l.reduce((a, r) => a + r.costN, 0)), sumM: money(l.reduce((a, r) => a + r.marginN, 0)) }), sel = this.state.sel, ids = rows.filter((x) => sel[x.id]).map((x) => x.id), clear = () => this.setState({ sel: {} }), done = () => { this.state.sel = {}; };
      rows.forEach((x) => { x.sel = !!sel[x.id]; x.toggle = () => this.setState({ sel: Object.assign({}, this.state.sel, { [x.id]: !this.state.sel[x.id] }) }); });
      return Object.assign(this.bar(), { adm: S.admin, hasSel: v === 'Table' && ids.length > 0, selCount: ids.length, clear, applyTo: () => FORMS.apply({ ids, done }), setAll: () => UI.form('Set status for ' + ids.length + (ids.length === 1 ? ' project' : ' projects'), [{ k: 'i', label: 'Status', type: 'select', opts: PROJECT_STAGES.map((x, i) => [i, x]) }], 'Set status', (f) => { done(); act(() => ids.forEach((i) => S.moveProject(i, +f.i)), 'Status set to ' + PROJECT_STAGES[+f.i] + '.'); }, 'Completed also marks any open steps as done.'), views: this.views('Projects', ['Board', 'Table']), board: v === 'Board', table: v === 'Table', none: !rows.length,
        groups: [g('open', 'In delivery', 'blue', rows.filter((r) => r.i < 4), true), g('done', 'Completed', 'green', rows.filter((r) => r.i === 4))].filter((x) => x.rows.length),
        cols: PROJECT_STAGES.map((name, i) => { const cards = rows.filter((r) => r.i === i); return { i, name, c: PROJECT_C[i], cards, n: cards.length, empty: !cards.length }; }) });
    }
  },
  Tasks: class extends P_ {
    constructor(p) { super(p); this.state = { sel: {}, whose: 'Everyone', q: '', who: '', role: '', due: '', steps: 'Next steps' }; }
    renderVals() {
      const t = S.today, sel = this.state.sel, F = this.state, fits = { '': () => 1, late: (x) => x.due < t, today: (x) => x.due === t, week: (x) => x.due >= t && x.due <= t + 6, month: (x) => x.due >= t && x.due <= t + 30 }, all = S.openTasks(F.steps === 'All open tasks').filter((x) => (!F.role || x.role === F.role) && fits[F.due](x) && (this.state.whose === 'Everyone' || x.who === ME) && this.match(x.who, x.title, S.cname(x.clientId), x.role)), ids = all.filter((x) => sel[x.id]).map((x) => x.id), clear = () => this.setState({ sel: {} });
      const g = (label, c, f) => this.group(label, label, c, all.filter(f).map((x) => Object.assign(taskRow(x), { sel: !!sel[x.id], toggle: () => this.setState({ sel: Object.assign({}, sel, { [x.id]: !sel[x.id] }) }),
        setWho: (e) => POP.who(e, x.who, (n) => act((db) => { db.tasks.find((y) => y.id === x.id).who = n; }, 'Assigned to ' + n + '.')),
        setDue: () => UI.form('Change due date', [dayField('due', x.title, x.due)], 'Save', (v) => act((db) => { db.tasks.find((y) => y.id === x.id).due = dayOf(v.due); }, 'Now due ' + Day.fmt(dayOf(v.due)) + '.')) })), 'task', 'tasks', { every: all.filter(f).every((x) => sel[x.id]), pickAll: (e) => { const on = e.target.checked, o = Object.assign({}, sel); all.filter(f).forEach((x) => { o[x.id] = on; }); this.setState({ sel: o }); } });
      const n = ids.length, many = n + (n === 1 ? ' task' : ' tasks');
      return Object.assign(this.bar(), {
        whose: tabsOf(this, 'whose', ['Everyone', 'Mine']), steps: tabsOf(this, 'steps', ['Next steps', 'All open tasks']), roles: [['', 'All roles']].concat(ROLES.map((r) => [r, r])).map(([v, l]) => ({ v, l, on: v === F.role })), dues: [['', 'Any due date'], ['late', 'Late'], ['today', 'Due today'], ['week', 'Next 7 days'], ['month', 'Next 30 days']].map(([v, l]) => ({ v, l, on: v === F.due })), setRole: (e) => this.setState({ role: e.target.value, sel: {} }), setDueF: (e) => this.setState({ due: e.target.value, sel: {} }), groups: [g('Late', 'red', (x) => x.due < t), g('This week', 'blue', (x) => x.due >= t && x.due <= t + 6), g('Later', 'purple', (x) => x.due > t + 6)].filter((x) => x.rows.length), none: !all.length, hasSel: n > 0, selCount: n, clear,
        markDone: () => { this.state.sel = {}; act(() => ids.map((i) => S.finish(i)), (r) => (n === 1 ? r[0] : many + ' done. The next steps are now in the list.')); },
        assign: () => UI.form('Assign ' + many, [{ k: 'who', label: 'Assign to', type: 'select', opts: team() }], 'Assign', (v) => { this.state.sel = {}; act((db) => db.tasks.filter((x) => ids.includes(x.id)).forEach((x) => { x.who = v.who; }), many + ' assigned to ' + v.who + '.'); }),
        setDue: () => UI.form('Set due date for ' + many, [dayField('due', 'Due date', t + 1)], 'Set date', (v) => { this.state.sel = {}; act((db) => db.tasks.filter((x) => ids.includes(x.id)).forEach((x) => { x.due = dayOf(v.due); }), many + ' now due ' + Day.fmt(dayOf(v.due)) + '.'); })
      });
    }
  },
  Renewals: class extends P_ {
    constructor(p) { super(p); this.state = { q: '', who: '' }; }
    renderVals() {
      const all = S.v.renewals.slice().sort((a, b) => a.expires - b.expires).map((r) => ({ r, n: r.expires - S.today })), cnt = (f) => all.filter((x) => f(x.n)).length;
      const is = { over: (n) => n < 0, m1: (n) => n >= 0 && n <= 30, m3: (n) => n > 30 && n <= 90, later: (n) => n > 90 };
      const rows = all.map(({ r, n }) => {
        const D = S.stages().map((x) => x.d), next = D.find((s) => s < n), c = S.client(r.clientId), sent = D.filter((s) => s >= n).length;
        return { n, title: r.item, client: c.short, href: clientHref(c.id), o: person(c.manager), date: Day.fmt(r.expires, true), due: left(r).text, c: renewC(n), alerts: r.alerts ? 'Client and team' : 'Team only', ac: r.alerts ? 'sky' : '', setAlerts: (e) => alertPick(e, r), btn: r.kind ? 'Mark filed' : 'Mark renewed', who: r.personId ? S.db.people.find((x) => x.id === r.personId).name + ' · ' : '', ref: r.ref ? 'No. ' + r.ref + ' · ' : '', edit: () => FORMS.editRenewal(r.id), ladder: D.map((s) => (s === next ? 'n' : s >= n ? 'p' : '')), ladderLabel: sent + ' of ' + D.length + ' reminders sent', renew: () => renew(r.id) };
      }).filter((r) => this.match(r.o.name, r.title, r.client, r.who));
      const g = (k, label, c) => this.group(k, label, c, rows.filter((r) => is[k](r.n)), 'renewal', 'renewals');
      return Object.assign(this.bar(), { daysText: S.daysText(), s: { over: cnt(is.over), m1: cnt(is.m1), m3: cnt(is.m3), later: cnt(is.later) }, none: !rows.length, groups: [g('over', 'Overdue', 'red'), g('m1', 'Next 30 days', 'amber'), g('m3', '31 to 90 days', 'blue'), g('later', 'Later', 'green')].filter((x) => x.rows.length) });
    }
  },
  Processes: class extends P_ {
    constructor(p) { super(p); this.state = { pick: 0, sel: {} }; }
    renderVals() {
      const L = S.v.processes, k = Math.min(this.state.pick, L.length - 1), p = L[k], n = p.steps.length, at = (fn, msg) => { this.state.sel = {}; return act((db) => fn(db.processes[k].steps), msg); }, ids = p.steps.map((_, i) => i).filter((i) => this.state.sel[i]), cnt = ids.length + (ids.length === 1 ? ' step' : ' steps');
      return { list: L.map((x, i) => ({ name: x.name, n: x.steps.length, cls: i === k ? 'on' : '', pick: () => this.setState({ pick: i, sel: {} }) })), many: () => FORMS.steps(), hasSel: ids.length > 0, selCount: ids.length, clear: () => this.setState({ sel: {} }),
        bulkRole: () => UI.form('Set role for ' + cnt, [{ k: 'role', label: 'Role', type: 'select', opts: ROLES }], 'Set role', (v) => { const l = ids; this.state.sel = {}; act((db) => l.forEach((i) => { db.processes[k].steps[i].role = v.role; }), 'Role set to ' + v.role + '.'); }),
        bulkDay: () => UI.form('Set due day for ' + cnt, [{ k: 'day', label: 'Due (days after start)', type: 'number', req: true }], 'Set due day', (v) => { const l = ids; this.state.sel = {}; act((db) => l.forEach((i) => { db.processes[k].steps[i].day = Math.round(num(v.day)); }), 'Due day set to ' + Math.round(num(v.day)) + '.'); }),
        bulkDel: () => { if (ids.length === n) { UI.toast('A process needs at least one step.'); return; } const l = ids; this.state.sel = {}; act((db) => { db.processes[k].steps = db.processes[k].steps.filter((_, i) => !l.includes(i)); }, cnt + ' removed. Projects already running keep them.'); },
        cur: { name: p.name, isDef: p.def, notDef: !p.def, service: p.service, steps: p.steps.map((s, i) => ({ i: i + 1, sel: !!this.state.sel[i], toggle: () => this.setState({ sel: Object.assign({}, this.state.sel, { [i]: !this.state.sel[i] }) }), step: s.title, role: s.role, rc: ROLE_C[s.role] || '', day: s.day, first: i === 0, last: i === n - 1, only: n === 1, edit: () => FORMS.step(i),
          up: () => at((l) => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; [l[i - 1].day, l[i].day] = [l[i].day, l[i - 1].day]; }, 'Step moved up.'), down: () => at((l) => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; [l[i + 1].day, l[i].day] = [l[i].day, l[i + 1].day]; }, 'Step moved down.'), del: () => at((l) => l.splice(i, 1), 'Step removed. Projects already running keep it.') })) },
        makeDef: () => act((db) => db.processes.forEach((x) => { if (x.service === p.service) x.def = x.name === p.name; }), p.name + ' is now the default for ' + p.service + '.'),
        copy: () => FORMS.process(p.name), start: () => FORMS.project({ process: p.name }), apply: () => FORMS.apply({ process: p.name }) };
    }
  },
  Analytics: class extends P_ {
    renderVals() {
      const now = S.today, K = 1059, F = [9, 12, 15, 11, 14, 17, 13, 16, 19, 22, 18, 8], C = [.81, .79, .8, .84, .78, .77, .82, .79, .76, .78, .75, .77], Qt = [21, 18, 30, 24, 33, 28, 26, 37, 41, 46, 52, 44];
      const fresh = S.v.invoices.filter((i) => i.fresh).reduce((a, i) => a + i.amount, 0), vend = S.v.vendors.filter((x) => x.fresh && x.ok).reduce((a, x) => a + x.amount, 0), won = S.v.deals.filter((d) => d.stage === 4).length, lost = S.v.deals.filter((d) => d.stage === 5).length, qf = S.v.quotes.filter((q) => +q.id.slice(3) > 70).reduce((a, q) => a + q.amount, 0);
      const name = (m) => new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), base = Day.month(now);
      const M = F.map((f, i) => { const fee = Math.round((i === 0 ? 184250 - F.slice(1).reduce((a, x) => a + x * K, 0) : f * K) + (i === 11 ? fresh : 0)), cost = Math.round(f * K * C[i] + (i === 11 ? vend : 0)); return { m: name(base - 11 + i), fee, cost, quoted: Qt[i] * K + (i === 11 ? qf : 0) }; });
      const top = Math.max(...M.map((x) => Math.max(x.fee, x.cost))), sum = (k) => M.reduce((a, x) => a + x[k], 0), px = (x, t, h) => Math.max(x ? 3 : 0, Math.round(x / t * h)) + 'px', qtop = Math.max(...M.map((x) => x.quoted));
      const R = [{ m: 'Late', n: S.overdue().length, cls: 'late' }].concat(Array.from({ length: 12 }, (_, i) => ({ m: name(base + i), n: S.v.renewals.filter((r) => r.expires >= now && Day.month(r.expires) === base + i).length, cls: '' }))), rtop = Math.max(1, ...R.map((x) => x.n));
      const count = DEAL_STAGES.slice(0, 5).map((x, i) => S.v.deals.filter((d) => d.stage === i)), most = Math.max(1, ...count.map((l) => l.length));
      const sv = { 'Mainland Formation': 4, 'Free Zone Formation': 4, 'Golden Visa': 4, 'Visa Processing': 4, 'Visa Cancellation': 2, 'Licence Amendment': 2, 'Renewals': 1, 'Company Deregistration': 1 };
      S.v.projects.filter((p) => p.fresh).forEach((p) => { sv[p.process] = (sv[p.process] || 0) + 1; });
      const NW = [1, 1, 2, 1, 2, 2, 1, 1, 2, 3, 3, 3], DN = [0, 1, 1, 1, 2, 1, 2, 1, 1, 2, 3, 2]; NW[11] += S.v.projects.filter((p) => p.fresh).length; DN[11] += Math.max(0, S.v.projects.filter((p) => p.stage === 4).length - 4);
      const ptop = Math.max(...NW, ...DN), byS = PROJECT_STAGES.map((l, i) => S.v.projects.filter((p) => p.stage === i).length), bm = Math.max(1, ...byS);
      const sl = Object.entries(sv).sort((a, b) => b[1] - a[1]), sm = sl[0][1], fees = sum('fee'), cost = sum('cost');
      return { kpis: [['Fees invoiced', money(fees), 'blue'], ['Vendor cost', money(cost), 'amber'], ['Margin', money(fees - cost), 'green'], ['Margin of fees', Math.round((fees - cost) / fees * 100) + '%', 'green'], ['Unpaid invoices', money(S.unpaid()), 'red'], ['Open quotes', money(S.quoted()), 'purple'], ['Quotes won', Math.round((5 + won) / (15 + won + lost) * 100) + '%', 'blue']].map(([label, value, c]) => ({ label, value, c })),
        months: M.map((x) => ({ m: x.m, f: px(x.fee, top, 130), c: px(x.cost, top, 130), tip: x.m + ': fees ' + money(x.fee) + ', vendor cost ' + money(x.cost) + ', margin ' + money(x.fee - x.cost) })),
        rows: M.slice().reverse().map((x) => ({ m: x.m, q: money(x.quoted), f: money(x.fee), c: money(x.cost), g: money(x.fee - x.cost), p: Math.round((x.fee - x.cost) / x.fee * 100) + '%' })), tot: { q: money(sum('quoted')), f: money(fees), c: money(cost), g: money(fees - cost), p: Math.round((fees - cost) / fees * 100) + '%' },
        pm: M.map((x, i) => ({ m: x.m, f: px(NW[i], ptop, 110), c: px(DN[i], ptop, 110), tip: x.m + ': ' + NW[i] + ' new, ' + DN[i] + ' completed' })), status: PROJECT_STAGES.map((label, i) => ({ label, c: PROJECT_C[i], n: byS[i], pct: Math.round(byS[i] / bm * 100) + '%' })), quoted: M.map((x) => ({ m: x.m, h: px(x.quoted, qtop, 110), tip: x.m + ': AED ' + money(x.quoted) + ' quoted' })), ren: R.map((x) => ({ m: x.m, n: x.n || '', h: px(x.n, rtop, 100), cls: x.cls, tip: x.m + ': ' + x.n + (x.n === 1 ? ' renewal' : ' renewals') })),
        pipe: count.map((l, i) => ({ label: DEAL_STAGES[i], c: DEAL_C[i], n: l.length, sum: money(l.reduce((a, d) => a + d.value, 0) || '') || '–', pct: Math.round(l.length / most * 100) + '%' })), services: sl.map((x) => ({ label: x[0], n: x[1], pct: x[1] / sm * 100 + '%' })),
        csv: () => { const q = (x) => '"' + String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"'; const rows = [['Month', 'Quoted AED', 'Fees AED', 'Vendor cost AED', 'Margin AED']].concat(M.map((x) => [x.m, x.quoted, x.fee, x.cost, x.fee - x.cost])); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'zaklink-demo-analytics.csv'; a.click(); UI.toast('Monthly figures downloaded.'); } };
    }
  },
  Account: class extends P_ {
    renderVals() {
      const m = S.db.team.find((x) => x.name === ME) || S.db.team[0], yes = ['Yes', 'green'], no = ['No', ''], own = ['Own clients', 'amber'], all = ['All clients', 'green'], a = S.admin;
      const mine = S.v.clients.filter((c) => c.manager === ME), tasks = S.openTasks().filter((t) => t.who === ME), late = tasks.filter((t) => t.due < S.today).length, next = (id) => S.v.renewals.filter((r) => (id ? r.clientId === id : mine.some((c) => c.id === r.clientId))).sort((x, y) => x.expires - y.expires)[0], nr = next();
      const clients = mine.map((c) => { const r = next(c.id), w = workOf(c.id); return { k: r ? r.expires : 1e9, name: c.name, sub: [c.id, c.type, c.auth].filter(Boolean).join(' · '), href: clientHref(c.id), status: w.status, c: w.c, renewal: r ? (r.expires < S.today ? left(r).text : Day.fmt(r.expires, true)) : 'No dates yet', pc: r ? ({ grey: 'sky' }[left(r).tone] || left(r).tone) : '' }; }).sort((x, y) => x.k - y.k);
      return { me: person(ME), role: m.role, rc: ROLE_C[m.role] || '', signin: m.signin, isPw: m.signin !== 'Google', pw: m.signin === 'Google' ? 'Not needed, Google signs you in' : 'Set by you', password: () => FORMS.password(), email: m.email || 'Not added', phone: m.phone || 'Not added', edit: () => FORMS.me(),
        f: { clients: mine.length, tasks: tasks.length, late: late ? late + ' late' : 'None late', lc: late ? 'red' : 'green', renewal: nr ? left(nr).text : 'None', rc: nr ? renewC(left(nr).n) : 'grey' }, clients: clients.slice(0, 6), hasC: clients.length > 0, noC: !clients.length,
        can: [['Clients and projects', a ? all : own], ['Tasks and renewals', a ? all : own], ['Quotes and invoices', a ? all : own], ['Vendor costs and margin', a ? yes : no], ['Analytics', a ? yes : no], ['Processes and Settings', a ? yes : no]].map(([t, x]) => ({ t, v: x[0], c: x[1] })),
        as: staff().map((x) => Object.assign(person(x.name), { role: x.role, sees: x.role === 'Admin' ? 'Everything' : 'Own clients', sc: x.role === 'Admin' ? 'green' : 'amber', on: x.name === ME, off: x.name !== ME, pick: () => viewAs(x.name) })) };
    }
  },
  NoAccess: class extends P_ { renderVals() { return {}; } }
};
/* Demo only: look at the CRM the way another team member sees it */
function viewAs(name) { S.db.as = name; S._undo = null; S.save(); refresh(); Shell.refresh(); UI.toast(S.admin ? 'You are back as ' + name + '.' : 'You now see the CRM as ' + name + ': own clients only, no costs or Analytics.'); }
const ADMIN_ONLY = ['Processes', 'Analytics', 'Settings', 'Import'];
const GROK = ['Search clients', 'Read a client', 'Create a client', 'Update a client', 'Add a person', 'List services', 'List projects', 'Create a project', 'Update a project', 'Read analytics', 'List processes', 'Apply a process', 'List tasks', 'Assign a task', 'Complete a task', 'Log work', 'List upcoming renewals', 'Add a renewal', 'Update a renewal', 'Mark a renewal renewed'];
const NEEDS = {
  'Zoho Books': 'In this demo the invoices are sample data. To switch it on we need: an admin to approve access to your Zoho Books account.',
  'GoHighLevel': 'Your current contacts and deals can be imported into Sales once, so nothing is lost. The live link is only needed if you want to keep GoHighLevel. To switch it on we need: an API key from your GoHighLevel account.',
  'Email': 'Each reminder is sent once, every send is logged on the client page, and a failed send is tried again. To switch it on we need: the address reminders should come from, and access to set it up.',
  'Google sign-in': 'To switch it on we need: the list of team emails.',
  'Grok connector': 'To switch it on we need: an API key from your Grok account.',
  'WhatsApp Business': 'To switch it on we will need: a WhatsApp Business account approved by Meta.'
};
/* Settings, Import, menu and top bar keep their design text and get live parts added. */
function wire() {
  Object.entries(PAGES).forEach(([k, C]) => { if (ZK.defs[k]) ZK.def(k, C); });
  const more = (k, fn) => { const B = ZK.defs[k]; if (B) ZK.def(k, class extends B { renderVals() { return fn(super.renderVals(), this); } }); };
  more('Sidebar', (v) => { const l = S.late().length, o = S.overdue().length; return Object.assign(v, { k: { sales: S.openDeals().length, clients: S.v.clients.length, projects: S.v.projects.filter((p) => p.stage < 4).length, late: l, over: o }, adm: S.admin, me: person(ME), role: (S.db.team.find((x) => x.name === ME) || {}).role, day: Day.short(S.today) }); });
  more('TopBar', () => ({ any: NOTES().length > 0, find: () => FORMS.search() }));
  more('Settings', (v, self) => {
    if (!self.state.tab) self.state.tab = { '#reminders': 'Reminders', '#connections': 'Connections' }[location.hash] || 'Team and access';
    const tab = self.state.tab, open = S.openTasks();
    return Object.assign(v, { tabs: tabsOf(self, 'tab', ['Team and access', 'Reminders', 'Connections']), show: { team: tab === 'Team and access', rem: tab === 'Reminders', con: tab === 'Connections' },
      days: S.stages().map((x) => { const put = (k) => (e) => act((db) => { const l = S.stages(); l.find((y) => y.d === x.d)[k] = e.target.checked; db.settings.stages = l; }, 'Saved.'), label = x.d ? x.d + ' days before' : 'On the day'; return { label, client: x.client, team: x.team, onClient: put('client'), onTeam: put('team'), c: x.d > 30 ? 'blue' : x.d > 5 ? 'amber' : 'red', del: () => { if (S.stages().length < 2) { UI.toast('Keep at least one reminder day.'); return; } act((db) => { db.settings.stages = S.stages().filter((y) => y.d !== x.d); }, label + ' removed.'); } }; }), addDay: () => FORMS.stage(),
      team: S.db.team.map((m) => Object.assign({}, m, { tone: { Active: 'green', 'No access': 'grey' }[m.status] || 'amber', rc: ROLE_C[m.role] || '', mail: [m.email || 'Email not added', m.phone].filter(Boolean).join(' · '), al: m.alerts ? 'On' : 'Off', ac: m.alerts ? 'green' : '', sees: m.role === 'Admin' ? 'Everything' : 'Own clients only', nc: S.db.clients.filter((c) => c.manager === m.name).length, nt: open.filter((t) => t.who === m.name).length, o: person(m.name), manage: () => FORMS.manage(m.name) })), set: S.db.settings,
      save: (e) => { const t = e.target; act((db) => { db.settings[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value.trim(); }, 'Saved.'); },
      connections: v.connections.map((c, i) => Object.assign(c, { lc: ['blue', 'purple', 'green'][i % 3] }, c.name === 'Zoho Books' ? { status: 'Sample data', tone: 'amber', action: 'How it works' } : c.name === 'WhatsApp Business' ? { action: 'Details' } : {}, { open: () => (c.href !== '#' ? (location.href = c.href) : UI.modal(c.name, '<p class="zk-p">' + E(c.what) + '</p><p class="zk-note">' + E(NEEDS[c.name] || '') + '</p>' + (c.name === 'Grok connector' ? '<h3 class="zk-h">What Grok can do, 20 actions</h3><p class="zk-tags">' + GROK.map((g) => '<span class="tag">' + g + '</span>').join('') + '</p>' : ''), '<button class="zk-btn" data-close>OK</button>')) })) });
  });
  more('Import', (v) => { const list = v.checklist.map((c, i) => { const done = i in S.db.checklist ? S.db.checklist[i] : c.done; return { text: c.text, done, cls: done ? 'done' : '', toggle: (e) => { const on = e.target.checked; S.act((db) => { db.checklist[i] = on; }); refresh(); } }; }), n = list.filter((c) => c.done).length;
    return Object.assign(v, { map: v.map.concat([{ from: 'GoHighLevel contacts', to: 'Leads in Sales', check: 'Ready', tone: 'green' }, { from: 'GoHighLevel deals', to: 'Deals in Sales, with their stage', check: 'Map stages', tone: 'amber' }]), checklist: list, nd: n, pd: Math.round(n / list.length * 100) + '%', steps: v.steps.map((x, i) => ({ n: i + 1, label: x.label, state: i < 2 ? 'Done' : i === 2 ? 'Now' : 'Next', c: i < 2 ? 'green' : i === 2 ? 'amber' : 'grey' })) }); });
}

/* ---------- Buttons ---------- */
const ACTIONS = [
  [/^(New|\+ ?New)$/i, FORMS.newMenu], [/add lead/i, FORMS.lead], [/(new|add) task/i, FORMS.task], [/add client/i, FORMS.client], [/new project/i, () => FORMS.project()], [/create quote/i, () => FORMS.quote()], [/add document/i, FORMS.document], [/add renewal/i, FORMS.renewal],
  [/^log work$/i, FORMS.log], [/create invoice/i, () => FORMS.invoice()], [/add team member/i, FORMS.member], [/new process/i, () => FORMS.process()], [/add step/i, FORMS.step], [/forgot password/i, FORMS.forgot], [/notifications/i, FORMS.notes],
  [/import csv/i, () => UI.toast('CSV import comes with the real CRM. Use Add client to try it here.')],
  [/import into the crm|download report/i, () => UI.toast('This runs in the real CRM, with your Zoho Practice export.')],
  [/^email$/i, () => UI.toast('In the real CRM this writes an email to the contact.')], [/whatsapp/i, () => UI.toast('WhatsApp comes in a later phase.')]
];
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-demo]'); if (d) { e.preventDefault(); demo[d.dataset.demo](); return; }
  const el = e.target.closest('a,button');
  if (!el || el.closest('#zk-modal') || el.closest('#zk-toast') || el.dataset.zkClick !== undefined) return;
  if (el.tagName === 'A') { const h = el.getAttribute('href'); if (h && h !== '#') return; }
  e.preventDefault();
  const label = (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ').trim();
  const hit = ACTIONS.find(([re]) => re.test(label));
  if (hit) hit[1](label);
});
document.addEventListener('submit', (e) => { if (!e.target.closest('#zk-modal')) { e.preventDefault(); if (ZK.page === 'Login') location.href = 'dashboard.html'; } });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') UI.close();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && ZK.page !== 'Login') { e.preventDefault(); FORMS.search(); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input[aria-label="Add a note"]')) { e.preventDefault(); document.querySelector('[data-add-note]').click(); }
  if (e.key === 'Tab') { /* keep the keyboard inside an open panel */
    const m = document.getElementById('zk-modal'); if (!m) return;
    const f = [...m.querySelectorAll('a[href],button,input,select,textarea')].filter((x) => x.offsetParent), a = f[0], z = f[f.length - 1];
    if (!m.contains(document.activeElement)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});

/* ---------- Drag cards between columns ---------- */
let dragging = null;
const colOf = (e) => e.target.closest && e.target.closest('[data-col]');
document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-card]'); if (!c) return; dragging = c.dataset.card; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragging); setTimeout(() => c.classList.add('drag'), 0); });
document.addEventListener('dragover', (e) => { const c = colOf(e); if (!dragging || !c) return; e.preventDefault(); document.querySelectorAll('.kcol.over').forEach((x) => { if (x !== c) x.classList.remove('over'); }); c.classList.add('over'); });
document.addEventListener('drop', (e) => { const c = colOf(e); if (!dragging || !c) return; e.preventDefault(); const id = dragging; (ZK.page === 'Sales' ? moveDeal : moveProject)(id, +c.dataset.col); });
document.addEventListener('dragend', () => { dragging = null; document.querySelectorAll('.drag,.over').forEach((x) => x.classList.remove('drag', 'over')); });

/* Coming back with the browser's Back button, or after editing in another tab */
window.addEventListener('pageshow', (e) => { if (e.persisted) { S.load(); UI.close(); ZK.render(); } });
window.addEventListener('storage', (e) => { if (e.key === KEY) { S.load(); refresh(); } });

function start(page) {
  document.body.classList.add('pg-' + page);
  const made = S.load(); wire(); ZK.mount(page);
  if (made.length && page !== 'Login') UI.toast('While you were away the CRM did ' + made.length + (made.length === 1 ? ' thing' : ' things') + '. See Notifications.');
  if (!S.admin && ADMIN_ONLY.includes(page)) { location.replace('dashboard.html'); return; }
  if (page === 'Client' && Q.get('id') && !S.v.clients.some((c) => c.id === Q.get('id'))) location.replace('clients.html');
}
