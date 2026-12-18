const editor = document.querySelector('textarea');
const message = document.querySelector('#message');
const defaults = fetch('defaults.json').then(r=>r.json());
const registry = fetch('languages/index.json').then(r=>r.json());
const show = data => editor.value = JSON.stringify(data,null,2);
chrome.storage.local.get('rules').then(async data=>show(data.rules || await defaults));
document.querySelector('#reset').onclick = async()=>show(await defaults);
function phrase(s) {
  if (typeof s!=='string' || !s.trim() || s!==s.trim() || s.length>240) throw Error('Use short, trimmed, non-empty phrases.');
}
function terms(map) {
  if (!map || typeof map!=='object' || Array.isArray(map)) throw Error('Expected a dictionary object.');
  for (const [key,value] of Object.entries(map)) { phrase(key); phrase(value); }
}
function selector(css) {
  if (typeof css!=='string') throw Error('Expected a CSS selector.');
  document.querySelector(css);
}
function language(code, rules, langs) {
  if (!Object.hasOwn(langs, code)) throw Error('Unknown language "'+code+'". Available: '+Object.keys(langs).join(', ')+'.');
  if (!rules || typeof rules!=='object' || Array.isArray(rules)) throw Error('"languages.'+code+'" must be an object.');
  if (!Array.isArray(rules.contexts) || !rules.contexts.every(c=>c && typeof c==='object'))
    throw Error('"languages.'+code+'.contexts" must be a list of {selector, terms} objects.');
  terms(rules.terms);
  rules.contexts.forEach(c=>{selector(c.selector);terms(c.terms);});
}
document.querySelector('#save').onclick = async()=>{
  try {
    if (editor.value.length > 200000) throw Error('Rules are too large.');
    const r = JSON.parse(editor.value);
    if (!r || typeof r!=='object' || Array.isArray(r)) throw Error('Expected a JSON object.');
    if (!Array.isArray(r.extra)) throw Error('"extra" must be a list of phrases.');
    if (!r.languages || typeof r.languages!=='object' || Array.isArray(r.languages))
      throw Error('"languages" must be an object such as {"fr": {"terms": {}, "contexts": []}}.');
    selector(r.include);
    selector(r.options);
    if (r.exclude!=='') selector(r.exclude);
    r.extra.forEach(phrase);
    const langs = await registry;
    for (const [code, rules] of Object.entries(r.languages)) language(code, rules, langs);
    if (!await chrome.runtime.sendMessage({op:'rules',rules:r})) throw Error('Unable to save settings.');
    message.textContent='Saved. Open frames have been asked to refresh.';
  } catch (e) { message.textContent=e.message; }
};
