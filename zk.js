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
    const f = document.activeElement, key = f && this.root.contains(f) && f.getAttribute('aria-label');
    const at = key && f.tagName === 'INPUT' && f.type === 'text' ? f.selectionStart : null;
    const kb = this.root.querySelector('.kanban'), left = kb ? kb.scrollLeft : 0;
    this.handlers = [];
    this.root.innerHTML = this.comp(this.page, {}, 'p');
    this.root.querySelectorAll('.tabs').forEach((t) => { const o = t.querySelector('[aria-selected=true]'); if (o && t.scrollWidth > t.clientWidth) t.scrollLeft = o.offsetLeft - t.offsetLeft - (t.clientWidth - o.offsetWidth) / 2; });
    const nk = this.root.querySelector('.kanban'); if (nk) nk.scrollLeft = left;
    if (key) { const el = [...this.root.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === key); if (el) { el.focus({ preventScroll: true }); if (at != null && el.setSelectionRange) el.setSelectionRange(at, at); } }
    this.root.querySelectorAll('[data-zk-click]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.handlers[+el.dataset.zkClick](e); }));
    this.root.querySelectorAll('[data-zk-change]').forEach((el) => el.addEventListener('change', (e) => this.handlers[+el.dataset.zkChange](e)));
    this.root.querySelectorAll('[data-zk-input]').forEach((el) => el.addEventListener('input', (e) => this.handlers[+el.dataset.zkInput](e)));
    if (Shell.built) Shell.refresh();
  }
};

/* ---------- Demo actions: buttons that create or open things ---------- */
const UI = {
  redraw: null,
  toast(msg, undo) {
    let t = document.getElementById('zk-toast');
    if (!t) { t = document.createElement('div'); t.id = 'zk-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.classList.remove('on'); undo(); }; t.appendChild(b); }
    t.classList.add('on');
    clearTimeout(this._t); this._t = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 4000);
  },
  hush() { const t = document.getElementById('zk-toast'); if (t) t.classList.remove('on'); },
  close() { if (typeof POP !== 'undefined') POP.close(); this.redraw = null; const m = document.getElementById('zk-modal'); if (m) m.remove(); if (this._back && document.contains(this._back)) this._back.focus({ preventScroll: true }); this._back = null; },
  /* title is plain text; body and foot are HTML built with ZK.esc */
  modal(title, body, foot, keep) {
    const old = document.getElementById('zk-modal'), top = old && keep ? old.querySelector('.zk-body').scrollTop : 0;
    if (old) old.remove(); else this._back = document.activeElement;
    this.redraw = null;
    const m = document.createElement('div'); m.id = 'zk-modal';
    m.innerHTML = '<div class="zk-scrim"></div><div class="zk-box" role="dialog" aria-modal="true" aria-labelledby="zk-mt"><div class="zk-head"><h2 id="zk-mt">' + ZK.esc(title) + '</h2><button class="zk-x" aria-label="Close">×</button></div><div class="zk-body">' + body + '</div>' + (foot ? '<div class="zk-foot">' + foot + '</div>' : '') + '</div>';
    document.body.appendChild(m);
    m.querySelector('.zk-scrim').onclick = () => this.close();
    m.querySelector('.zk-x').onclick = () => this.close();
    m.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => this.close(); });
    if (keep) { m.querySelector('.zk-body').scrollTop = top; m.querySelector('.zk-x').focus({ preventScroll: true }); }
    else { const f = m.querySelector('.zk-body input:not([type=checkbox]),.zk-body textarea') || m.querySelector('.zk-x'); f.focus({ preventScroll: true }); }
    return m;
  },
  /* fields: { k, label, type, opts, val, ph, req } */
  field(f) {
    const e = ZK.esc, id = 'zk-f-' + f.k, req = f.req ? ' required' : '';
    let i;
    if (f.type === 'select') i = '<select id="' + id + '" name="' + f.k + '">' + f.opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return '<option value="' + e(v) + '"' + (String(v) === String(f.val) ? ' selected' : '') + '>' + e(l) + '</option>'; }).join('') + '</select>';
    else if (f.type === 'textarea') i = '<textarea id="' + id + '" name="' + f.k + '" rows="3" placeholder="' + e(f.ph) + '"' + req + '>' + e(f.val) + '</textarea>';
    else if (f.type === 'checks') return '<fieldset class="zk-field zk-checks"><legend>' + e(f.label) + '</legend>' + f.opts.map(([v, l, sub]) => '<label><input type="checkbox" class="check" name="' + f.k + '" value="' + e(v) + '"' + ((f.val || []).includes(v) ? ' checked' : '') + '><span>' + e(l) + '<small>' + e(sub) + '</small></span></label>').join('') + '</fieldset>';
    else i = '<input id="' + id + '" name="' + f.k + '" type="' + (f.type || 'text') + '" value="' + e(f.val) + '" placeholder="' + e(f.ph) + '"' + (f.type === 'number' ? ' min="0" step="any" inputmode="decimal"' : '') + req + ' autocomplete="off">';
    return '<label class="zk-field" for="' + id + '">' + e(f.label) + i + '</label>';
  },
  values(form) { const o = {}; form.querySelectorAll('[name]').forEach((x) => { if (x.type === 'checkbox') { o[x.name] = o[x.name] || []; if (x.checked) o[x.name].push(x.value); } else o[x.name] = x.value.trim(); }); return o; },
  form(title, fields, save, done, note) {
    const m = this.modal(title, '<form id="zk-form" class="zk-grid">' + fields.map((f) => this.field(f)).join('') + (note ? '<p class="zk-note">' + ZK.esc(note) + '</p>' : '') + '</form>',
      '<button class="zk-btn ghost" type="button" data-close>Cancel</button><button class="zk-btn" type="submit" form="zk-form">' + ZK.esc(save) + '</button>');
    m.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = this.values(e.target); this.close(); done(v); };
    return m;
  }
};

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
    person: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.500 1.600-2.200 3-2.200s2.500.7 3 2.200M15 10h3M15 14h3"/>',
    quote: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h4"/>',
    invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    log: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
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
    const items = [['home', 'Today', 'dashboard.html'], ['sales', 'Sales', 'sales.html'], ['clients', 'Clients', 'clients.html'], ['tasks', 'Tasks', 'tasks.html'], ['renewals', 'Renewals', 'renewals.html']];
    const n = document.createElement('nav'); n.className = 'zk-mnav'; n.setAttribute('aria-label', 'Main menu');
    n.innerHTML = items.map(([k, l, href]) => '<a href="' + href + '"' + (k === on ? ' class="on" aria-current="page"' : '') + '>' + this.svg(k) + '<span class="badge" data-b="' + k + '" hidden></span>' + l + '</a>').join('');
    document.body.appendChild(n);
    h.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      ({ search: FORMS.search, notes: FORMS.notes, new: FORMS.newMenu, menu: () => this.menu() })[b.dataset.m]();
    });
    this.built = true; this.refresh();
  },
  refresh() {
    let as = document.getElementById('zk-as');
    if (S.admin && as) as.remove();
    if (!S.admin) { if (!as) { as = document.createElement('div'); as.id = 'zk-as'; document.body.insertBefore(as, document.body.firstChild); } as.innerHTML = '<span>Demo: you see what <b>' + ZK.esc(ME) + '</b> sees</span><button>Back to ' + ZK.esc(OWNER.split(' ')[0]) + '</button>'; as.querySelector('button').onclick = (e) => { e.stopPropagation(); viewAs(OWNER); }; }
    const c = { tasks: S.late().length, renewals: S.overdue().length };
    document.querySelectorAll('.zk-mnav [data-b]').forEach((b) => { const n = c[b.dataset.b] || 0; b.hidden = !n; b.textContent = n; });
    document.querySelectorAll('.zk-mh .dot').forEach((d) => { d.hidden = !NOTES().length; });
  },
  rootEl() { return document.getElementById('app'); },
  menu() {
    const a = (href, label, extra) => '<a href="' + href + '">' + label + '<span>' + (extra || '›') + '</span></a>';
    UI.modal('Menu', '<div class="zk-menu"><small>Work</small>' + a('dashboard.html', 'Today') + a('sales.html', 'Sales', S.openDeals().length + ' open') + a('clients.html', 'Clients', S.v.clients.length) + a('projects.html', 'Projects', S.v.projects.filter((p) => p.stage < 4).length) + a('tasks.html', 'Tasks', S.late().length + ' late') + a('renewals.html', 'Renewals', S.overdue().length + ' overdue') +
      (S.admin ? '<small>Admin</small>' + a('processes.html', 'Processes', S.db.processes.length) + a('analytics.html', 'Analytics') + a('settings.html', 'Settings') + a('import.html', 'Import from Zoho Practice') : '') +
      '<small>Demo · ' + Day.long(S.today) + '</small><button data-demo="next">Go to the next day</button><button data-demo="reset">Start again</button>' +
      '<small>' + ZK.esc(ME) + '</small>' + a('account.html', 'My account') + a('index.html', 'Sign out') + '</div>');
  }
};
