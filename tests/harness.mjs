// Simulated browser for tests: runs background.js, engine.js and cache.js of the extension
// with in-memory storage, a message bus and a stand-in Translator that returns "[lang] text".
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export function load(dir, {extraLanguage = false, storage = {}} = {}) {
  const store = structuredClone(storage), sess = {};
  const tick = () => new Promise(r => setTimeout(r, 0));
  const contexts = [];
  const pageMessages = [];
  const readFile = file => {
    if (extraLanguage && file === 'languages/xx.json') return JSON.stringify({Inventory: 'XX-Inventory'});
    let text = fs.readFileSync(path.join(dir, file), 'utf8');
    if (extraLanguage && file === 'languages/index.json') {
      const idx = JSON.parse(text);
      idx.xx = {name: 'Testish', englishName: 'Testish', dictionary: 'languages/xx.json'};
      text = JSON.stringify(idx);
    }
    if (extraLanguage && file === 'defaults.json') {
      const d = JSON.parse(text); d.languages.xx = {terms: {}, contexts: []}; text = JSON.stringify(d);
    }
    return text;
  };
  const area = obj => ({
    async get(keys) {
      if (keys === null) return structuredClone(obj);
      if (typeof keys === 'string') keys = [keys];
      if (Array.isArray(keys)) return Object.fromEntries(keys.filter(k => k in obj).map(k => [k, structuredClone(obj[k])]));
      return Object.fromEntries(Object.entries(keys).map(([k, d]) => [k, k in obj ? structuredClone(obj[k]) : d]));
    },
    async set(v) { Object.assign(obj, structuredClone(v)); },
    async remove(k) { for (const x of [].concat(k)) delete obj[x]; },
  });
  const local = area(store), session = area(sess);
  // Message bus: a message reaches listeners in every context except the sender's.
  function bus(from, m, sender) {
    return new Promise(resolve => {
      let answered = false;
      for (const c of contexts) {
        if (c === from) continue;
        for (const l of c.listeners) {
          const keep = l(structuredClone(m), sender, v => { if (!answered) { answered = true; resolve(structuredClone(v)); } });
          if (keep === true) return;
        }
      }
      if (!answered) resolve(undefined);
    });
  }
  function makeChrome(self, senderInfo) {
    return {
      runtime: {
        getURL: f => 'chrome-extension://test/' + f,
        sendMessage: m => bus(self, m, senderInfo),
        onMessage: {addListener: l => self.listeners.push(l)},
        onInstalled: {addListener() {}},
        getContexts: async () => [{contextType: 'OFFSCREEN_DOCUMENT', documentUrl: 'chrome-extension://test/offscreen.html'}],
      },
      storage: {local, session},
      offscreen: {createDocument: async () => {}, closeDocument: async () => {}},
      tabs: {
        query: async () => [{id: 1}],
        sendMessage: async (id, m) => { pageMessages.push(m); },
        onRemoved: {addListener() {}},
        create: async () => {}, update: async () => {},
      },
      windows: {update: async () => {}},
      webNavigation: {getFrame: async () => ({documentId: 'doc1'}), getAllFrames: async () => []},
    };
  }
  const fetchFile = async url => ({json: async () => JSON.parse(readFile(url.replace('chrome-extension://test/', '')))});
  function context(file, senderInfo, extra = {}) {
    const self = {listeners: []};
    const sandbox = {console, setTimeout, clearTimeout, structuredClone, AbortController, fetch: fetchFile, ...extra};
    sandbox.chrome = makeChrome(self, senderInfo);
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    self.sandbox = sandbox;
    contexts.push(self);
    vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), sandbox, {filename: file});
    return self;
  }
  // Worker running cache.js in its own context.
  class FakeWorker {
    constructor(file) {
      const outer = this;
      const sb = {setTimeout, structuredClone, postMessage: d => setTimeout(() => outer.onmessage?.({data: structuredClone(d)}), 0)};
      sb.globalThis = sb; vm.createContext(sb);
      vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), sb);
      this.sb = sb;
    }
    postMessage(d) { setTimeout(() => this.sb.onmessage({data: structuredClone(d)}), 0); }
  }
  const translatorCalls = [];
  const Translator = {
    availability: async () => 'available',
    create: async ({targetLanguage}) => ({
      translate: async s => { translatorCalls.push([targetLanguage, s]); return `[${targetLanguage}] ${s}`; },
      destroy() {},
    }),
  };
  context('background.js', {url: 'chrome-extension://test/background.js'});
  const engine = context('engine.js', {url: 'chrome-extension://test/offscreen.html'},
    {document: {querySelector: () => null}, Worker: FakeWorker, Translator});
  const popup = {listeners: []}; contexts.push(popup);
  const page = {listeners: []}; contexts.push(page);
  const settle = async (n = 40) => { for (let i = 0; i < n; i++) await tick(); };
  return {
    store, translatorCalls, pageMessages, settle,
    popup: (op, data = {}) => bus(popup, {op, tabId: 1, ...data}, {url: 'chrome-extension://test/popup.html'}),
    page: m => bus(page, m, {tab: {id: 1}, url: 'https://app.extensiv.com/x'}),
  };
}
