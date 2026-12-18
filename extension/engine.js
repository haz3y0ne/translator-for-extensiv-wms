'use strict';
const visible = !!document.querySelector('#start');
const send = m => chrome.runtime.sendMessage(m);
const worker = new Worker('cache.js');
// pair is set from the chosen language pack; English is always the source.
let pair = null, languageName = '';
let session, starting, percent, state = 'Checking the browser', size = 0, errors = 0;
let serial = 0, busy = 0, writeTimer, latest, latestLanguage;
const calls = new Map(), jobs = [];
function info() {
  return {state, percent, size, errors, ready:!!session, visible,
    language:pair?.targetLanguage ?? null, languageName};
}
function report(label, progress) {
  state = label;
  percent = progress;
  if (visible) {
    document.querySelector('#state').textContent = label;
    const bar = document.querySelector('progress');
    bar.hidden = progress == null;
    bar.value = progress || 0;
  }
  send({op:'progress', info:info()}).catch(()=>{});
}
async function pump() {
  if (busy || !jobs.length) return;
  busy++;
  while (jobs.length) {
    const {native:key, epoch} = jobs.shift();
    let value = null;
    try {
      value = (await session.translate(key)).trim() || null;
    } catch {
      errors++;
      report('Translation error · retry from popup');
    }
    worker.postMessage({key, epoch, value});
  }
  busy--;
}
worker.onmessage = ({data:m}) => {
  if (m.native) { jobs.push(m); pump(); return; }
  if (m.entries) {
    latest = m.entries;
    latestLanguage = pair.targetLanguage;
    if (!writeTimer) writeTimer = setTimeout(() => {
      writeTimer = null;
      send({op:'persist', entries:latest, language:latestLanguage}).catch(()=>report('Cache write failed'));
    }, 250);
    return;
  }
  size = m.size;
  const call = calls.get(m.id);
  if (!call) return;
  if (m.cleared) {
    clearTimeout(writeTimer);
    writeTimer = latest = null;
  } else call.values[m.slot] = m.value;
  if (--call.left === 0) {
    calls.delete(m.id);
    call.resolve(call.values);
  }
};
function dispatch(data) {
  return new Promise(resolve => {
    const id = ++serial;
    calls.set(id, {resolve, values:[], left:data.items?.length || 1});
    worker.postMessage({...data,id});
  });
}
// Loads the current language's resources. Returns true when the language changed.
async function configure() {
  const {config,entries} = await send({op:'resources'});
  const changed = config.language !== pair?.targetLanguage;
  if (changed) {
    // Drop everything that belongs to the previous language.
    jobs.length = 0;
    if (pair) await dispatch({clear:true});
    session?.destroy?.();
    session = null;
    pair = {sourceLanguage:'en', targetLanguage:config.language};
    languageName = config.languageName;
    if (visible) document.querySelector('small').textContent =
      'TRANSLATOR FOR EXTENSIV WMS / EN → ' + config.language.toUpperCase();
  }
  size = entries.length;
  worker.postMessage({config,entries});
  return changed;
}
function start() {
  if (starting || session) return starting;
  if (visible) document.querySelector('#start').disabled = true;
  const download = /download/i.test(state);
  const wanted = pair;
  report(download ? 'Downloading model' : 'Starting local model');
  starting = (async () => {
    const controller = new AbortController();
    const deadline = setTimeout(()=>controller.abort(),download ? 300000 : 20000);
    try {
      const created = await Translator.create({...wanted, signal:controller.signal, monitor(m) {
        m.addEventListener('downloadprogress', e => {
          const n = Math.round(100 * e.loaded / (e.total || 1));
          if (n !== percent) report('Downloading model', n);
        });
      }});
      // The language may have changed while the model was loading.
      if (pair !== wanted) { created.destroy?.(); return; }
      session = created;
      report('Ready · on device · English → ' + languageName);
      if (visible) send({op:'ready'}).catch(()=>{});
    } catch (e) {
      report(controller.signal.aborted ? 'Model timed out · restart the browser' :
        e.name === 'NotAllowedError' ? 'Activation required' : 'Model initialization failed');
      if (visible) document.querySelector('#start').disabled = false;
    } finally { clearTimeout(deadline); }
  })().finally(()=>{starting = null;});
  return starting;
}
async function probe() {
  if (!globalThis.Translator?.availability || !globalThis.Translator.create)
    return report('Translator API unavailable');
  try {
    const status = await Translator.availability(pair);
    if (status === 'unavailable') return report('English–' + languageName + ' model unavailable');
    if (status === 'available' && !visible) return await start();
    report(({downloadable:'Model download required', downloading:'Downloading model',
      available:'Ready to start'})[status] || 'Unknown model status');
    if (visible && ['available','downloadable','downloading'].includes(status)) {
      const button = document.querySelector('#start');
      button.disabled = false;
      button.onclick = start;
    }
  } catch { report('Model check failed'); }
}
const fail = () => report('Engine configuration failed');
let initialized = configure().then(probe).catch(fail);
async function handle(m) {
  await initialized;
  if (m.action === 'configure') {
    initialized = configure().then(changed => changed && probe()).catch(fail);
    await initialized;
  }
  if (m.action === 'clear') {
    jobs.length = 0;
    await dispatch({clear:true});
  }
  if (m.action === 'translate' && session && m.items.length) return dispatch({items:m.items});
  return info();
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.target !== (visible ? 'tabEngine' : 'hiddenEngine') || sender.tab) return;
  handle(m).then(reply,()=>reply(null));
  return true;
});
