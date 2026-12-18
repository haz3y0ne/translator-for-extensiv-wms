(() => {
  'use strict';
  const attributes = ['placeholder','aria-label','aria-description','title','alt','data-original-title','label'];
  const hard = 'script,style,noscript,template,code,pre,kbd,samp,svg,canvas,iframe,object,embed,' +
    'input[type=hidden], [contenteditable]:not([contenteditable=false]),' +
    '[role=textbox]:not(input,textarea), [translate=no], .notranslate, [data-protected], [data-operational], address,' +
    '[role=gridcell], [role=cell], [data-rowindex], .k-grid-row, datalist, option:not([value])';
  const invoicePage = /^\/PresentationTier\/ManageInvoices\.aspx$/i.test(location.pathname);
  const legacyPage = /^\/PresentationTier\/[^/]+\.aspx$/i.test(location.pathname);
  const invoiceActions = new Map(Object.entries({
    btnSearch:'Search', btnPrintPeriodInvoice:'Print Period Invoice', btnExportDlg:'Export...',
    btnPrintDlg:'Print...', btnNotifyDlg:'Notify...', btnQBInvoiceQueue:'QB Invoice Queue',
    btnUndoInvoicing:'Undo QB Export'
  }));
  const invoiceFields = new Set(['Customer','Facility','Value','Include','Date Range','Begin','End','When',
    'Orders','Receivers','Assemblies','Adj. & Storage','Exported','Not Exported','Select All',
    'Total Charges:','Select date'].map(s=>s.toLowerCase()));
  function legacyLabel(el,key) {
    if (!legacyPage) return false;
    if (el.closest('[id*="_div-header-"],th,[role=columnheader]')) return true;
    if (!invoicePage || el.closest('#TransGrid_div,[role=grid],select,option,textarea,output,.data-row,[id^=cbb]')) return false;
    if (invoiceActions.has(el.closest('[id^=btn]')?.id)) return true;
    if (key.startsWith('To export invoice data to QuickBooks:')) return true;
    if (!invoiceFields.has(key.toLowerCase())) return false;
    if (el.closest('label,legend') || key.toLowerCase()==='total charges:') return true;
    const table = el.closest('table');
    return !table || !!table.querySelector('#cbbCustomers,#cbbFacilities,#ddlField,#ddlDateField,#tbDateRangeBegin,#cbSelectAll,[id^=cbInclude]');
  }
  const send = m => chrome.runtime.sendMessage(m);
  const read = (n,a) => a === 'buttonCaption' ? n.getAttribute('value') : a ? n.getAttribute(a) : n.data;
  const write = (n,a,v) => a ? n.setAttribute(a,v) : n.data = v;
  // A Web Forms submit button posts its caption. Paint a local label without
  // touching value, name, form ownership, event handlers or the DOM structure.
  const paints = new Map();
  function unpaint(rec) {
    const paint = paints.get(rec);
    if (!paint) return;
    paints.delete(rec);
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s=>s!==paint.sheet);
    if (paint.added && paint.node.getAttribute('aria-label')===rec.output)
      paint.node.removeAttribute('aria-label');
  }
  async function paintButton(node,rec,label) {
    const style = getComputedStyle(node);
    const size = Math.min(14,parseFloat(style.fontSize)||12);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = 'bold '+size+'px Arial';
    const width = Math.ceil(ctx.measureText(label).width)+4;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('width',width);
    svg.setAttribute('height','22');
    const text = document.createElementNS(svg.namespaceURI,'text');
    text.setAttribute('x','50%');
    text.setAttribute('y','50%');
    text.setAttribute('text-anchor','middle');
    text.setAttribute('dominant-baseline','central');
    text.setAttribute('fill',style.color);
    text.setAttribute('style','font:bold '+size+'px Arial');
    text.textContent = label;
    svg.append(text);
    const img = new Image();
    img.src = 'data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    if (records.get(node)?.get('buttonCaption')!==rec || read(node,'buttonCaption')!==rec.source ||
        eligible(node,'buttonCaption',rec.key)!==rec.index) return;
    const sheet = new CSSStyleSheet();
    const selector = 'input#'+CSS.escape(node.id)+':is([type=submit],[type=button])[value="'+CSS.escape(rec.source)+'"]';
    sheet.replaceSync('@media screen and (forced-colors:none){'+selector+'{'+
      'background-image:url("'+img.src+'")!important;background-position:center!important;'+
      'background-size:'+width+'px 22px!important;background-repeat:no-repeat!important;'+
      'min-width:'+(width+12)+'px!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}}');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets,sheet];
    const added = !node.hasAttribute('aria-label');
    if (added) node.setAttribute('aria-label',label);
    paints.set(rec,{node,sheet,added});
    rec.output = label;
    count++;
  }
  const records = new Map(), roots = new Set();
  // Guide copy can be rendered in uppercase or with typographic apostrophes.
  const guideUI = '#pendo-base,#pendo-guide-container,.pendo-guide-container,' +
    '[id^="pendo-resource-center"],[class*="pendo-resource-center"],' +
    '[data-pendo-guide-id],.resource-center,.feedback-popover,[role=dialog],dialog,[role=tooltip]';
  const guideKey = text => text.toLowerCase().replaceAll('’',"'");
  const guideLabels = new Map([
    "Share Your Feedback!",
    "Is the Find Orders page meeting your expectations?",
    "Resource Center",
    "Product Ideas",
    "View, vote and provide feedback",
    "Announcements",
    "Find out what's new",
    "Interactive Guides",
    "Learn more about this page",
    "Recent Notifications",
    "View past alerts",
    "Product Roadmap",
    "See what's ahead on our product roadmap",
    "Resources",
    "Explore all support resources",
  ].map(key=>[guideKey(key),key]));
  // Smart UI exposes separate text nodes for its sidebar icons and captions.
  const wmsUI = '#verticalMenu,#verticalMenuWithIcon,[id^="wms_"],[id^="icon_wms_"],' +
    '[id^="search_collapse"],#Manage,#Create,#Allocate,#Batch,#Documents,' +
    '#grid_with_remote_datamenu,[role=menubar],header a,label[for$="virtualGridSelectAll"]';
  const filterChoices = '#IndexOptionsSearchBy,#IndexOptionsStatus,#SearchByReferenceNumber,' +
    '#SearchByPurchaseOrderNumber,#SearchByShipTo,#SearchByOrderNote,#SearchByInventoryAllocated,#SearchByAsn';
  const filterPanel = '#sortable-section,[id^="search_collapse"],.k-panelbar,.panel-heading,.filter-panel,.search-panel';
  const filterLabels = new Map([
    'Saved Views','Date Search','Filter By','Arrival date','Start','End','Receipt Details',
    'Receipt Status','Reference ID','Purchase Order Number','Receipt Advice Number',
    'Receipt Advice Status','Sent','Not Sent','Search by Transaction','First Transaction',
    'Last Transaction','Search by Item Detail','SKU/UPC','Qualifier','Custom Field',
    'Supplier',"Search by Track-By's",'Does not contain','Contains','All','Unspecified'
  ].map(key=>[guideKey(key),key]));
  const operators = new Set(['Contains','Does not contain','Starts With','Ends With','Equals',
    'Is equal to','Is not equal to','Is empty','Is not empty']);
  function filterOption(option,key) {
    if (!option.matches('option[value]')) return false;
    const select = option.closest('select');
    if (!select || select.matches('#Customer,#Facility,[data-customer],[data-product]')) return false;
    const field = [select.id,select.name,select.getAttribute('aria-label')].join(' ');
    if (/customer|facility|warehouse|company/i.test(field)) return false;
    if (operators.has(key) && select.options.length <= 24 &&
        (select.closest(filterPanel) || /search|operator|comparison|filter/i.test(field))) {
      // Recognize an operator list by its other choices, even after translation.
      return [...select.options].some(o=>o!==option &&
        operators.has(records.get(o.firstChild)?.get('')?.key ?? filterLabels.get(guideKey(o.text)) ?? o.text));
    }
    if (key === 'Arrival date') return /date|filterby|searchby/i.test(field) || !!select.closest(filterPanel);
    return key === 'All' && /status/i.test(field);
  }
  const actionSelector = 'button,[role=button],.k-button';
  // In narrow filter rows, a language pack can shorten a pair of buttons
  // (French: Update/Apply become "MàJ"/"OK"). See "compact" in languages/index.json.
  function compactAction(node,key,value) {
    const own = rules.compact?.[key];
    const pair = own && rules.compact[own.pairedWith];
    if (!own || !pair) return value;
    const button = node.parentElement.closest(actionSelector);
    if (!button || !button.closest(filterPanel+',#root')) return value;
    let row = button.parentElement;
    for (let i=0;row && i<4;i++,row=row.parentElement) {
      const width = row.clientWidth;
      if (width > 320) break;
      if (!width || width < 95) continue;
      const actions = row.querySelectorAll(actionSelector);
      if (actions.length < 2 || actions.length > 4) continue;
      const other = [own.pairedWith, ...pair.full, pair.short];
      if (![...actions].some(b=>b!==button && other.includes(b.textContent.trim()))) continue;
      if (own.full.includes(value)) return own.short;
    }
    return value;
  }
  const presets = new Set(['Today','Yesterday','This Month','Last Month',
    'Last 7 Days','Last 14 Days','Last 30 Days','Last 60 Days','Last 90 Days']);
  const captions = new Set(['Results','Selected','Sort:','Sort','Transaction ID','Select all','Select All',
    'NOTE','Note','NOTE:','Note:','Search Filters applied','Search Filters Applied','All rights reserved']);
  function wmsCaption(el,key) {
    if (['Saved Views','Date Search','Search by Transaction','Search by Item Detail',"Search by Track-By's"].includes(key)
        && el.closest('#root') && !el.closest('li,[role=listitem]')) return true;
    if (filterLabels.has(guideKey(key)) && !el.closest('li,[role=listitem],#Customer,#Facility') &&
        (el.closest(filterPanel) || el.closest('[role=radio],.control-label,.form-label'))) return true;
    if (guideLabels.has(guideKey(key)) && el.closest(guideUI)) return true;
    if (key === '3PL Manager' && el.closest('header,[role=banner]')) return true;
    if (el.closest('.k-menu-group .k-menu-link,.k-menu-group .k-link')) return true;
    if (el.closest(wmsUI)) return true;
    if (el.closest('li, [role=listitem], [role=listbox], #Customer, #Facility')) return false;
    if (el.closest('#sortable-section') && (presets.has(key) ||
      ['Search For','Search By','Choose a Batch','Warehouse Instructions','Inventory Allocated',
       'First Transaction ID','Last Transaction ID'].includes(key))) return true;
    return (captions.has(key) || ['RESULTS','SELECTED','SORT','SORT:','TRANSACTION ID'].includes(key)) && !!el.closest('#root') &&
      !!(document.getElementById('verticalMenu') || document.getElementById('grid_with_remote_data'));
  }
  let rules, observer, generation = 0, timer, running = false, count = 0, reported = 0;
  function eligible(node, attr, key) {
    const el = attr ? node : node.parentElement;
    if (!el || !node.isConnected || node.ownerDocument !== document) return null;
    if (!rules.keys.has(key)) return null;
    if (attr === 'label' && !el.matches('option,optgroup')) return null;
    if (el.closest(hard) || (rules.exclude && el.closest(rules.exclude))) return null;
    if (invoicePage && el.closest('#TransGrid_div') && !el.closest('[id^="TransGrid_div-header-"]')) return null;
    if (invoicePage && el.closest('#cbbCustomers,#cbbFacilities')) return null;
    const caption = attr === 'buttonCaption';
    if (caption && (!invoicePage || invoiceActions.get(el.id)!==key ||
        !el.matches('input[type=button],input[type=submit]'))) return null;
    const legacy = legacyLabel(el,key);
    const invoiceOption = invoicePage && el.matches('#ddlField option[value],#ddlDateField option[value]');
    if (el.closest('td') && !legacy && !invoiceOption) return null;
    // The profile button also shows the user's name and avatar: only explicit context rules apply there.
    const profile = '#HeaderProfileMenuBtn';
    if (el.closest(profile)) {
      const role = rules.contexts.findIndex(c=>c.selector === profile && c.keys.has(key));
      return !attr && role >= 0 ? role : null;
    }
    if (!attr && el.closest('textarea,input,output')) return null;
    const option = el.closest('option,[role=option],optgroup');
    if (option) {
      const select = presets.has(key) && el.closest('#sortable-section select:not(#Customer,#Facility)');
      const datePreset = select && [...select.options].some(o=>o!==option &&
        presets.has(records.get(o.firstChild)?.get('')?.key ?? o.text));
      if (!invoiceOption && !el.closest(rules.options) && !option.matches('option[value=""],option[disabled][value]') &&
          !el.closest(filterChoices) && !datePreset && !filterOption(option,key)) return null;
    } else if (!legacy && !el.closest(rules.include) && !wmsCaption(el,key) &&
      !(attr && el.matches('input,textarea,select,a,img,[tabindex],[role=combobox],[role=searchbox],[role=link]'))) return null;
    const index = rules.contexts.findIndex(c=>c.keys.has(key) && el.closest(c.selector));
    if (index < 0 && !rules.general.has(key)) return null;
    return index;
  }
  function release(n,a,rec) {
    if (rec.output != null) {
      count--;
      if (a === 'buttonCaption') unpaint(rec);
      else if (read(n,a) === rec.output) write(n,a,rec.source);
    }
    const map = records.get(n);
    map.delete(a);
    if (!map.size) records.delete(n);
  }
  function inspect(n,a,batch) {
    let source = read(n,a);
    const old = records.get(n)?.get(a);
    if (old) {
      if (source === (a === 'buttonCaption' ? old.source : old.output ?? old.source) && eligible(n,a,old.key) === old.index) return;
      release(n,a,old);
      source = read(n,a);
    }
    if (!source || source.length > 512) return;
    let key = source.trim().replace(/\s+/g,' ');
    if (!rules.keys.has(key) && key.length <= 80) {
      const el = a ? n : n.parentElement;
      const normalized = guideKey(key);
      if (guideLabels.has(normalized) && el?.closest(guideUI)) key = guideLabels.get(normalized);
      else if (filterLabels.has(normalized) && el?.closest(filterPanel+',#root,label,option,[role=heading],h1,h2,h3,h4,h5,h6'))
        key = filterLabels.get(normalized);
    }
    const index = eligible(n,a,key);
    if (index == null) return;
    const rec = {source,key,index};
    if (!records.has(n)) records.set(n,new Map());
    records.get(n).set(a,rec);
    batch.push({n,a,rec});
  }
  async function translate(batch, token) {
    const items = batch.map(({rec})=>[rec.key,rec.index]);
    const results = await send({op:'batch',items}).catch(()=>null);
    if (generation !== token) return;
    if (!Array.isArray(results)) { stop(); return; }
    const painting = [];
    batch.forEach(({n,a,rec},i)=>{
      if (records.get(n)?.get(a) !== rec) return;
      const value = results[i];
      if (!value || read(n,a)!==rec.source || eligible(n,a,rec.key)!==rec.index) {
        release(n,a,rec);
        return;
      }
      if (a === 'buttonCaption') {
        painting.push(paintButton(n,rec,value).catch(()=>{
          if (records.get(n)?.get(a)===rec) release(n,a,rec);
        }));
        return;
      }
      const label = a ? value : compactAction(n,rec.key,value);
      rec.output = rec.source.replace(rec.source.trim(),()=>label);
      count++;
      if (rec.output !== rec.source) write(n,a,rec.output);
    });
    await Promise.all(painting);
  }
  function* walk(root) {
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n=root; n; n=walker.nextNode()) yield n;
  }
  const pause = () => new Promise(resolve=>setTimeout(resolve,0));
  async function drain(token) {
    running = true;
    let batch = [], steps = 0;
    while (roots.size && token === generation) {
      const group = [...roots];
      roots.clear();
      const hidden = [];
      for (const root of group) {
        if (root.nodeType === 1 && root.closest('[hidden],[aria-hidden=true]')) hidden.push(root);
      }
      const later = new Set(hidden);
      for (const root of [...group.filter(n=>!later.has(n)),...hidden]) {
        if (!root.isConnected) continue;
        for (const n of walk(root)) {
          if (token !== generation) return;
          if (n.nodeType === 3) inspect(n,'',batch);
          else if (n.nodeType === 1) {
            if (invoicePage && (invoiceActions.has(n.id) || records.get(n)?.has('buttonCaption')))
              inspect(n,'buttonCaption',batch);
            for (const a of attributes) if (n.hasAttribute(a) || records.get(n)?.has(a)) inspect(n,a,batch);
          }
          if (batch.length >= 40) {
            await translate(batch,token);
            batch = [];
          }
          if (++steps % 350 === 0) await pause();
        }
      }
      if (batch.length) { await translate(batch,token); batch = []; }
    }
    if (token === generation) {
      running = false;
      if (reported !== count) {
        reported = count;
        send({op:'updated'}).catch(()=>{});
      }
    }
  }
  function schedule(n) {
    if (!n || roots.has(n)) return;
    for (let p=n.parentNode;p;p=p.parentNode) if (roots.has(p)) return;
    roots.add(n);
    if (!running && !timer) timer = setTimeout(()=>{
      timer = null;
      drain(generation);
    },45);
  }
  function mutations(changes) {
    let removed = false;
    for (const m of changes) {
      const n = m.target;
      if (m.type === 'childList') {
        removed ||= !!m.removedNodes.length;
        for (const child of m.addedNodes) schedule(child);
      } else {
        const a = m.attributeName || '';
        const rec = records.get(n)?.get(a);
        if (rec && rec.output != null && rec.output === read(n,a)) continue;
        if (a === 'class') {
          const before = new Set((m.oldValue || '').split(/\s+/));
          const after = new Set((n.getAttribute('class') || '').split(/\s+/));
          if (!rules.classWildcard && !rules.classes.some(c=>before.has(c)!==after.has(c))) continue;
        }
        schedule(n);
      }
    }
    if (removed) {
      for (const [node,map] of records) if (!node.isConnected || node.ownerDocument !== document)
        for (const [a,r] of map) release(node,a,r);
      if (count !== reported && !running && !timer) {
        reported = count;
        send({op:'updated'}).catch(()=>{});
      }
    }
  }
  function stop() {
    generation++;
    observer?.disconnect();
    clearTimeout(timer);
    timer = null;
    running = false;
    roots.clear();
    for (const [n,map] of records) for (const [a,r] of map) release(n,a,r);
    reported = 0;
    rules = null;
  }
  async function sync() {
    stop();
    const token = generation;
    const config = await send({op:'sync'}).catch(()=>null);
    if (!config || generation !== token) return;
    rules = config;
    rules.general = new Set(config.keys);
    rules.keys = new Set(config.keys);
    for (const c of rules.contexts) {
      c.keys = new Set(c.keys);
      for (const k of c.keys) rules.keys.add(k);
    }
    observer = new MutationObserver(mutations);
    const selectors = [hard,guideUI,filterPanel,rules.include,rules.exclude,rules.options,...rules.contexts.map(c=>c.selector)].join(',');
    rules.classes = [...selectors.matchAll(/\.([\w-]+)/g)].map(m=>m[1]);
    rules.classWildcard = selectors.includes('[class') || selectors.includes('\\');
    const watched = [...selectors.matchAll(/\[([\w-]+)/g)].map(m=>m[1]);
    observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,
      attributeFilter:[...new Set([...attributes,...watched,'class','id','role','type','value','disabled',
        'translate','tabindex','contenteditable','data-protected','data-operational','data-rowindex','data-ui-options'])]});
    schedule(document.documentElement);
  }
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if (m.op === 'count') reply(count);
    if (m.op === 'sync') { sync(); reply(true); }
  });
  addEventListener('pageshow',e=>{if (e.persisted) sync();});
  sync();
})();
