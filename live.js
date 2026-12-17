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

const team = () => S.db.team.map((m) => [m.name, m.name + (m.name === ME ? '' : ' (' + m.role + ')')]);
const clientOpts = () => S.db.clients.map((c) => [c.id, c.short]);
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
  const out = [], od = S.overdue(), lt = S.late(), un = S.db.invoices.filter((i) => !i.paid);
  const names = (l) => [...new Set(l.map((x) => S.cname(x.clientId)))].slice(0, 3).join(', ');
  if (od.length) out.push([od.length + (od.length === 1 ? ' renewal' : ' renewals') + ' overdue', names(od), 'renewals.html', 'Open renewals']);
  if (lt.length) out.push([lt.length + (lt.length === 1 ? ' task is late' : ' tasks are late'), names(lt), 'tasks.html', 'Open tasks']);
  if (un.length) out.push([un.length + (un.length === 1 ? ' invoice' : ' invoices') + ' unpaid, AED ' + money(S.unpaid()), names(un), clientHref(un[0].clientId), 'Open client']);
  return out;
}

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
    { k: 'auth', label: 'Authority', type: 'select', opts: ['Dubai DET', 'IFZA', 'ADGM', 'Expo City Dubai', 'RAKEZ', 'DMCC', 'ICP', 'Other'] }, { k: 'contact', label: 'Main contact', ph: 'Full name' },
    { k: 'email', label: 'Email', type: 'email', ph: 'name@company.com' }, { k: 'phone', label: 'Phone', type: 'tel', ph: '+971' }, { k: 'manager', label: 'Account manager', type: 'select', opts: team() }
  ], 'Create client', (v) => act(() => S.addClient(v), (c) => c.short + ' created as ' + c.id + '.')),
  editClient: (id) => { const c = S.client(id); UI.form('Edit details', [
    { k: 'name', label: 'Name', val: c.name, req: true }, { k: 'licence', label: 'Licence no.', val: c.licence }, { k: 'activity', label: 'Activity', val: c.activity }, { k: 'manager', label: 'Account manager', type: 'select', opts: team(), val: c.manager },
    { k: 'tax', label: 'Corporate Tax', val: c.tax }, { k: 'vat', label: 'VAT', val: c.vat }, { k: 'contact', label: 'Main contact', val: c.contact }, { k: 'email', label: 'Email', type: 'email', val: c.email }, { k: 'phone', label: 'Phone', type: 'tel', val: c.phone },
    { k: 'alerts', label: 'Renewal reminders to the client', type: 'select', opts: [['1', 'On'], ['', 'Off, team only']], val: c.alerts ? '1' : '' }
  ], 'Save', (v) => act(() => { if (v.name !== c.name) v.short = v.name; v.alerts = !!v.alerts; Object.assign(S.client(id), v); }, 'Details saved.')); },
  project: (o) => { o = o || {}; UI.form('New project', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: o.client || here() }, { k: 'title', label: 'Project name', ph: 'Leave blank to use the process name' }, { k: 'process', label: 'Process', type: 'select', opts: procOpts(), val: o.process },
    dayField('start', 'Start date', S.today), { k: 'cost', label: 'Cost (AED)', type: 'number', ph: '0' }
  ], 'Create project', (v) => { const p = act(() => S.addProject(v.client, v.title || v.process, v.process, num(v.cost), dayOf(v.start)), (x) => 'Project created with ' + S.steps(x.id).length + ' steps.'); PANEL.project(p.id); }, 'Every step of the process becomes a task, with an owner and a due date.'); },
  task: () => UI.form('New task', [
    { k: 'title', label: 'Task', ph: 'What needs doing', req: true }, { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() },
    { k: 'who', label: 'Assign to', type: 'select', opts: team() }, dayField('due', 'Due date', S.today)
  ], 'Add task', (v) => act((db) => { const m = db.team.find((x) => x.name === v.who); db.tasks.push({ id: S.id('T'), projectId: '', clientId: v.client, title: v.title, role: m ? m.role : AM, who: v.who, order: 0, due: dayOf(v.due), done: false, doneOn: null }); }, 'Task added for ' + v.who + '.')),
  renewal: () => UI.form('New renewal', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() }, { k: 'item', label: 'Item', type: 'select', opts: ['Trade licence', 'Establishment card', 'Ejari', 'Residence visa', 'Emirates ID', 'Golden Visa', 'Insurance', 'VAT return', 'Corporate Tax return'] },
    dayField('issue', 'Issue date', S.today), { k: 'years', label: 'Term', type: 'select', opts: [['1', '1 year'], ['2', '2 years'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years']] }
  ], 'Add renewal', (v) => act((db) => { const r = { id: S.id('R'), clientId: v.client, item: v.item, expires: Day.addYears(dayOf(v.issue), +v.years) - 1, years: +v.years }; db.renewals.push(r); S.log(v.client, v.item + ' added to Renewals'); return r; }, (r) => 'Expires ' + Day.fmt(r.expires, true) + '. Reminders are scheduled.'), 'Expiry date = issue date + term − 1 day. Reminders go out 90, 60, 30, 15 and 5 days before, and on the day.'),
  log: () => UI.form('Log work', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: here() }, { k: 'text', label: 'What was done', type: 'textarea', ph: 'e.g. Submitted the visa application at the typing centre', req: true }
  ], 'Add to log', (v) => act(() => S.log(v.client, v.text), 'Added to the work log of ' + S.cname(v.client) + '.')),
  invoice: (id) => UI.form('New invoice', [
    { k: 'client', label: 'Client', type: 'select', opts: clientOpts(), val: id || here() }, { k: 'what', label: 'For', ph: 'e.g. Trade licence renewal', req: true }, { k: 'amount', label: 'Amount (AED)', type: 'number', ph: '0', req: true }
  ], 'Create invoice', (v) => act(() => S.addInvoice(v.client, v.what, num(v.amount)), (i) => i.id + ' created, AED ' + money(i.amount) + '.'), 'In the real CRM this creates the invoice in Zoho Books.'),
  member: () => UI.form('Add team member', [
    { k: 'name', label: 'Full name', req: true }, { k: 'email', label: 'Email', type: 'email', ph: 'name@zaklink.co', req: true }, { k: 'role', label: 'Role', type: 'select', opts: ROLES }, { k: 'signin', label: 'Signs in with', type: 'select', opts: ['Google', 'Email + password'] }
  ], 'Add member', (v) => act((db) => { db.team.push({ name: v.name, role: v.role, signin: v.signin, status: 'Invited' }); }, v.name + ' added. You can now assign work to them.'), 'Staff see only their own clients. Costs and Analytics are for admins only. No invite is sent from this demo.'),
  process: (copy) => UI.form(copy ? 'Duplicate process' : 'New process', [
    { k: 'name', label: 'Process name', ph: 'e.g. Employee visa (Mainland)', val: copy ? copy + ' (copy)' : '', req: true }, { k: 'from', label: 'Start from', type: 'select', opts: [['', 'Blank']].concat(procOpts().map((p) => [p, 'Copy of ' + p])), val: copy || '' }
  ], 'Create process', (v) => {
    if (procOpts().includes(v.name)) { UI.toast('There is already a process with that name.'); return; }
    act((db) => { const src = db.processes.find((p) => p.name === v.from); db.processes.push({ name: v.name, steps: src ? JSON.parse(JSON.stringify(src.steps)) : [{ title: 'First step', role: AM, day: 0 }] }); }, 'Process created.');
    ZK.inst.p.setState({ pick: S.db.processes.length - 1 });
  }),
  step: () => { const p = S.db.processes[ZK.inst.p.state.pick] || S.db.processes[0], last = p.steps[p.steps.length - 1]; UI.form('Add step', [
    { k: 'title', label: 'Step', ph: 'e.g. Medical test', req: true }, { k: 'role', label: 'Role', type: 'select', opts: ROLES }, { k: 'day', label: 'Due (days after start)', type: 'number', val: last ? last.day + 2 : 0 }
  ], 'Add step', (v) => act((db) => { db.processes.find((x) => x.name === p.name).steps.push({ title: v.title, role: v.role, day: Math.round(num(v.day)) }); }, 'Step added. New projects will include it.')); },
  forgot: () => UI.modal('Reset your password', '<p class="zk-p">In the real CRM, a reset link goes to your work email. This demo needs no password: just press Sign in.</p>', '<button class="zk-btn" data-close>OK</button>'),
  newMenu: () => {
    const items = [['lead', 'Lead', 'A new sales enquiry'], ['client', 'Client', 'A new company or person'], ['project', 'Project', 'Work for a client, from a process'], ['task', 'Task', 'A one-off to-do'], ['renewal', 'Renewal', 'A licence, visa or card with an expiry'], ['invoice', 'Invoice', 'A bill for a client'], ['log', 'Work log entry', 'Record what was done today']];
    const m = UI.modal('Create new', '<div class="zk-choices">' + items.map((x) => '<button class="zk-choice" data-f="' + x[0] + '"><strong>' + x[1] + '</strong><span>' + x[2] + '</span></button>').join('') + '</div>');
    m.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => FORMS[b.dataset.f](); });
  },
  notes: () => {
    const n = NOTES(), done = S.db.done.slice(0, 8);
    UI.modal('Notifications', (n.length ? '<ul class="zk-list">' + n.map((x) => '<li><strong>' + E(x[0]) + '</strong><span>' + E(x[1]) + '</span><a href="' + E(x[2]) + '">' + E(x[3]) + '</a></li>').join('') + '</ul>' : '<p class="zk-p">Nothing needs your attention.</p>') +
      (done.length ? '<h3 class="zk-h">Done for you</h3><ul class="zk-list">' + done.map((j) => row(j.what, '', Day.rel(j.day, S.today))).join('') + '</ul>' : ''));
  },
  search: () => {
    const m = UI.modal('Search', '<label class="zk-field">Find a client, deal, project or code<input type="search" id="zk-q" placeholder="e.g. Northgate or ZL-0001" autocomplete="off"></label><ul class="zk-list" id="zk-r" aria-live="polite"></ul>');
    const box = m.querySelector('#zk-q'), out = m.querySelector('#zk-r');
    const run = () => {
      const q = box.value.trim().toLowerCase(), hit = (...a) => a.some((x) => String(x || '').toLowerCase().includes(q));
      if (!q) { out.innerHTML = ''; return; }
      const r = S.db.clients.filter((c) => hit(c.name, c.short, c.id, c.contact, c.licence, c.phone, c.email)).map((c) => [c.short, 'Client · ' + c.id, 'c', c.id])
        .concat(S.db.deals.filter((d) => d.stage !== 4 && hit(d.name, d.service, d.phone, d.email)).map((d) => [d.name, 'Deal · ' + d.service, 'd', d.id]))
        .concat(S.db.projects.filter((p) => hit(p.title, S.cname(p.clientId))).map((p) => [p.title, 'Project · ' + S.cname(p.clientId), 'p', p.id])).slice(0, 12);
      out.innerHTML = r.length ? r.map((x) => '<li><button class="zk-hit" data-k="' + x[2] + '" data-id="' + E(x[3]) + '"><strong>' + E(x[0]) + '</strong><span>' + E(x[1]) + '</span></button></li>').join('') : '<li><span>Nothing found.</span></li>';
      out.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => (b.dataset.k === 'c' ? (location.href = clientHref(b.dataset.id)) : b.dataset.k === 'd' ? PANEL.deal(b.dataset.id) : PANEL.project(b.dataset.id)); });
    };
    box.oninput = run; box.onkeydown = (e) => { if (e.key === 'Enter') { const b = out.querySelector('[data-k]'); if (b) b.click(); } };
  }
};

/* ---------- Panels ---------- */
const stageBtns = (names, cur, label) => '<div class="zk-stages" role="group" aria-label="' + label + '">' + names.map((n, i) => '<button data-stage="' + i + '"' + (i === cur ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + n + '</button>').join('') + '</div>';
const PANEL = {
  deal(id, keep) {
    const d = S.deal(id); if (!d) { UI.close(); return; }
    const open = d.stage < 4, contact = [d.phone, d.email].filter(Boolean).join(' · ');
    const m = UI.modal(d.name, '<p class="zk-p">' + E(d.service) + '<br><span>' + E('From ' + d.source + ', looked after by ' + d.owner + (contact ? ' · ' + contact : '')) + '</span></p>' +
      stageBtns(DEAL_STAGES.slice(0, 5), d.stage, 'Stage') +
      (open ? '<form id="zk-form" class="zk-grid">' + [{ k: 'step', label: 'Next step', val: d.step, req: true }, dayField('due', 'When', d.due), { k: 'value', label: 'Quote (AED)', type: 'number', val: d.value || '', ph: 'Not quoted yet' }, { k: 'owner', label: 'Owner', type: 'select', opts: team(), val: d.owner }].map((f) => UI.field(f)).join('') + '</form>'
        : '<p class="zk-note">' + (d.stage === 4 ? 'Won' + (d.wonOn ? ' on ' + Day.fmt(d.wonOn) : '') + (d.value ? ', AED ' + money(d.value) : '') + '.' : 'This deal was lost. Pick a stage to reopen it.') + '</p>') +
      '<h3 class="zk-h">History</h3><ul class="zk-list">' + d.log.slice().reverse().slice(0, 8).map((l) => row(l.text, '', Day.rel(l.day, S.today))).join('') + '</ul>',
      open ? '<button class="zk-btn ghost" data-a="lost">Mark lost</button><button class="zk-btn ghost" type="submit" form="zk-form">Save</button><button class="zk-btn" data-a="won">Won</button>' : d.clientId ? '<a class="zk-btn" href="' + clientHref(d.clientId) + '">Open client</a>' : '', keep);
    UI.redraw = () => PANEL.deal(id, true);
    m.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => moveDeal(id, +b.dataset.stage); });
    const f = m.querySelector('form'); if (f) f.onsubmit = (e) => { e.preventDefault(); const v = UI.values(f); act(() => { Object.assign(S.deal(id), { step: v.step, due: dayOf(v.due), value: num(v.value), owner: v.owner }); }, 'Saved.'); };
    const on = (a, fn) => { const b = m.querySelector('[data-a="' + a + '"]'); if (b) b.onclick = fn; };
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
    const m = UI.modal(p.title, '<p class="zk-p"><a href="' + clientHref(p.clientId) + '">' + E(S.cname(p.clientId)) + '</a><br><span>' + E(p.process + (p.cost ? ' · AED ' + money(p.cost) : '') + ' · ' + done + ' of ' + steps.length + ' steps done') + '</span></p>' +
      stageBtns(PROJECT_STAGES, p.stage, 'Stage') +
      '<h3 class="zk-h">Steps</h3><ul class="zk-list">' + steps.map((t) => '<li class="zk-row"><label><input type="checkbox" class="check" data-t="' + t.id + '"' + (t.done ? ' checked' : '') + '><span class="' + (t.done ? 'was' : t === next ? 'next' : '') + '">' + E(t.title) + '<small>' + E(t.who) + '</small></span></label><em class="' + (t.done ? '' : t === next ? tone(t.due) : '') + '">' + E(t.done ? 'Done' : t === next ? dueText(t.due) : Day.fmt(t.due)) + '</em></li>').join('') + '</ul>',
      '<a class="zk-btn ghost" href="' + clientHref(p.clientId) + '">Open client</a>', keep);
    UI.redraw = () => PANEL.project(id, true);
    m.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => moveProject(id, +b.dataset.stage); });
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
function renew(id) {
  act((db) => { const r = db.renewals.find((x) => x.id === id); do { r.expires = Day.addYears(r.expires, r.years); } while (r.expires < S.today); S.log(r.clientId, r.item + ' renewed until ' + Day.fmt(r.expires, true)); return r; }, (r) => r.item + ' renewed until ' + Day.fmt(r.expires, true) + '. New reminders are set.');
}
const demo = {
  next() { UI.hush(); const made = S.nextDay(); ZK.render(); PANEL.day(made); },
  reset() {
    const m = UI.modal('Start again?', '<p class="zk-p">This clears everything you added or changed in the demo and puts the sample data back.</p>', '<button class="zk-btn ghost" data-close>Cancel</button><button class="zk-btn" data-a="ok">Start again</button>');
    m.querySelector('[data-a="ok"]').onclick = () => { S.reset(); UI.close(); if (ZK.page === 'Client' && !S.client(Q.get('id'))) location.href = 'clients.html'; else { refresh(); UI.toast('The demo is back to the start.'); } };
  }
};

/* ---------- Pages ---------- */
const tabsOf = (self, key, names) => names.map((label) => ({ label, on: self.state[key] === label ? 'true' : 'false', pick: () => self.setState({ [key]: label }) }));
const projectRow = (p) => {
  const st = S.steps(p.id), done = st.filter((t) => t.done).length, bills = S.db.invoices.filter((i) => i.projectId === p.id), inv = bills.some((i) => !i.paid);
  return { id: p.id, title: p.title, client: S.cname(p.clientId), stage: PROJECT_STAGES[p.stage], tone: p.stage === 2 || p.stage === 3 ? 'amber' : 'grey', tasks: done + ' / ' + st.length, pct: Math.round(done / (st.length || 1) * 100) + '%', cost: money(p.cost) || '—', open: p.stage < 4, unpaid: inv, bill: inv ? 'Invoice unpaid' : bills.length || (p.cost && !p.fresh) ? 'Paid' : 'No invoice yet', billTone: inv ? 'amber' : 'grey', show: () => PANEL.project(p.id) };
};
class P_ extends DCLogic {}
const PAGES = {
  Main: class extends P_ {
    renderVals() {
      const t = S.today, h = new Date().getHours(), mine = S.openTasks().filter((x) => x.who === ME), up = S.upcoming(7);
      return {
        date: Day.long(t), hello: 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening') + ', Firas', left: mine.length,
        kpis: [{ value: S.overdue().length, label: 'Renewals overdue', tone: S.overdue().length ? 'red' : '', href: 'renewals.html' }, { value: money(S.quoted()), label: 'Open quotes, AED', tone: '', href: 'sales.html' }, { value: money(S.unpaid()), label: 'Unpaid invoices, AED', tone: '', href: 'analytics.html' }],
        tasks: mine.slice(0, 5).map((x) => ({ title: x.title, where: S.cname(x.clientId), href: clientHref(x.clientId), due: dueText(x.due), tone: tone(x.due), done: false, strike: 'none', ink: '#3A3A40', toggle: () => act(() => S.finish(x.id), (m) => m) })),
        renewals: S.db.renewals.slice().sort((a, b) => a.expires - b.expires).slice(0, 3).map((r) => ({ item: r.item, client: S.cname(r.clientId), href: clientHref(r.clientId), due: left(r).text, tone: left(r).tone })),
        follow: S.openDeals().sort((a, b) => a.due - b.due).slice(0, 3).map((d) => ({ who: d.name, what: d.step, when: dueText(d.due), tone: tone(d.due), show: () => PANEL.deal(d.id) })),
        auto: up.slice(0, 4).map((j) => ({ when: Day.rel(j.day, t), kind: j.kind, what: j.what })), more: up.length > 4, all: 'See all ' + up.length, showAll: () => PANEL.upcoming(), next: () => demo.next()
      };
    }
  },
  Sales: class extends P_ {
    constructor(p) { super(p); this.state = { view: 'Board' }; }
    renderVals() {
      const D = S.db.deals.map((d) => ({ id: d.id, name: d.name, service: d.service, stageI: d.stage, stage: DEAL_STAGES[d.stage], stageTone: 'grey', num: d.value, value: money(d.value || ''), source: d.source, due: d.due,
        step: d.stage === 4 ? 'Won ' + Day.fmt(d.wonOn) : d.step, next: d.stage < 4 ? d.step + ' · ' + dueText(d.due) : 'Won ' + Day.fmt(d.wonOn), when: d.stage < 4 ? dueText(d.due) : '', tone: d.stage < 4 ? tone(d.due) : 'grey', show: () => PANEL.deal(d.id) })).sort((a, b) => a.due - b.due);
      const v = this.state.view;
      return { views: tabsOf(this, 'view', ['Board', 'List']), board: v === 'Board', list: v === 'List', summary: S.openDeals().length + ' open deals · AED ' + (money(S.quoted()) || 0) + ' quoted',
        cols: DEAL_STAGES.slice(0, 5).map((name, i) => { const cards = D.filter((d) => d.stageI === i); return { i, name, tone: '', cards, n: cards.length, sum: money(cards.reduce((a, c) => a + c.num, 0) || ''), empty: !cards.length }; }),
        rows: D.filter((d) => d.stageI < 4).concat(D.filter((d) => d.stageI > 3)).map((d) => Object.assign({}, d, { next: d.when })) };
    }
  },
  Clients: class extends P_ {
    constructor(p) { super(p); this.state = { f: 'All', q: '' }; }
    renderVals() {
      const f = this.state.f, q = this.state.q.trim().toLowerCase();
      const rows = S.db.clients.filter((c) => (f === 'All' || c.type === f) && (!q || [c.name, c.short, c.id, c.group, c.contact, c.licence].some((x) => String(x || '').toLowerCase().includes(q)))).map((c) => {
        const r = S.db.renewals.filter((x) => x.clientId === c.id).sort((a, b) => a.expires - b.expires)[0], p = S.db.projects.filter((x) => x.clientId === c.id && x.stage < 4);
        return { name: c.name, code: c.id, sub: c.group ? ' · ' + c.group : '', auth: c.auth || '—', href: clientHref(c.id), work: p.length ? p[0].title + (p.length > 1 ? ' +' + (p.length - 1) : '') : 'No open work', renewal: r ? (r.expires < S.today ? left(r).text : Day.fmt(r.expires, true)) : 'No dates yet', tone: r ? left(r).tone : 'amber', unpaid: money(S.unpaid(c.id) || '') || '—' };
      });
      return { total: S.db.clients.length, tabs: tabsOf(this, 'f', ['All'].concat(CLIENT_TYPES)), q: this.state.q, type: (e) => this.setState({ q: e.target.value }), rows, none: !rows.length };
    }
  },
  Client: class extends P_ {
    constructor(p) { super(p); this.state = { tab: 'Overview' }; }
    renderVals() {
      const c = S.client(Q.get('id')) || S.db.clients[0], cur = this.state.tab, all = cur === 'Overview', mineOf = (l) => l.filter((x) => x.clientId === c.id);
      document.title = 'ZAKLINK CRM · ' + c.short;
      const deals = mineOf(S.db.deals).filter((d) => d.stage < 4);
      const projects = mineOf(S.db.projects).sort((a, b) => (a.stage === 4) - (b.stage === 4) || b.started - a.started).map((p) => { const r = projectRow(p); return { name: r.title, meta: p.process + (p.cost ? ' · AED ' + money(p.cost) : ''), tasks: r.tasks, status: r.stage, tone: r.tone, show: r.show }; });
      deals.forEach((d) => projects.splice(projects.filter((p) => p.status !== 'Completed').length, 0, { name: d.service, meta: 'In Sales' + (d.value ? ' · AED ' + money(d.value) : ''), tasks: '', status: DEAL_STAGES[d.stage], tone: 'amber', show: () => PANEL.deal(d.id) }));
      const dates = mineOf(S.db.renewals).sort((a, b) => a.expires - b.expires).map((r) => ({ item: r.item, date: Day.fmt(r.expires, true), left: left(r).text, tone: left(r).tone, renew: () => renew(r.id) }));
      const invoices = mineOf(S.db.invoices).slice().reverse().map((i) => ({ no: i.id, what: i.what, amount: money(i.amount), status: i.paid ? 'Paid' : 'Unpaid', tone: i.paid ? 'grey' : 'amber', open: !i.paid, pay: () => act(() => { const x = S.db.invoices.find((y) => y.id === i.id); x.paid = true; S.log(x.clientId, x.id + ' paid, AED ' + money(x.amount)); }, i.id + ' marked as paid. In the real CRM this comes from Zoho Books.') }));
      const log = mineOf(S.db.log).map((l, i) => Object.assign({ i }, l)).sort((a, b) => b.day - a.day || b.i - a.i).slice(0, all ? 5 : 50).map((l) => ({ text: l.text, who: l.who + ' · ' + Day.rel(l.day, S.today) }));
      const v = (x, none) => x || none;
      return {
        tabs: tabsOf(this, 'tab', ['Overview', 'Projects', 'Renewals', 'Invoices', 'Work log']),
        show: { overview: all, projects: all || cur === 'Projects', renewals: all || cur === 'Renewals', invoices: all || cur === 'Invoices', log: all || cur === 'Work log' },
        c: { id: c.id, name: c.name, sub: [c.type, c.auth, c.group].filter(Boolean).join(' · '), contact: v(c.contact, 'No contact yet'), reach: [c.email, c.phone].filter(Boolean).join(' · ') || 'No email or phone yet', licence: v(c.licence, 'Not added'), activity: v(c.activity, 'Not added'), manager: c.manager, tax: v(c.tax, 'Not confirmed'), vat: v(c.vat, 'Not confirmed') },
        decide: all && c.id === 'ZL-0001' && deals.some((d) => d.id === 'D11') && mineOf(S.db.projects).some((p) => p.id === 'P1' && p.stage < 4), seeDeal: () => PANEL.deal('D11'),
        projects, nP: projects.length, noP: !projects.length, dates, nR: dates.length, noR: !dates.length, invoices, noI: !invoices.length, owed: S.unpaid(c.id) ? 'Outstanding AED ' + money(S.unpaid(c.id)) : 'Nothing outstanding', log, noL: !log.length,
        edit: () => FORMS.editClient(c.id),
        add: (e) => { const i = document.querySelector('input[aria-label="Add a note"]'), t = i.value.trim(); if (!t) { i.focus(); return; } act(() => S.log(c.id, t), 'Added to the work log.'); }
      };
    }
  },
  Projects: class extends P_ {
    constructor(p) { super(p); this.state = { view: 'Board' }; }
    renderVals() {
      const rows = S.db.projects.slice().sort((a, b) => a.stage - b.stage).map((p) => Object.assign(projectRow(p), { i: p.stage })), v = this.state.view;
      return { views: tabsOf(this, 'view', ['Board', 'List']), board: v === 'Board', list: v === 'List', rows,
        cols: PROJECT_STAGES.map((name, i) => { const cards = rows.filter((r) => r.i === i); return { i, name, tone: '', cards, n: cards.length, empty: !cards.length }; }) };
    }
  },
  Tasks: class extends P_ {
    constructor(p) { super(p); this.state = { sel: {}, whose: 'Everyone' }; }
    renderVals() {
      const t = S.today, all = S.openTasks().filter((x) => this.state.whose === 'Everyone' || x.who === ME), sel = this.state.sel, ids = all.filter((x) => sel[x.id]).map((x) => x.id), clear = () => this.setState({ sel: {} });
      const g = (label, tn, f) => { const rows = all.filter(f).map((x) => ({ title: x.title, where: S.cname(x.clientId) + (x.projectId ? ' · ' + S.project(x.projectId).process : ''), href: clientHref(x.clientId), who: x.who, due: dueText(x.due), tone: tone(x.due), sel: !!sel[x.id], toggle: () => this.setState({ sel: Object.assign({}, sel, { [x.id]: !sel[x.id] }) }) })); return { label, tone: tn, rows, n: rows.length }; };
      const n = ids.length, many = n + (n === 1 ? ' task' : ' tasks'), each = (fn) => { this.state.sel = {}; act((db) => db.tasks.filter((x) => ids.includes(x.id)).forEach(fn), null); };
      return {
        whose: tabsOf(this, 'whose', ['Mine', 'Everyone']), groups: [g('Late', 'red', (x) => x.due < t), g('This week', '', (x) => x.due >= t && x.due <= t + 6), g('Later', '', (x) => x.due > t + 6)].filter((x) => x.n), none: !all.length, hasSel: n > 0, selCount: n, clear,
        markDone: () => { this.state.sel = {}; act(() => ids.map((i) => S.finish(i)), (r) => (n === 1 ? r[0] : many + ' done. The next steps are now in the list.')); },
        assign: () => UI.form('Assign ' + many, [{ k: 'who', label: 'Assign to', type: 'select', opts: team() }], 'Assign', (v) => { this.state.sel = {}; act((db) => db.tasks.filter((x) => ids.includes(x.id)).forEach((x) => { x.who = v.who; }), many + ' assigned to ' + v.who + '.'); }),
        setDue: () => UI.form('Set due date for ' + many, [dayField('due', 'Due date', t + 1)], 'Set date', (v) => { this.state.sel = {}; act((db) => db.tasks.filter((x) => ids.includes(x.id)).forEach((x) => { x.due = dayOf(v.due); }), many + ' now due ' + Day.fmt(dayOf(v.due)) + '.'); })
      };
    }
  },
  Renewals: class extends P_ {
    renderVals() {
      const L = S.db.renewals.slice().sort((a, b) => a.expires - b.expires).map((r) => ({ r, n: r.expires - S.today })), cnt = (f) => L.filter((x) => f(x.n)).length;
      return { s: { over: cnt((n) => n < 0), m1: cnt((n) => n >= 0 && n <= 30), m3: cnt((n) => n > 30 && n <= 90), later: cnt((n) => n > 90) }, rows: L.map(({ r, n }) => {
        const next = REMIND.find((s) => s < n), c = S.client(r.clientId), sent = REMIND.filter((s) => s >= n && n <= 90).length;
        return { item: r.item, client: c.short, href: clientHref(c.id), date: Day.fmt(r.expires, true), due: left(r).text, tone: left(r).tone, alerts: c.alerts ? '' : 'Team only', ladder: REMIND.map((s) => (s === next ? 'n' : s >= n ? 'p' : '')), ladderLabel: sent + ' of 6 reminders sent', renew: () => renew(r.id) };
      }) };
    }
  },
  Processes: class extends P_ {
    constructor(p) { super(p); this.state = { pick: 0 }; }
    renderVals() {
      const L = S.db.processes, k = Math.min(this.state.pick, L.length - 1), p = L[k];
      return { list: L.map((x, i) => ({ name: x.name, n: x.steps.length, cls: i === k ? 'on' : '', pick: () => this.setState({ pick: i }) })), cur: { name: p.name, steps: p.steps.map((s, i) => ({ i: i + 1, step: s.title, role: s.role, day: s.day })) }, copy: () => FORMS.process(p.name), apply: () => FORMS.project({ process: p.name }) };
    }
  },
  Analytics: class extends P_ {
    renderVals() {
      const fresh = S.db.invoices.filter((i) => i.fresh).reduce((a, i) => a + i.amount, 0), won = S.db.deals.filter((d) => d.stage === 4).length, lost = S.db.deals.filter((d) => d.stage === 5).length;
      const base = [9, 12, 15, 11, 14, 17, 13, 16, 19, 22, 18, 8], now = Day.date(S.today), v = base.map((x, i) => x + (i === 11 ? fresh / 1059 : 0)), top = Math.max(...v);
      const count = DEAL_STAGES.slice(0, 5).map((s, i) => S.db.deals.filter((d) => d.stage === i).length), most = Math.max(1, ...count);
      const sv = { 'Mainland Formation': 4, 'Free Zone Formation': 4, 'Golden Visa': 4, 'Visa Processing': 4, 'Visa Cancellation': 2, 'Licence Amendment': 2, 'Renewals': 1, 'Company Deregistration': 1 };
      S.db.projects.filter((p) => p.fresh).forEach((p) => { sv[p.process] = (sv[p.process] || 0) + 1; });
      const sl = Object.entries(sv).sort((a, b) => b[1] - a[1]), sm = sl[0][1];
      return { t: { fees: money(184250 + fresh), unpaid: money(S.unpaid()), quotes: money(S.quoted()), won: Math.round((5 + won) / (15 + won + lost) * 100) + '%' },
        months: v.map((x, i) => ({ m: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), h: Math.round(x / top * 120) + 'px', cls: i === 11 ? 'cur' : '' })),
        pipe: count.map((n, i) => ({ label: DEAL_STAGES[i], n, pct: Math.round(n / most * 100) + '%' })), services: sl.map((s) => ({ label: s[0], n: s[1], pct: s[1] / sm * 100 + '%' })),
        csv: () => { const q = (x) => '"' + String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"'; const rows = [['Invoice', 'Client', 'For', 'Amount AED', 'Date', 'Status']].concat(S.db.invoices.map((i) => [i.id, S.cname(i.clientId), i.what, i.amount, Day.iso(i.day), i.paid ? 'Paid' : 'Unpaid'])); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'zaklink-demo-invoices.csv'; a.click(); UI.toast('Invoice list downloaded.'); } };
    }
  }
};
const NEEDS = {
  'Zoho Books': 'In this demo the invoices are sample data. To switch it on we need: an admin to approve access to your Zoho Books account.',
  'GoHighLevel': 'Only if you want to keep it. To switch it on we need: an API key from your GoHighLevel account.',
  'Email': 'To switch it on we need: the address reminders should come from, and access to set it up.',
  'Google sign-in': 'To switch it on we need: the list of team emails.',
  'Grok connector': 'To switch it on we need: an API key from your Grok account.',
  'WhatsApp Business': 'Planned for a later phase. It needs a WhatsApp Business account approved by Meta.'
};
/* Settings, Import, menu and top bar keep their design text and get live parts added. */
function wire() {
  Object.entries(PAGES).forEach(([k, C]) => { if (ZK.defs[k]) ZK.def(k, C); });
  const more = (k, fn) => { const B = ZK.defs[k]; if (B) ZK.def(k, class extends B { renderVals() { return fn(super.renderVals(), this); } }); };
  more('Sidebar', (v) => { const l = S.late().length, o = S.overdue().length; return Object.assign(v, { k: { sales: S.openDeals().length, clients: S.db.clients.length, projects: S.db.projects.filter((p) => p.stage < 4).length, late: l, over: o }, day: Day.short(S.today) }); });
  more('TopBar', () => ({ any: NOTES().length > 0, find: () => FORMS.search() }));
  more('Settings', (v) => Object.assign(v, { team: S.db.team.map((m) => Object.assign({ tone: m.status === 'Active' ? 'grey' : 'amber' }, m)), set: S.db.settings,
    save: (e) => { const t = e.target; act((db) => { db.settings[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value.trim(); }, 'Saved.'); },
    connections: v.connections.map((c) => Object.assign(c, c.name === 'Zoho Books' ? { status: 'Sample data', tone: 'amber', action: 'How it works' } : c.name === 'WhatsApp Business' ? { action: 'Details' } : {}, { open: () => (c.href !== '#' ? (location.href = c.href) : UI.modal(c.name, '<p class="zk-p">' + E(c.what) + '</p><p class="zk-note">' + E(NEEDS[c.name] || '') + '</p>', '<button class="zk-btn" data-close>OK</button>')) })) }));
  more('Import', (v) => Object.assign(v, { checklist: v.checklist.map((c, i) => { const done = i in S.db.checklist ? S.db.checklist[i] : c.done; return { text: c.text, done, color: done ? '#77736C' : '#3A3A40', toggle: (e) => { const on = e.target.checked; S.act((db) => { db.checklist[i] = on; }); refresh(); } }; }) }));
}

/* ---------- Buttons ---------- */
const ACTIONS = [
  [/^(New|\+ ?New)$/i, FORMS.newMenu], [/add lead/i, FORMS.lead], [/new task/i, FORMS.task], [/add client/i, FORMS.client], [/new project|apply a process/i, () => FORMS.project()], [/add renewal/i, FORMS.renewal],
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
  const made = S.load(); wire(); ZK.mount(page);
  if (made.length && page !== 'Login') UI.toast('While you were away the CRM did ' + made.length + (made.length === 1 ? ' thing' : ' things') + '. See Notifications.');
  if (page === 'Client' && Q.get('id') && !S.client(Q.get('id'))) location.replace('clients.html');
}
