const $ = id => document.getElementById(id);
const send = (op, data={})=>chrome.runtime.sendMessage({op,tabId,...data});
let tabId, timer, revision = 0, target, built = false;
// English is the original. One button per language in languages/index.json.
function buildLanguages(langs) {
  if (built) return;
  built = true;
  for (const [code, pack] of Object.entries(langs)) {
    const button = document.createElement('button');
    button.textContent = pack.name;
    button.lang = code;
    button.dataset.language = code;
    button.onclick = () => change({language:code}, !$('automatic').checked);
    $('languages').append(button);
  }
}
function status(info) {
  $('state').textContent = info.state + (info.percent == null ? '' : ' '+info.percent+'%');
  const bar = document.querySelector('progress');
  bar.hidden = info.percent == null;
  bar.value = info.percent || 0;
  $('cache').textContent = info.size || 0;
  $('hint').textContent = !info.ready ? 'English remains active. Open Model setup to check support or start the download.' :
    info.visible ? 'Keep the local model tab open.' : 'Local translation • English to ' + info.languageName;
}
async function refresh() {
  const request = ++revision;
  const result = await send('summary');
  if (request !== revision) return;
  if (!result) { $('state').textContent = 'Unable to inspect this tab'; return; }
  const {p,info,frames,langs} = result;
  buildLanguages(langs);
  target = p.target;
  status(info);
  for (const button of $('languages').querySelectorAll('button'))
    button.setAttribute('aria-pressed', p.language === button.dataset.language);
  for (const key of ['automatic','debug']) $(key).checked = p[key];
  const active = frames.filter(f=>f.count!=null);
  $('frames').textContent = active.length;
  $('total').textContent = active.reduce((n,f)=>n+f.count,0);
  $('current').disabled = !active.length;
  if (!active.length && info.ready) $('hint').textContent = 'No injected frames. Check permissions and reload the WMS page.';
  $('details').hidden = !p.debug;
  document.querySelector('ol').replaceChildren(...frames.map(f=>{
    const li=document.createElement('li');
    li.textContent = '#'+f.id+' ← '+(f.parent<0?'top':'#'+f.parent)+' · '+
      (f.count==null?'Inaccessible / no response':'Injected · '+f.count)+' · '+f.url;
    return li;
  }));
}
async function change(changes,current=false) {
  await send('preferences',{changes,current});
  await refresh();
}
chrome.runtime.onMessage.addListener((m,s)=>{
  if (m.op==='progress') status(m.info);
  if (m.op==='updated' && s.tab?.id===tabId && !timer)
    timer=setTimeout(()=>{timer=null;refresh();},350);
});
chrome.tabs.query({active:true,currentWindow:true}).then(([tab])=>{
  tabId=tab.id;
  $('en').onclick=()=>change({language:'en'});
  for (const key of ['automatic','debug']) $(key).onchange=()=>change({[key]:$(key).checked});
  $('restore').onclick=()=>change({language:'en'});
  $('current').onclick=()=>change({language:target},true);
  $('clear').onclick=async()=>{await send('clear');refresh();};
  $('setup').onclick=()=>send('setup');
  $('settings').onclick=()=>chrome.runtime.openOptionsPage();
  $('refresh').onclick=refresh;
  refresh();
});
