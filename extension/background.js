'use strict';
// Extensiv WMS is English only, so English is always the source language.
// Target languages are listed in languages/index.json, one pack per language.
const api = chrome.runtime;
const {local, session} = chrome.storage;
const ORIGINAL = 'en';
const cachePrefix = 'cache-';
const cacheSuffix = '-v1';
const cacheKey = lang => cachePrefix + lang + cacheSuffix;
const read = file => fetch(api.getURL(file)).then(r=>r.json());
const registry = read('languages/index.json');
const defaults = Promise.all(['approved.json','defaults.json'].map(read));
const dictionaries = new Map();
function dictionary(lang, langs) {
  if (!dictionaries.has(lang)) dictionaries.set(lang, read(langs[lang].dictionary));
  return dictionaries.get(lang);
}
async function preferences() {
  const langs = await registry;
  // target is the last language chosen; it stays set while the page shows English.
  return local.get({language:ORIGINAL, target:Object.keys(langs)[0], automatic:true, debug:false});
}
// Content scripts run inside web pages, so treat their batches as untrusted input.
// translator.js sends at most 40 [phrase, contextIndex] pairs per batch.
const validBatch = items => Array.isArray(items) && items.length <= 40 &&
  items.every(i => Array.isArray(i) && i.length === 2 && typeof i[0] === 'string' &&
    i[0].length <= 512 && Number.isInteger(i[1]) && i[1] >= -1);
// Only these preference keys and values may be written from the popup.
function validPreferences(changes, langs) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return false;
  return Object.entries(changes).every(([key,value]) =>
    key === 'language' ? value === ORIGINAL || Object.hasOwn(langs, value) :
    (key === 'automatic' || key === 'debug') && typeof value === 'boolean');
}
async function resources(lang) {
  const langs = await registry;
  if (!Object.hasOwn(langs, lang)) throw Error('Unsupported language');
  const [[list, rules], base] = await Promise.all([defaults, dictionary(lang, langs)]);
  const data = await local.get(['rules', cacheKey(lang)]);
  // Saved settings replace the packaged defaults, exactly as shown in Settings.
  const custom = data.rules || rules;
  const own = custom.languages?.[lang] || rules.languages[lang] || {terms:{}, contexts:[]};
  const contexts = [...own.contexts];
  const terms = {...base,...own.terms};
  const approved = [...new Set([...list,...custom.extra])];
  const pack = langs[lang];
  return {config:{include:custom.include, exclude:custom.exclude, options:custom.options, extra:custom.extra,
    contexts, terms, approved, language:lang, languageName:pack.englishName, compact:pack.compact || {}},
    entries:data[cacheKey(lang)] || []};
}
// The language the engine prepares: the chosen one, or the last chosen while showing English.
async function engineLanguage() {
  const p = await preferences();
  return p.language !== ORIGINAL ? p.language : p.target;
}
async function clearCaches() {
  const all = await local.get(null);
  await local.remove(Object.keys(all).filter(key => key.startsWith(cachePrefix)));
}
let creating;
const page = api.getURL('engine.html');
async function contexts() {
  return api.getContexts({documentUrls:[page, api.getURL('offscreen.html')]});
}
async function destination() {
  const open = await contexts();
  if (open.some(c=>c.documentUrl === page)) return 'tabEngine';
  if (!chrome.offscreen?.createDocument) throw Error('Open local model setup');
  if (!open.some(c=>c.contextType === 'OFFSCREEN_DOCUMENT')) {
    creating ||= chrome.offscreen.createDocument({
      url:'offscreen.html', reasons:['WORKERS'],
      justification:'Run the shared translation lookup and deduplication worker alongside the native document Translator session.'
    }).finally(()=>{creating=null;});
    await creating;
  }
  return 'hiddenEngine';
}
async function engine(action,items) {
  try {
    const target = await destination();
    return await api.sendMessage({target,action,items});
  } catch {
    return {state:'Open local model setup',ready:false};
  }
}
async function broadcast(tabId) {
  const tabs = tabId == null ? await chrome.tabs.query({}) : [{id:tabId}];
  await Promise.all(tabs.map(t=>chrome.tabs.sendMessage(t.id,{op:'sync'}).catch(()=>{})));
}
async function activation(id) {
  const p = await preferences();
  if (p.language === ORIGINAL) return false;
  if (p.automatic) return true;
  const key = 'manual'+id;
  const doc = (await session.get(key))[key];
  return !!doc && doc === (await chrome.webNavigation.getFrame({tabId:id,frameId:0}))?.documentId;
}
async function diagnostics(tabId,debug) {
  const frames = await chrome.webNavigation.getAllFrames({tabId}) || [];
  return Promise.all(frames.map(async f=>{
    const count = await chrome.tabs.sendMessage(tabId,{op:'count'},{frameId:f.frameId}).catch(()=>null);
    const url = /^https?:/.test(f.url) ? f.url.split(/[?#]/)[0] : f.url.split(':')[0]+':';
    return {id:f.frameId,parent:f.parentFrameId,url:debug ? url : '',count:count ?? null};
  }));
}
async function handle(m,s) {
  const own = s.url?.startsWith(api.getURL(''));
  if (m.op === 'sync' && s.tab && !own) {
    if (!await activation(s.tab.id)) return null;
    const status = await engine('status');
    const lang = (await preferences()).language;
    if (!status?.ready || status.language !== lang) return null;
    const {config:c} = await resources(lang);
    return {include:c.include,exclude:c.exclude,options:c.options,compact:c.compact,
      keys:[...c.approved,...Object.keys(c.terms)],
      contexts:c.contexts.map(x=>({selector:x.selector,keys:Object.keys(x.terms)}))};
  }
  if (m.op === 'batch' && s.tab && !own) {
    if (!validBatch(m.items) || !await activation(s.tab.id)) return null;
    return engine('translate',m.items);
  }
  if (!own) return;
  switch (m.op) {
    case 'resources': return resources(await engineLanguage());
    case 'languages': return registry;
    case 'persist': {
      const langs = await registry;
      if (!Object.hasOwn(langs, m.language) || !Array.isArray(m.entries)) return false;
      const {config} = await resources(m.language);
      const keys = new Set(config.approved);
      await local.set({[cacheKey(m.language)]:m.entries.filter(([k])=>keys.has(k)).slice(-400)});
      return true;
    }
    case 'ready':
      if (s.tab) await session.set({modelTab:s.tab.id});
      await broadcast();
      return true;
    case 'setup': {
      const open = await contexts();
      const tab = open.find(c=>c.documentUrl === page);
      if (open.some(c=>c.contextType==='OFFSCREEN_DOCUMENT')) await chrome.offscreen.closeDocument();
      if (tab) {
        await chrome.windows.update(tab.windowId,{focused:true});
        await chrome.tabs.update(tab.tabId,{active:true});
      } else await chrome.tabs.create({url:page});
      return true;
    }
    case 'summary': {
      const p = await preferences();
      const [info,frames,langs] = await Promise.all([engine('status'),diagnostics(m.tabId,p.debug),registry]);
      return {p,info,frames,langs};
    }
    case 'preferences': {
      const langs = await registry;
      if (!validPreferences(m.changes, langs)) return false;
      const before = await engineLanguage();
      const changes = {...m.changes};
      if (changes.language && changes.language !== ORIGINAL) changes.target = changes.language;
      await local.set(changes);
      if (await engineLanguage() !== before) await engine('configure');
      if (m.changes.language || 'automatic' in m.changes) {
        if (!m.current) {
          const keys = await session.get(null);
          await session.remove(Object.keys(keys).filter(key=>key.startsWith('manual')));
        }
        else {
          const top = await chrome.webNavigation.getFrame({tabId:m.tabId,frameId:0});
          if (top) await session.set({['manual'+m.tabId]:top.documentId});
        }
        await broadcast(m.current ? m.tabId : undefined);
      }
      return true;
    }
    case 'clear':
      await engine('clear');
      await clearCaches();
      return true;
    case 'rules':
      await local.set({rules:m.rules});
      await engine('clear');
      await clearCaches();
      await engine('configure');
      await broadcast();
      return true;
  }
}
chrome.tabs.onRemoved.addListener(async id=>{
  try {
    await session.remove('manual'+id);
    if ((await session.get('modelTab')).modelTab === id) {
      await session.remove('modelTab');
      await broadcast();
    }
  } catch { /* Browser shutdown. */ }
});
api.onMessage.addListener((m,s,reply)=>{
  if (m.target || m.op === 'progress') return;
  handle(m,s).then(reply,()=>reply(null));
  return true;
});
