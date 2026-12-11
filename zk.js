/* ZAKLINK CRM demo: tiny renderer for the design screens, plus demo actions. */
class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); ZK.render(); }
}

const ZK = {
  defs: {}, inst: {}, trees: {}, handlers: [], root: null,
  def(name, C) { this.defs[name] = C; },
  tree(name) {
    if (this.trees[name]) return this.trees[name];
    const src = document.getElementById('t-' + name).textContent;
    const re = /<(\/?)(sc-for|sc-if|dc-import)\b([^>]*)>/g;
    const top = { kids: [] }, stack = [top];
    let last = 0, m;
    const attrs = (s) => { const o = {}; s.replace(/([\w$-]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; }); return o; };
    while ((m = re.exec(src))) {
      const cur = stack[stack.length - 1];
      if (m.index > last) cur.kids.push({ t: 'raw', s: src.slice(last, m.index) });
      last = re.lastIndex;
      if (m[1]) { if (m[2] !== 'dc-import') stack.pop(); continue; }
      const a = attrs(m[3]);
      if (m[2] === 'dc-import') { cur.kids.push({ t: 'imp', a }); continue; }
      const node = { t: m[2] === 'sc-for' ? 'for' : 'if', a, kids: [] };
      cur.kids.push(node); stack.push(node);
    }
    if (last < src.length) top.kids.push({ t: 'raw', s: src.slice(last) });
    return (this.trees[name] = top.kids);
  },
  path(v) { const m = /^\{\{\s*([\w.$]+)\s*\}\}$/.exec(v || ''); return m ? m[1] : null; },
  get(scope, p) {
    if (p === 'true') return true; if (p === 'false') return false;
    return p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  },
  truthy(v) { return !!v && v !== 'false'; },
  esc(v) { return v == null ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
  raw(s, scope) {
    s = s.replace(/\son([A-Z]\w*)="\{\{([\w.$]+)\}\}"/g, (_, ev, p) => {
      const fn = this.get(scope, p); if (typeof fn !== 'function') return '';
      return ' data-zk-' + ev.toLowerCase() + '="' + (this.handlers.push(fn) - 1) + '"';
    });
    s = s.replace(/\s(checked|disabled|selected)="\{\{([\w.$]+)\}\}"/g, (_, a, p) => (this.truthy(this.get(scope, p)) ? ' ' + a : ''));
    return s.replace(/\{\{([\w.$]+)\}\}/g, (_, p) => this.esc(this.get(scope, p)));
  },
  nodes(list, scope, key) {
    let out = '';
    list.forEach((n, i) => {
      if (n.t === 'raw') out += this.raw(n.s, scope);
      else if (n.t === 'for') {
        const items = this.get(scope, this.path(n.a.list)) || [];
        items.forEach((it) => { out += this.nodes(n.kids, Object.assign({}, scope, { [n.a.as]: it }), key + '.' + i); });
      } else if (n.t === 'if') {
        if (this.truthy(this.get(scope, this.path(n.a.value)))) out += this.nodes(n.kids, scope, key + '.' + i);
      } else if (n.t === 'imp') {
        const props = {}; Object.keys(n.a).forEach((k) => { if (k !== 'name' && !k.startsWith('hint-')) props[k] = n.a[k]; });
        out += this.comp(n.a.name, props, key + '.' + i);
      }
    });
    return out;
  },
  comp(name, props, key) {
    let c = this.inst[key];
    if (!c) c = this.inst[key] = new this.defs[name](props);
    c.props = props;
    return this.nodes(this.tree(name), c.renderVals(), key);
  },
  mount(name) { this.page = name; this.root = document.getElementById('app'); this.render(); if (this.root.querySelector('.zk-side')) Shell.build(name); },
  render() {
    this.handlers = [];
    this.root.innerHTML = this.comp(this.page, {}, 'p');
    this.root.querySelectorAll('[data-zk-click]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.handlers[+el.dataset.zkClick](e); }));
    this.root.querySelectorAll('[data-zk-change]').forEach((el) => el.addEventListener('change', (e) => this.handlers[+el.dataset.zkChange](e)));
  }
};

/* ---------- Demo actions: buttons that create or open things ---------- */
const UI = {
  toast(msg) {
    let t = document.getElementById('zk-toast');
    if (!t) { t = document.createElement('div'); t.id = 'zk-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(this._t); this._t = setTimeout(() => t.classList.remove('on'), 3200);
  },
  close() { const m = document.getElementById('zk-modal'); if (m) m.remove(); },
  modal(title, body, foot) {
    this.close();
    const m = document.createElement('div'); m.id = 'zk-modal';
    m.innerHTML = '<div class="zk-scrim"></div><div class="zk-box" role="dialog" aria-modal="true" aria-labelledby="zk-mt"><div class="zk-head"><h2 id="zk-mt">' + title + '</h2><button class="zk-x" aria-label="Close">×</button></div><div class="zk-body">' + body + '</div>' + (foot ? '<div class="zk-foot">' + foot + '</div>' : '') + '</div>';
    document.body.appendChild(m);
    m.querySelector('.zk-scrim').onclick = () => this.close();
    m.querySelector('.zk-x').onclick = () => this.close();
    const f = m.querySelector('input,select,textarea,button.zk-choice'); if (f) f.focus();
    return m;
  },
  form(title, fields, save, done, note) {
    const id = (i) => 'zk-f' + i;
    const body = fields.map((f, i) => {
      const [label, type, opt] = f;
      let input;
      if (type === 'select') input = '<select id="' + id(i) + '">' + opt.map((o) => '<option>' + o + '</option>').join('') + '</select>';
      else if (type === 'textarea') input = '<textarea id="' + id(i) + '" rows="3" placeholder="' + (opt || '') + '"></textarea>';
      else input = '<input id="' + id(i) + '" type="' + type + '" placeholder="' + (opt || '') + '">';
      return '<label class="zk-field" for="' + id(i) + '">' + label + input + '</label>';
    }).join('') + (note ? '<p class="zk-note">' + note + '</p>' : '');
    const m = this.modal(title, '<form id="zk-form" class="zk-grid">' + body + '</form>', '<button class="zk-btn ghost" type="button" data-close>Cancel</button><button class="zk-btn" type="submit" form="zk-form">' + save + '</button>');
    m.querySelector('[data-close]').onclick = () => this.close();
    m.querySelector('form').onsubmit = (e) => { e.preventDefault(); this.close(); this.toast(done); };
  }
};

const CLIENTS = ['Northgate HR Consultancy L.L.C', 'Meridian Management Services - FZCO', 'NG Holdings SPV Ltd', 'Harbour Lane 2 SPV Ltd', 'NG Liftworks Holdings Ltd', 'Brightline Marketing L.L.C S.O.C', 'Sandcrest FZ L.L.C', 'Orbital Tech FZ L.L.C', 'Haddad Family', 'Karim Nassar'];
const SERVICES = ['Company formation', 'Licence renewal', 'Investor visa', 'Employee visa', 'Golden Visa', 'Establishment card', 'VAT registration', 'Corporate tax registration', 'Bookkeeping', 'De-registration'];
const TEAM = ['Firas Zakout', '[Account manager]', '[PRO]', '[Bookkeeper]'];
const FORMS = {
  lead: () => UI.form('New lead', [
    ['Name', 'text', 'Person or company'], ['Interested in', 'select', SERVICES], ['Source', 'select', ['WhatsApp', 'Website', 'Referral', 'GoHighLevel', 'Walk-in', 'Other']],
    ['Phone', 'tel', '+971'], ['Email', 'email', 'name@company.com'], ['Owner', 'select', TEAM], ['Next step', 'text', 'e.g. First call'], ['Next step date', 'date']
  ], 'Add lead', 'Lead added to Sales as a new lead.', 'When the deal is won it becomes a client, the project starts from its process, and the invoice is created in Zoho Books.'),
  client: () => UI.form('New client', [
    ['Company or person name', 'text', 'e.g. Northgate HR Consultancy L.L.C'], ['Status', 'select', ['Lead', 'Active']],
    ['Type', 'select', ['Mainland', 'Free Zone', 'Offshore', 'Individual']], ['Authority', 'select', ['Dubai DET', 'IFZA', 'ADGM', 'Expo City Dubai', 'RAKEZ', 'DMCC', 'Other']],
    ['Main contact', 'text', 'Full name'], ['Email', 'email', 'name@company.com'], ['Phone', 'tel', '+971'], ['Account manager', 'select', TEAM]
  ], 'Create client', 'Client created. It now shows in the Clients list.'),
  project: () => UI.form('New project', [
    ['Client', 'select', CLIENTS], ['Service', 'select', SERVICES], ['Process template', 'select', ['Use the service default'].concat(SERVICES)],
    ['Account manager', 'select', TEAM], ['Start date', 'date'], ['Quoted cost (AED)', 'number', '0']
  ], 'Create project', 'Project created with its tasks from the process template.', 'Tasks and due dates are created from the process template. You can create the quote in Zoho Books from the project.'),
  task: () => UI.form('New task', [
    ['Task', 'text', 'What needs doing'], ['Client', 'select', CLIENTS], ['Role', 'select', ['Account Manager', 'PRO', 'Bookkeeper', 'Admin']],
    ['Assign to', 'select', TEAM], ['Due date', 'date']
  ], 'Add task', 'Task added and assigned.'),
  renewal: () => UI.form('New renewal', [
    ['Client', 'select', CLIENTS], ['Item', 'select', ['Trade licence', 'Establishment card', 'Ejari', 'Residence visa', 'Emirates ID', 'Golden Visa', 'Insurance']],
    ['Issue date', 'date'], ['Term', 'select', ['1 year', '2 years', '3 years', '5 years', '10 years']]
  ], 'Add renewal', 'Renewal added. Reminders are scheduled.', 'Expiry date = issue date + term − 1 day. Reminders go out 90, 60, 30, 15 and 5 days before, and on the day.'),
  log: () => UI.form('Log work', [
    ['Date', 'date'], ['Client', 'select', CLIENTS], ['What was done', 'textarea', 'e.g. Submitted the visa application at the typing centre'], ['Time spent', 'select', ['15 min', '30 min', '1 hour', '2 hours', 'Half a day']]
  ], 'Add to log', 'Added to the work log.'),
  member: () => UI.form('Add team member', [
    ['Full name', 'text'], ['Email', 'email', 'name@zaklink.co'], ['Role', 'select', ['Account Manager', 'PRO', 'Bookkeeper', 'Admin']],
    ['Signs in with', 'select', ['Google', 'Email + password']]
  ], 'Send invite', 'Invite sent. They can sign in once they accept.', 'Staff see only the clients assigned to them. Costs, fees and Analytics are for admins only.'),
  process: () => UI.form('New process', [
    ['Process name', 'text', 'e.g. Employee visa (Mainland)'], ['Service', 'select', SERVICES], ['Start from', 'select', ['Blank', 'Copy an existing process']]
  ], 'Create process', 'Process created. Add its steps next.'),
  step: () => UI.form('Add step', [
    ['Step', 'text', 'e.g. Medical test'], ['Role', 'select', ['Account Manager', 'PRO', 'Bookkeeper', 'Admin']], ['Due (days after start)', 'number', '0']
  ], 'Add step', 'Step added to the process.'),
  forgot: () => UI.form('Reset your password', [['Work email', 'email', 'name@zaklink.co']], 'Send reset link', 'If that email is on the team, a reset link is on its way.'),
  apply: () => UI.form('Apply a process', [['Process', 'select', SERVICES], ['Start date', 'date']], 'Apply', 'Process applied. Its tasks were added to the project.'),
  newMenu: () => {
    const items = [['lead', 'Lead', 'A new sales enquiry'], ['client', 'Client', 'A new company or person'], ['project', 'Project', 'Work for a client, from a process'], ['task', 'Task', 'A one-off to-do'], ['renewal', 'Renewal', 'A licence, visa or card with an expiry'], ['log', 'Work log entry', 'Record what was done today']];
    const m = UI.modal('Create new', '<div class="zk-choices">' + items.map((x) => '<button class="zk-choice" data-f="' + x[0] + '"><strong>' + x[1] + '</strong><span>' + x[2] + '</span></button>').join('') + '</div>');
    m.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => FORMS[b.dataset.f](); });
  },
  notes: () => UI.modal('Notifications', '<ul class="zk-list"><li><strong>2 renewals overdue</strong><span>Northgate HR Consultancy: trade licence and Ejari</span><a href="renewals.html">Open renewals →</a></li><li><strong>2 tasks are late</strong><span>Notify Northgate HR about the renewal; collect James Porter\'s visa documents</span><a href="tasks.html">Open tasks →</a></li><li><strong>Invoice INV-000142 is unpaid</strong><span>Brightline Marketing, AED 4,895, from Zoho Books</span><a href="client.html">Open client →</a></li><li><strong>Reminders are not switched on</strong><span>Finish setup to start the daily reminder run</span><a href="settings.html">Open settings →</a></li></ul>'),
  help: () => UI.modal('Help', '<ul class="zk-list"><li><strong>Search</strong><span>Press ⌘K (Ctrl K) to find any client, project or Emirates ID.</span></li><li><strong>New</strong><span>The New button creates a lead, client, project, task, renewal or work log entry.</span></li><li><strong>Reminders</strong><span>Sent automatically 90, 60, 30, 15 and 5 days before an expiry, and on the day.</span></li></ul>')
};

const ACTIONS = [
  [/^(New|\+ ?New)$/i, FORMS.newMenu],
  [/add lead/i, FORMS.lead], [/new task|add task/i, FORMS.task], [/add client/i, FORMS.client], [/new project/i, FORMS.project], [/add renewal/i, FORMS.renewal],
  [/^(log work|add to log)$/i, FORMS.log], [/add team member/i, FORMS.member], [/new process/i, FORMS.process],
  [/add step/i, FORMS.step], [/forgot password/i, FORMS.forgot], [/apply a process/i, FORMS.apply],
  [/notifications/i, FORMS.notes], [/^help$/i, FORMS.help],
  [/mark renewed/i, () => UI.toast('Marked as renewed. The next expiry date and its reminders are set.')],
  [/^connect$/i, () => UI.toast('Connects with a GoHighLevel API key. New leads then arrive in Sales on their own.')],
  [/zoho books|create quote|create invoice|view invoice|^manage$/i, () => UI.toast('This opens Zoho Books. Fees and paid status come back into the CRM.')],
  [/import csv/i, () => UI.toast('Choose a CSV file to bring clients in.')],
  [/import into the crm/i, () => UI.toast('Import started. You will get a report when it finishes.')],
  [/download report|^export$/i, () => UI.toast('Downloading as a spreadsheet.')],
  [/^email$/i, () => UI.toast('Opens an email to the main contact, sent from your sender address.')],
  [/whatsapp/i, () => UI.toast('WhatsApp comes in a later phase.')],
  [/edit wording/i, () => UI.toast('Each reminder can be edited here. Changes apply to the next reminders sent.')],
  [/duplicate/i, () => UI.toast('Process duplicated.')], [/apply to projects/i, () => UI.toast('Choose which open projects should use the updated process.')],
  [/assign to/i, () => UI.toast('Choose a team member for the selected tasks.')], [/set due date/i, () => UI.toast('Pick a new due date for the selected tasks.')],
  [/^(board|list|calendar|mine|everyone)$/i, (l) => UI.toast(l + ' view.')],
  [/▾/, () => UI.toast('Filter options open here.')],
  [/^search$/i, () => { location.href = 'clients.html'; }],
  [/^(add key|set up|finish|switch on)$/i, (l) => UI.toast(l + ': part of the setup when the CRM goes live.')],
  [/^(roles and permissions|services and fees|company details)$/i, (l) => UI.toast(l + ': this settings section comes in the full build.')],
  [/^(not yet|no action needed)$/i, () => UI.toast('Nothing to do here for now.')]
];

document.addEventListener('click', (e) => {
  const el = e.target.closest('a,button');
  if (!el || el.closest('#zk-modal') || el.dataset.zkClick !== undefined) return;
  if (el.tagName === 'A') { const h = el.getAttribute('href'); if (h && h !== '#' && !h.startsWith('#zk')) return; }
  if (el.type === 'submit' && el.form) return;
  e.preventDefault();
  if (el.dataset.zkJump) { const t = document.getElementById(el.dataset.zkJump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const label = (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ').trim().replace(/[↗→]/g, '').trim();
  const hit = ACTIONS.find(([re]) => re.test(label));
  if (hit) hit[1](label); else UI.toast('This works in the full CRM build.');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') UI.close();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { const s = document.querySelector('input[aria-label="Search everything"]'); if (s) { e.preventDefault(); s.focus(); } }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input[aria-label="Search everything"]')) location.href = 'clients.html';
});

/* ---------- Phone shell: top bar, bottom menu, full menu ---------- */
const Shell = {
  icon: {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    clients: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .8 3.2 2.5 3.5 5.2"/>',
    sales: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
    projects: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v16M15 4v16"/>',
    tasks: '<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M8 12l3 3 5-6"/>',
    renewals: '<rect x="3.5" y="5" width="17" height="15" rx="1"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  },
  svg(n, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + this.icon[n] + '</svg>'; },
  build(page) {
    document.body.classList.add('zk-app');
    const on = { Main: 'home', Sales: 'sales', Clients: 'clients', Client: 'clients', Tasks: 'tasks', Renewals: 'renewals' }[page];
    const h = document.createElement('header'); h.className = 'zk-mh';
    h.innerHTML = '<a class="zk-logo" href="dashboard.html" aria-label="ZAKLINK home"><b>ZAKLINK</b><i></i></a>' +
      '<div class="zk-acts"><button data-m="search" aria-label="Search">' + this.svg('search', 19) + '</button><button data-m="notes" aria-label="Notifications">' + this.svg('bell', 19) + '<span class="dot"></span></button><button data-m="menu" aria-label="Menu">' + this.svg('menu', 19) + '</button><button data-m="new" class="pri" aria-label="Create new">' + this.svg('plus', 17) + '</button></div>';
    document.body.insertBefore(h, this.rootEl());
    const items = [['home', 'Today', 'dashboard.html'], ['sales', 'Sales', 'sales.html'], ['clients', 'Clients', 'clients.html'], ['tasks', 'Tasks', 'tasks.html', 2], ['renewals', 'Renewals', 'renewals.html', 2]];
    const n = document.createElement('nav'); n.className = 'zk-mnav'; n.setAttribute('aria-label', 'Main menu');
    n.innerHTML = items.map(([k, l, href, b]) => '<a href="' + href + '"' + (k === on ? ' class="on" aria-current="page"' : '') + '>' + this.svg(k) + (b ? '<span class="badge">' + b + '</span>' : '') + l + '</a>').join('');
    document.body.appendChild(n);
    h.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      ({ search: () => this.search(), notes: FORMS.notes, new: FORMS.newMenu, menu: () => this.menu() })[b.dataset.m]();
    });
  },
  rootEl() { return document.getElementById('app'); },
  search() {
    const m = UI.modal('Search', '<form id="zk-s"><label class="zk-field">Find a client, project or Emirates ID<input type="search" placeholder="e.g. Northgate or ZL-0001" enterkeyhint="search"></label></form>');
    m.querySelector('form').onsubmit = (e) => { e.preventDefault(); location.href = 'clients.html'; };
  },
  menu() {
    const a = (href, label, extra) => '<a href="' + href + '">' + label + '<span>' + (extra || '›') + '</span></a>';
    UI.modal('Menu', '<div class="zk-menu"><small>Work</small>' + a('dashboard.html', 'Today') + a('sales.html', 'Sales', '12 open') + a('clients.html', 'Clients', '10') + a('projects.html', 'Projects', '5') + a('tasks.html', 'Tasks', '2 late') + a('renewals.html', 'Renewals', '2 overdue') +
      '<small>Admin</small>' + a('processes.html', 'Processes', '12') + a('analytics.html', 'Analytics') + a('settings.html', 'Settings') + a('import.html', 'Import from Zoho Practice') +
      '<small>Firas Zakout</small>' + a('index.html', 'Sign out') + '</div>');
  }
};
