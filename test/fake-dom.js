'use strict';

/* 很小的假 DOM：只夠讓 assets/hub.js 在 Node 裡跑起來，測網址和返回按鈕。
   不用 jsdom，測試不需要安裝任何套件。 */
class FakeEl {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.dataset = {};
    this.listeners = {};
    this.hidden = false;
    this.className = '';
    this._text = '';
    this.href = '';
    this.type = '';
    this.id = '';
    const el = this;
    this.classList = {
      add(c) { const s = new Set(el.className.split(/\s+/).filter(Boolean)); s.add(c); el.className = [...s].join(' '); },
      remove(c) { el.className = el.className.split(/\s+/).filter(x => x && x !== c).join(' '); },
      contains(c) { return el.className.split(/\s+/).includes(c); }
    };
  }
  set textContent(v) { this.children = []; this._text = String(v); }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  get offsetWidth() { return 100; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { c.parentNode = this; this.children.push(c); if (c.id) this.ownerDocument._ids[c.id] = c; return c; }
  append(...cs) { cs.forEach(c => this.appendChild(c)); }
  replaceChildren(...cs) { this.children = []; this._text = ''; cs.forEach(c => this.appendChild(c)); }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  dispatch(type, extra) {
    const ev = Object.assign({ type, key: '', preventDefault() {}, detail: null }, extra || {});
    (this.listeners[type] || []).forEach(fn => fn(ev));
  }
  click() { this.dispatch('click'); }
  all(pred, out) {
    out = out || [];
    this.children.forEach(c => { if (pred(c)) out.push(c); c.all(pred, out); });
    return out;
  }
  byClass(name) { return this.all(c => c.classList.contains(name)); }
}

function makeEnv(url) {
  const doc = { _ids: {}, listeners: {} };
  doc.createElement = tag => new FakeEl(tag, doc);
  doc.getElementById = id => doc._ids[id] || null;
  doc.addEventListener = (t, fn) => { (doc.listeners[t] = doc.listeners[t] || []).push(fn); };
  doc.querySelector = sel => (sel === '.topbar' ? doc._ids.__topbar : null);
  const add = (id, tag) => { const e = new FakeEl(tag || 'div', doc); e.id = id; doc._ids[id] = e; return e; };
  ['hubTitle', 'hubSub', 'hubNote', 'subject-list', 'unit-list', 'subjectBack', 'semesterTabs', 'semesterEmpty'].forEach(id => add(id));
  doc._ids.__topbar = new FakeEl('header', doc);
  const u = new URL(url);
  const entries = [{ hash: u.hash, state: null }];
  let at = 0;
  const win = { listeners: {}, ELAuth: null };
  const location = {
    pathname: u.pathname,
    search: u.search,
    get hash() { return entries[at].hash; }
  };
  const setUrl = (next) => {
    const i = next.indexOf('#');
    return i < 0 ? '' : next.slice(i);
  };
  const history = {
    pushState(state, t, next) { entries.splice(at + 1); entries.push({ hash: setUrl(next), state }); at = entries.length - 1; },
    replaceState(state, t, next) { entries[at] = { hash: setUrl(next), state }; },
    back() { if (at > 0) { at -= 1; (win.listeners.popstate || []).forEach(fn => fn({ state: entries[at].state })); } },
    get length() { return entries.length; },
    get index() { return at; }
  };
  win.addEventListener = (t, fn) => { (win.listeners[t] = win.listeners[t] || []).push(fn); };
  win.scrollTo = () => {};
  win.document = doc;
  win.location = location;
  win.history = history;
  return { win, doc, history, location };
}

module.exports = { FakeEl, makeEnv };
