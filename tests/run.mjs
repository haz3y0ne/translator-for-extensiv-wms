// Run with: node tests/run.mjs   (Node.js 20+, no packages needed)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {load} from './harness.mjs';

const EXT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'extension');
const json = file => JSON.parse(fs.readFileSync(path.join(EXT, file), 'utf8'));
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !detail ? '' : '\n     ' + detail));
  if (!ok) failures++;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Packaged files are consistent.
{
  const manifest = json('manifest.json');
  const langs = json('languages/index.json');
  const defaults = json('defaults.json');
  check('manifest icons exist', Object.values(manifest.icons).every(f => fs.existsSync(path.join(EXT, f))));
  check('manifest description fits the store limit (132)', manifest.description.length <= 132);
  check('every language has a glossary and defaults entry', Object.entries(langs).every(([code, p]) =>
    fs.existsSync(path.join(EXT, p.dictionary)) && defaults.languages[code]));
  check('glossaries and approved list are plain strings', Object.values(langs).every(p => {
    const d = json(p.dictionary);
    return Object.entries(d).every(([k, v]) => typeof k === 'string' && typeof v === 'string' && k.trim() === k);
  }) && json('approved.json').every(s => typeof s === 'string'));
}

// Context rule indexes follow the order in defaults.json: 0 narrow menu, 1 filter buttons, 2 order status.
const items = [['Inventory', -1], ['View details', -1], ['Open', 2], ['Update', 1], ['Not approved text', -1], ['Purchase Orders', 0]];

// French, fresh install.
{
  const x = load(EXT);
  await x.settle();
  await x.popup('preferences', {changes: {language: 'fr'}});
  await x.settle();
  const sync = await x.page({op: 'sync'});
  const batch = await x.page({op: 'batch', items});
  await x.settle(400);
  check('French: page receives configuration', sync && sync.keys.length > 500 && sync.contexts.length === 3);
  check('French: compact labels configured', sync?.compact?.Update?.short === 'MàJ');
  check('French: glossary, translator, context rules, unknown text',
    same(batch, ['Inventaire', '[fr] View details', 'Ouverte', 'Mise à jour', null, 'Achats']), JSON.stringify(batch));
  check('French: translator results cached under cache-fr-v1',
    x.store['cache-fr-v1']?.some(([k, v]) => k === 'View details' && v === '[fr] View details'));
  check('French: only approved phrases reach the translator',
    x.translatorCalls.every(([, s]) => json('approved.json').includes(s)), JSON.stringify(x.translatorCalls));
}

// Saved settings replace the defaults exactly.
{
  const defaults = json('defaults.json');
  const rules = {...defaults, extra: ['Show archived orders'], languages: {fr: {terms: {Dock: 'Quai'}, contexts: []}}};
  const x = load(EXT, {storage: {rules, language: 'fr'}});
  await x.settle();
  const sync = await x.page({op: 'sync'});
  const batch = await x.page({op: 'batch', items: [['Dock', -1], ['Show archived orders', -1], ['Purchase Orders', -1]]});
  await x.settle(400);
  check('Settings: custom term and extra phrase apply', same(batch, ['Quai', '[fr] Show archived orders', 'Bons de commande']), JSON.stringify(batch));
  check('Settings: removed context rules stay removed', sync && sync.contexts.length === 0);
}

// A second language keeps everything separate.
{
  const x = load(EXT, {extraLanguage: true});
  await x.settle();
  await x.popup('preferences', {changes: {language: 'fr'}}); await x.settle();
  const fr1 = await x.page({op: 'batch', items}); await x.settle(400);
  await x.popup('preferences', {changes: {language: 'xx'}}); await x.settle(100);
  const syncXX = await x.page({op: 'sync'});
  const xx = await x.page({op: 'batch', items}); await x.settle(400);
  check('Switch: second language uses its own glossary and model', xx?.[0] === 'XX-Inventory' && xx?.[1] === '[xx] View details', JSON.stringify(xx));
  check('Switch: French-only rules not applied', xx?.[2] === null && syncXX && !syncXX.compact?.Update && !syncXX.contexts.length);
  check('Switch: separate caches', x.store['cache-xx-v1']?.every(([, v]) => v.startsWith('[xx]')) &&
    x.store['cache-fr-v1']?.every(([, v]) => !v.startsWith('[xx]')));
  await x.popup('preferences', {changes: {language: 'fr'}}); await x.settle(100);
  const fr2 = await x.page({op: 'batch', items}); await x.settle(400);
  check('Switch: back to French gives the same results', same(fr1, fr2), JSON.stringify([fr1, fr2]));
  const summary = await x.popup('summary');
  check('Popup: language list and last language reported', summary?.langs?.xx && summary.p.target === 'fr');
  await x.popup('preferences', {changes: {language: 'en'}}); await x.settle(50);
  check('English: pages get no configuration', (await x.page({op: 'sync'})) === null);
  check('English: last language remembered', x.store.target === 'fr' && x.store.language === 'en');
}

// Input validation and trust boundary.
{
  const x = load(EXT);
  await x.settle();
  check('rejects unknown language', (await x.popup('preferences', {changes: {language: 'de'}})) === false);
  check('rejects arbitrary preference keys', (await x.popup('preferences', {changes: {rules: {}}})) === false);
  check('rejects setting the last language directly', (await x.popup('preferences', {changes: {target: 'xx'}})) === false);
  check('rejects cache writes for unknown languages', (await x.popup('persist', {language: 'zz', entries: []})) === false);
  check('pages cannot call privileged requests', (await x.page({op: 'rules', rules: {}})) === undefined);
  check('rejects oversized batches', (await x.page({op: 'batch', items: Array(41).fill(['x', -1])})) === null);
  check('rejects malformed batches', (await x.page({op: 'batch', items: [[{}, -1]]})) === null);
}

// Compact labels in narrow filter rows (translator.js).
{
  const src = fs.readFileSync(path.join(EXT, 'translator.js'), 'utf8');
  const fp = src.slice(src.indexOf('  const filterPanel ='), src.indexOf('\n', src.indexOf('  const filterPanel =')));
  const body = src.slice(src.indexOf('  const actionSelector'), src.indexOf('  const presets'));
  const make = compact => new Function('rules', fp + '\n' + body + '\nreturn compactAction;')({compact});
  const fr = make(json('languages/index.json').fr.compact), none = make({});
  const row = (width, otherText, inPanel = true) => {
    const button = {closest: () => (inPanel ? {} : null)};
    button.parentElement = {clientWidth: width, querySelectorAll: () => [button, {textContent: otherText}], parentElement: null};
    return {parentElement: {closest: () => button}};
  };
  check('compact: Update next to Apply in a narrow row', fr(row(200, 'Appliquer'), 'Update', 'Mise à jour') === 'MàJ');
  check('compact: Apply next to MàJ in a narrow row', fr(row(200, 'MàJ'), 'Apply', 'Appliquer') === 'OK');
  check('compact: wide row keeps full text', fr(row(400, 'Apply'), 'Update', 'Mettre à jour') === 'Mettre à jour');
  check('compact: unrelated neighbour keeps full text', fr(row(200, 'Cancel'), 'Update', 'Mise à jour') === 'Mise à jour');
  check('compact: outside filter panels keeps full text', fr(row(200, 'Apply', false), 'Update', 'Mise à jour') === 'Mise à jour');
  check('compact: language without compact rules unchanged', none(row(200, 'Apply'), 'Update', 'Mise à jour') === 'Mise à jour');
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
