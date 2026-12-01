// ==UserScript==
// @name         Discord Wiki — Sparse Explorer
// @namespace    https://github.com/JadanPoll/Discord-Wiki
// @version      0.15.30
// @description  Source-backed topics and selective reading inside Discord. No account credentials or background retrieval.
// @match        https://discord.com/*
// @run-at       document-end
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.setClipboard
// ==/UserScript==

(async function () {
  'use strict';
  if(window.top!==window.self)return;
  const VERSION = '0.15.30', KEY = 'dw-sparse-v1', ROOT = 'dw-sparse-explorer';
  if(document.getElementById(ROOT)||document.getElementById('dw-boot'))return;
  // Independent diagnostics: mount before the storage/application layer.
  const started=new Date().toISOString(),journal=[],failures=[];
  let bootStep='storage',extraReport=()=>({}),publishInteraction=()=>{};
  const metrics={composer:{blockedFocus:0,allowedFocus:0,explicitTaps:0,tabGrants:0,navigationResets:0,guardedEditors:0,canvasInert:0,lastFocusKind:'none',keyboardResizes:0},appearance:{explicitToggles:0,repairs:0,viewportResizes:0,focusEvents:0,blurEvents:0},canvas:{opens:0,closes:0,pans:0,pinches:0,zooms:0,cancels:0,inspections:0,sourceJumps:0,sourceJumpLocal:0,sourceJumpFallback:0,labels:0,serverOpens:0,serverJumps:0,folderToggles:0,flings:0,flingStops:0,fitCount:0,peakVelocity:0,historyAttempts:0,historyAdded:0,historyEmpty:0,historyBlocked:0,historyRearms:0,historyEndConfirmed:0,historyStalled:0,historyLateAdded:0,historyPendingTimeouts:0,historyResourceCompletions:0,historyDriverSteps:0,historyDriverProgress:0,historyTraversals:0,historyPrefetches:0,historyDirectionHandoffs:0,forumBatches:0,forumAdded:0,softNavigations:0,softNavigationUnavailable:0,historyRecoveryAttempts:0,historyRecoveryProgress:0,historyDirectionChanges:0,historyBatchesCompleted:0,historyBatchesPartial:0,historyBatchPages:0,explorationWrites:0,explorationSeen:0,explorationResumes:0,explorationSamples:0,explorationMovingSamples:0,explorationVisibleCandidates:0,explorationEntryUnseen:0,explorationEntryJumps:0,explorationEntryLoads:0,forumOpens:0,nativeScrollEvents:0,historyWindowChanges:0,geometryUpdates:0,historyGapFilled:0,historyRestores:0,historyObserved:0,cardScrolls:0,cardScrollDistance:0,cardEdgePans:0,cardScrollRebinds:0},marks:{favorite:0,note:0,noteOpens:0,noteFocus:0,noteInputEvents:0,noteFocusLost:0,noteComposerFocus:0},scans:0,scanMs:0,maxScanMs:0,storageReads:0,storageWrites:0,storageVerified:0,storageMismatch:0,storageDelayed:0,storageOrderOnly:0,storageLastMismatch:null,actions:{},selection:{attempts:0,resolved:0,rejected:0},navigation:{channelChanges:0,messageJumps:0},clipboard:{attempts:0,success:0,fallback:0}};
  const diagnostic=document.createElement('div');diagnostic.id='dw-boot';
  diagnostic.style.cssText='all:initial!important;position:fixed!important;top:3px!important;right:8px!important;z-index:2147483647!important;display:block!important';
  const ds=diagnostic.attachShadow({mode:'open'});
  const st=document.createElement('style');st.textContent=':host{color:#222;font:13px system-ui}button{font:13px system-ui;background:white;color:#222;border:1px solid #94a3b8;border-radius:6px;padding:7px 10px;cursor:pointer}section{position:fixed;top:52px;right:12px;width:min(560px,calc(100vw - 24px));max-height:85vh;overflow:auto;background:#fff;color:#222;border:1px solid #94a3b8;border-radius:10px;padding:12px;box-sizing:border-box;box-shadow:0 6px 28px #0005;font:13px system-ui}textarea{width:100%;height:min(50vh,360px);box-sizing:border-box;resize:vertical;font:12px monospace;color:#111;background:#f8fafc}header{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:8px}strong{flex:1}p{margin:7px 0} [hidden]{display:none!important}';ds.append(st);
  const boot=document.createElement('button');boot.textContent='Wiki v'+VERSION+' · starting';boot.style.cssText='font-size:12px;line-height:16px;padding:4px 7px;white-space:nowrap';ds.append(boot);
  const diagPanel=document.createElement('section');diagPanel.hidden=true;ds.append(diagPanel);
  const header=document.createElement('header');diagPanel.append(header);
  const heading=document.createElement('strong');heading.textContent='Discord Wiki v'+VERSION+' · Diagnostics';header.append(heading);
  function db(label,fn){const btn=document.createElement('button');btn.textContent=label;btn.onclick=fn;header.append(btn);return btn}
  const diagStatus=document.createElement('p');diagPanel.append(diagStatus);
  const area=document.createElement('textarea');area.readOnly=true;area.setAttribute('aria-label','Diagnostic report');diagPanel.append(area);
  const privacy=document.createElement('p');privacy.textContent='Copy report: no conversation text. Copy DOM: includes rendered text and structural attributes; omits scripts, editors and URL query strings. Review before sharing.';diagPanel.append(privacy);
  function safeError(e){
    const allowed=new Set(['Error','TypeError','ReferenceError','SyntaxError','RangeError','NotAllowedError','SecurityError','QuotaExceededError','InvalidStateError','AbortError','DataCloneError']);
    const name=allowed.has(e?.name)?e.name:'UnknownError';
    const msg=String(e?.message||'');
    const structural=/^(?:[A-Za-z_$][\w$]* is not defined|Cannot access '[\w$]+' before initialization|Cannot read properties of (?:null|undefined) \(reading '[\w$]+'\)|[\w.$]+ is not a function)$/;
    return {name,detail:structural.test(msg)||/^Can't find variable: [A-Za-z_$][\w$]*$/.test(msg)||msg==='Saved workspace readback differs from requested state'?msg:undefined};
  }
  const fallbackEvents=[];let fallbackCount=0;
  function updateDiagnosticBadge(){
    boot.textContent='Wiki v'+VERSION+(failures.length?' · '+failures.length+' errors':'')+(fallbackCount?' · '+fallbackCount+' fallbacks':'');
    boot.style.borderColor=fallbackCount?'#b45309':failures.length?'#b91c1c':'#94a3b8';
    boot.title=fallbackEvents.length?'Last fallback: '+fallbackEvents.at(-1).area+' · '+fallbackEvents.at(-1).reason:'Open diagnostics';
  }
  function noteFallback(area,reason,method){
    fallbackCount++;
    fallbackEvents.push({at:new Date().toISOString(),area,reason,method});
    if(fallbackEvents.length>40)fallbackEvents.shift();
    updateDiagnosticBadge();
    console.warn('[DW] fallback',area,reason,method);publishInteraction('fallback',area+' · '+method);
  }
  function fail(stage,e){failures.push({at:new Date().toISOString(),stage,...safeError(e)});if(failures.length>30)failures.shift();updateDiagnosticBadge();publishInteraction('error',stage+' · '+safeError(e).name)}
  function count(selector){try{return document.querySelectorAll(selector).length}catch{return null}}
  function snapshot(){let app={};try{app=extraReport()}catch(e){app={snapshotError:safeError(e)}}
    return {schema:1,version:VERSION,started,exported:new Date().toISOString(),phase:bootStep,
      browser:{viewport:[innerWidth,innerHeight],touchPoints:navigator.maxTouchPoints,readyState:document.readyState,body:!!document.body,shadowDOM:typeof Element.prototype.attachShadow==='function',clipboard:typeof navigator.clipboard?.writeText==='function'},
      storage:{legacyRead:typeof GM_getValue==='function',legacyWrite:typeof GM_setValue==='function',modernRead:typeof GM!=='undefined'&&typeof GM.getValue==='function',modernWrite:typeof GM!=='undefined'&&typeof GM.setValue==='function'},
      page:{channelRoute:location.pathname.startsWith('/channels/'),messageContents:count('[id^="message-content-"]'),messageRows:count('[id^="chat-messages-"]'),reactions:count('[class*="reactions_"]'),focusClass:document.documentElement.classList.contains('dw-focus'),overlayPresent:!!document.getElementById(ROOT)},app,metrics,failures,journal,fallbacks:{count:fallbackCount,recent:fallbackEvents}};
  }
  const diagnosticCopy={attempts:0,success:0,manual:0,last:null};let diagnosticCopyBusy=false;
  function refreshReport(){const report=snapshot();area.value=JSON.stringify(report,null,2);diagStatus.textContent='Phase: '+bootStep+' · '+failures.length+' errors · '+fallbackCount+' fallbacks'+(fallbackEvents.length?' · Last: '+fallbackEvents.at(-1).area+' — '+fallbackEvents.at(-1).reason+' → '+fallbackEvents.at(-1).method:'');}
  function selectDiagnosticText(){area.focus();area.select();area.setSelectionRange(0,area.value.length)}
  async function boundedClipboardCall(fn,ms=2200){
    let timer;try{return await Promise.race([Promise.resolve(fn()).then(()=> 'copied'),new Promise(resolve=>{timer=setTimeout(()=>resolve('timeout'),ms)})])}
    finally{clearTimeout(timer)}
  }
  async function copyDiagnosticText(kind,produce){
    if(diagnosticCopyBusy)return;
    diagnosticCopyBusy=true;diagnosticCopy.attempts++;
    diagnosticCopy.last={kind,state:'preparing',method:null,characters:0};
    diagStatus.textContent='Preparing '+kind+'…';
    try{
      const text=produce();area.value=text;diagnosticCopy.last.characters=text.length;
      diagStatus.textContent='Copying '+kind+'…';
      // Start native clipboard access in the same trusted click, with no await
      // before the call. Safari may deny it, so retain the GM alternative.
      const methods=[];
      if(typeof navigator.clipboard?.writeText==='function')methods.push(['native',()=>navigator.clipboard.writeText(text)]);
      if(typeof GM_setClipboard==='function')methods.push(['legacy GM',()=>GM_setClipboard(text,'text')]);
      if(typeof GM!=='undefined'&&typeof GM.setClipboard==='function')methods.push(['modern GM',()=>GM.setClipboard(text,'text')]);
      for(const [method,fn] of methods){
        diagnosticCopy.last.method=method;diagnosticCopy.last.state='copying';
        try{
          const result=await boundedClipboardCall(fn);
          if(result==='copied'){diagnosticCopy.success++;diagnosticCopy.last.state='copied';diagStatus.textContent=kind+' copied · '+Math.round(text.length/1024)+' Ki characters. Paste into ChatGPT.';return}
          // A hung write might still finish later; do not issue another write.
          diagnosticCopy.last.state='timeout';break;
        }catch(e){diagnosticCopy.last.error=safeError(e)}
      }
      diagnosticCopy.manual++;diagnosticCopy.last.state='manual';noteFallback('diagnostic copy','automatic copy unavailable','manual selection');
      selectDiagnosticText();diagStatus.textContent='Automatic copy unavailable. Report selected — long-press Copy, or use Select all.';
    }catch(e){diagnosticCopy.last.state='error';diagnosticCopy.last.error=safeError(e);fail('diagnostic-copy',e);diagStatus.textContent='Could not prepare '+kind+' · '+safeError(e).name+'. Try Refresh.'}
    finally{diagnosticCopyBusy=false}
  }
  function showReport(){diagPanel.hidden=false;refreshReport()}
  db('Refresh',refreshReport);
  db('Copy report',()=>copyDiagnosticText('Report',()=>JSON.stringify(snapshot(),null,2)));
  // A broad snapshot of the live rendered document, not a selector-based
  // sample. No script execution, request interception or automatic transfer.
  function captureURL(raw,base=location.origin){
    if(!raw)return '';
    try{
      const u=new URL(raw,base);
      if(!['https:','http:'].includes(u.protocol))return '[non-http URL omitted]';
      // Strip credentials, queries and fragments (including signed CDN URLs).
      // Only retain pathnames on known Discord UI/media hosts.
      const discord=/^(?:discord\.com|cdn\.discordapp\.(?:com|net)|media\.discordapp\.net|images-ext-\d+\.discordapp\.net)$/.test(u.hostname);
      return discord?u.origin+u.pathname:u.origin+'/';
    }catch{return '[URL omitted]'}
  }
  function captureAttribute(name,value){
    const n=name.toLowerCase();
    if(/token|secret|password|credential|authorization|session|cookie|nonce|csrf|api[-_]?key/i.test(n))return null;
    if(['src','href','poster','xlink:href'].includes(n)){
      if(value.startsWith('#'))return /^#[\w:.-]+$/.test(value)?value:null;
      return captureURL(value);
    }
    if(n==='srcset')return '[srcset present; URLs omitted]';
    if(n==='style')return value.replace(/url\s*\([^)]*\)/gi,'url(omitted)');
    if(n.startsWith('aria-')||['id','class','role','title','alt','lang','dir','type','name','tabindex','hidden','disabled','checked','selected','open','inert','contenteditable','width','height','viewbox','fill','stroke','d','points','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','opacity','transform','colspan','rowspan','loading','datetime','download','data-list-id','data-list-item-id','data-message-id','data-channel-id','data-testid','data-state','data-slate-node','data-slate-editor'].includes(n))return value;
    // Unknown data attributes are useful for discovery, but their values
    // can contain app state. Keep the name without the value.
    if(n.startsWith('data-'))return '[present]';
    return null;
  }
  function uiStructure(){
    const root=document.body,clone=root.cloneNode(true),live=[root,...root.querySelectorAll('*')],copies=[clone,...clone.querySelectorAll('*')];
    const geometry=[];let omitted=0;
    const skip='script,style,link,meta,noscript,template,iframe,object,embed,input,textarea,[contenteditable="true"],#dw-boot,#dw-sparse-explorer,#dw-note-editor,.dw-native-marks,.dw-channel-marks';
    for(let i=0;i<live.length;i++){
      const n=live[i],c=copies[i];if(!c)continue;
      if(n.matches(skip)||n.closest(skip)){if(c.parentNode)c.remove();omitted++;continue}
      for(const attr of [...c.attributes]){
        const value=captureAttribute(attr.name,attr.value);
        if(value===null)c.removeAttribute(attr.name);else if(value!==attr.value)c.setAttribute(attr.name,value);
      }
      // Geometry is recorded for rendered elements without guessing their roles.
      // HTML contains the entire remaining tree, including offscreen elements.
      if(n instanceof HTMLElement){
        const r=n.getBoundingClientRect();
        if(r.width>0&&r.height>0&&r.bottom>=0&&r.top<=innerHeight&&r.right>=0&&r.left<=innerWidth){
          const style=getComputedStyle(n);
          if(style.display!=='none'&&style.visibility!=='hidden'){
            c.setAttribute('data-capture-index',String(i));
            geometry.push([i,[r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10),[style.display,style.position,style.flex,style.flexDirection,style.flexWrap,style.gap,style.margin,style.padding,style.overflowX,style.overflowY,style.minWidth,style.maxWidth,style.transform,style.fontSize,style.fontWeight,style.zIndex],n.scrollHeight,n.clientHeight]);
          }
        }
      }
    }
    // Comments can contain application metadata and are unnecessary for layout.
    const walker=document.createTreeWalker(clone,NodeFilter.SHOW_COMMENT);const comments=[];while(walker.nextNode())comments.push(walker.currentNode);for(const n of comments)n.remove();
    return {schema:'live-dom-v2',version:VERSION,capturedAt:new Date().toISOString(),page:captureURL(location.href),viewport:[innerWidth,innerHeight],rootClasses:document.documentElement.className,
      counts:{elements:live.length,excluded:omitted,geometry:geometry.length},
      geometryColumns:['captureIndex','rect[x,y,w,h]','computed[display,position,flex,flexDirection,flexWrap,gap,margin,padding,overflowX,overflowY,minWidth,maxWidth,transform,fontSize,fontWeight,zIndex]','scrollHeight','clientHeight'],
      html:clone.outerHTML,geometry};
  }
  db('Copy DOM',()=>copyDiagnosticText('DOM',()=>JSON.stringify(uiStructure())));
  db('Select all',selectDiagnosticText);
  db('Close',()=>{diagPanel.hidden=true});
  boot.onclick=()=>{if(diagPanel.hidden)showReport();else diagPanel.hidden=true};
  (document.body||document.documentElement).append(diagnostic);
  try {
  if(!document.body)await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
  const gmLegacy=typeof GM_getValue==='function'&&typeof GM_setValue==='function';
  const gmModern=typeof GM!=='undefined'&&typeof GM.getValue==='function'&&typeof GM.setValue==='function';
  const storage=gmLegacy?'legacy GM':gmModern?'modern GM':'session only';
  const volatile=new Map();
  if(storage==='session only')noteFallback('storage','persistent GM storage unavailable','session-only storage');
  async function read(key,def){
    metrics.storageReads++;
    if(gmLegacy)return (await GM_getValue(key,def))??def;
    if(gmModern)return (await GM.getValue(key,def))??def;
    return volatile.has(key)?volatile.get(key):def;
  }
  async function write(key,value){
    metrics.storageWrites++;
    if(gmLegacy)return await GM_setValue(key,value);
    if(gmModern)return await GM.setValue(key,value);
    volatile.set(key,value);
  }
  async function copy(text){
    metrics.clipboard.attempts++;
    if(typeof GM_setClipboard==='function'){await GM_setClipboard(text,'text');metrics.clipboard.success++;return;}
    if(typeof GM!=='undefined'&&typeof GM.setClipboard==='function'){await GM.setClipboard(text,'text');metrics.clipboard.success++;return;}
    try{await navigator.clipboard.writeText(text);metrics.clipboard.success++;return;}catch{}
    metrics.clipboard.fallback++;noteFallback('clipboard','automatic copy unavailable','manual text selection');
    const t=document.createElement('textarea');t.value=text;t.style.cssText='position:fixed;inset:12% 5%;width:90%;height:70%;z-index:2147483647;background:white;color:black;font:14px monospace';
    const close=document.createElement('button');close.textContent='Close copy box';close.style.cssText='position:fixed;top:4%;right:5%;z-index:2147483647;background:white;color:black;padding:10px';
    close.onclick=()=>{t.remove();close.remove()};document.body.append(t,close);t.focus();t.select();
    throw Error('Automatic clipboard unavailable; copy from the selected text box.');
  }
  const fresh = () => ({schema:1, sources:{}, topics:{}, visits:[], conversations:[], marks:{}});
  let data, topic = 'General', opened = false, picked = null, packet = [], packetOrigin = '', warning = '';
  const log = [];
  function record(event, detail = '') {
    log.push({at:new Date().toISOString(), event, detail});
    if (log.length > 60) log.shift();
    journal.push({at:new Date().toISOString(),event,detail});if(journal.length>60)journal.shift();
    console.info('[DW]', event, detail);
  }
  const isId = s => typeof s === 'string' && /^\d{15,22}$/.test(s);
  function parseLink(raw) {
    try {
      const u = new URL(raw);
      if (u.origin !== 'https://discord.com') return null;
      const m = u.pathname.match(/^\/channels\/(\d{15,22})\/(\d{15,22})\/(\d{15,22})\/?$/);
      if (!m) return null; // intentionally excludes DMs and ambiguous source links
      const [,guild,channel,message] = m;
      return {guild,channel,message,url:'https://discord.com/channels/'+guild+'/'+channel+'/'+message};
    } catch { return null; }
  }
  // Stable identity for every annotatable resource; message parsing stays strict.
  function markSource(raw){
    // Folder anchors belong to the local navigation system, not Discord URLs.
    const folder=typeof raw==='string'&&raw.match(/^dw-folder:([\w.:-]{1,100})$/);
    if(folder)return {kind:'folder',folder:folder[1],guild:null,channel:null,url:raw};
    const message=parseLink(raw);if(message)return {...message,kind:'message'};
    try{const u=new URL(raw);if(u.origin!=='https://discord.com')return null;
      const m=u.pathname.match(/^\/channels\/(\d{15,22})(?:\/(\d{15,22}))?\/?$/);if(!m)return null;
      const [,guild,channel]=m;return {guild,channel:channel||null,kind:channel?'channel':'server',url:'https://discord.com/channels/'+guild+(channel?'/'+channel:'')};
    }catch{return null}
  }
  function keyOf(s) { return s.guild+'/'+s.channel+'/'+s.message; }
  function topicName(v) {
    const s = String(v || '').trim();
    if (!s || s.length > 120 || (s === 'prototype' || Object.hasOwn(Object.prototype,s))) throw Error('Invalid topic name');
    return s;
  }
  function region(raw) {
    const title=String(raw?.title||'').trim().slice(0,180);
    if(!title||!Array.isArray(raw.messages)||!raw.messages.length||raw.messages.length>100)throw Error('Expected title and 1–100 message links');
    const links=[...new Set(raw.messages.map(u=>{const p=parseLink(u);if(!p)throw Error('Invalid message link');return p.url}))];
    const first=parseLink(links[0]);
    if(links.some(u=>{const p=parseLink(u);return p.guild!==first.guild||p.channel!==first.channel}))throw Error('A conversation must belong to one channel');
    links.sort((a,b)=>{const x=BigInt(parseLink(a).message),y=BigInt(parseLink(b).message);return x<y?-1:x>y?1:0});
    return {id:keyOf(parseLink(links[0])),title,messages:links,topics:[...new Set((Array.isArray(raw.topics)?raw.topics:[]).map(topicName))].slice(0,20),note:String(raw.note||'').slice(0,4000),verified:raw.verified===true};
  }
  function upsert(next,raw){
    const r=region(raw),i=next.conversations.findIndex(x=>x.id===r.id);
    if(i<0)next.conversations.push(r);else next.conversations[i]=r;
    return r;
  }
  function normalize(input) {
    if (!input || input.schema !== 1 || !input.sources || !input.topics) throw Error('Expected Sparse Explorer schema 1');
    const out = fresh();
    for (const value of Object.values(input.sources)) {
      const s = parseLink(value?.url);
      if (!s) throw Error('Invalid source link');
      out.sources[keyOf(s)] = s;
    }
    for (const [name, entries] of Object.entries(input.topics)) {
      const t = topicName(name);
      if (!Array.isArray(entries)) throw Error('Invalid topic entries');
      out.topics[t] = [];
      for (const e of entries) {
        if (!e || !Object.hasOwn(out.sources,e.source)) throw Error('Topic contains unresolved source');
        const note = String(e.note || '').slice(0,4000);
        if (!out.topics[t].some(x => x.source === e.source && x.note === note))
          out.topics[t].push({source:e.source,note});
      }
    }
    if (Array.isArray(input.visits)) out.visits = input.visits.filter(v =>
      v && isId(v.guild) && isId(v.channel) && typeof v.at === 'string'
    ).map(v => ({guild:v.guild,channel:v.channel,at:v.at})).slice(-500);
    if(input.conversations!==undefined){
      if(!Array.isArray(input.conversations))throw Error('Invalid conversations');
      for(const r of input.conversations)upsert(out,r);
    }
    for(const [url,m] of Object.entries(input.marks||{})){
      const src=markSource(url);if(!src||!m||typeof m!=='object')continue;
      const note=String(m.note||'').slice(0,4000),favorite=m.favorite===true;
      if(favorite||note)out.marks[src.url]={kind:src.kind,favorite,note,text:String(m.text||'').slice(0,12000),at:typeof m.at==='string'?m.at:''};
    }
    return out;
  }
  try { data = normalize(await read(KEY,fresh())); }
  catch(e) { data = fresh(); warning = 'Saved data could not be loaded; changes blocked until reload or valid import.'; record('load-failed');fail('load-storage',e); }
  async function latest() {
    if (warning) throw Error(warning);
    return normalize(await read(KEY,fresh()));
  }
  // Object key order is not persistence semantics. Safari's GM bridge may
  // reconstruct dictionaries in a different insertion order.
  function canonicalJSON(value){
    return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  }
  function mismatchSummary(expected,actual){
    const keys=Object.keys(expected);
    const fields=keys.filter(k=>canonicalJSON(expected[k])!==canonicalJSON(actual[k]));
    const marks={missing:0,extra:0,changed:0};
    for(const k of Object.keys(expected.marks)){if(!Object.hasOwn(actual.marks,k))marks.missing++;else if(canonicalJSON(expected.marks[k])!==canonicalJSON(actual.marks[k]))marks.changed++}
    for(const k of Object.keys(actual.marks))if(!Object.hasOwn(expected.marks,k))marks.extra++;
    return {fields,marks,expectedMarks:Object.keys(expected.marks).length,actualMarks:Object.keys(actual.marks).length};
  }
  let saveEpoch=0,saveInFlight=0;
  async function save(next, event) {
    if (warning && event !== 'import') throw Error(warning);
    const expected=normalize(next),signature=canonicalJSON(expected);saveEpoch++;saveInFlight++;
    try{
      await write(KEY,expected);
      let check;
      // Bounded verification reads, never duplicate writes. Allow a delayed bridge
      // update but preserve a genuine mismatch as an explicit failure.
      for(const delay of [0,90,250]){
        if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
        check=normalize(await read(KEY,fresh()));
        if(canonicalJSON(check)===signature){
          if(delay)metrics.storageDelayed++;
          if(JSON.stringify(check)!==JSON.stringify(expected))metrics.storageOrderOnly++;
          metrics.storageVerified++;metrics.storageLastMismatch=null;data=check;warning='';record(event);render();return;
        }
      }
      metrics.storageMismatch++;metrics.storageLastMismatch=mismatchSummary(expected,check);
      data=check;render();record('storage-mismatch',event);
      throw Error('Saved workspace readback differs from requested state');
    }finally{saveInFlight--;saveEpoch++}
  }
  async function merge(incoming) {
    const next = warning ? fresh() : await latest();
    Object.assign(next.sources,incoming.sources);
    for (const [name,entries] of Object.entries(incoming.topics)) {
      const target = next.topics[name] ||= [];
      for (const entry of entries) if (!target.some(e => e.source===entry.source && e.note===entry.note)) target.push(entry);
    }
    const seen = new Set(next.visits.map(v=>JSON.stringify(v)));
    for (const v of incoming.visits) if (!seen.has(JSON.stringify(v))) { next.visits.push(v); seen.add(JSON.stringify(v)); }
    next.visits = next.visits.slice(-500);
    for(const r of incoming.conversations)if(!next.conversations.some(x=>x.id===r.id))next.conversations.push(r);
    for(const [url,m] of Object.entries(incoming.marks))if(!next.marks[url])next.marks[url]=m;
    await save(next,'import');
  }
  function el(tag, text, parent) {
    const node=document.createElement(tag); if(text!==undefined) node.textContent=text;
    if(parent) parent.append(node); return node;
  }
  bootStep='interface';
  const host=el('div'); host.id=ROOT; document.body.append(host);
  const shadow=host.attachShadow({mode:'open'});
  const css=el('style',`
    :host{all:initial;position:fixed!important;right:12px!important;top:3px!important;right:8px!important;bottom:auto!important;z-index:2147483646!important;font:13px system-ui,sans-serif;color:#1e293b}
    *{box-sizing:border-box} button,input,textarea,select{font:inherit} button{cursor:pointer;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#1e293b;padding:6px 9px}
    button:hover{background:#eaf0ff} button:focus-visible,a:focus-visible{outline:2px solid #5265c9} .primary{background:#4663b5;color:white;border-color:#4663b5}
     .panel{z-index:5;position:fixed;right:12px;top:52px;bottom:12px;width:min(310px,calc(100vw - 24px));overflow:auto;background:#f4f1f8;border:1px solid #dedbe5;border-radius:9px;padding:13px;box-shadow:0 4px 18px #27364a14;scrollbar-gutter:stable}
    .launcher{justify-content:flex-end;background:#f7f3ec;padding:0 2px;border:0;border-radius:5px;gap:4px;flex-wrap:nowrap}
    .launcher button{font-size:12px;line-height:16px;padding:4px 7px;white-space:nowrap;touch-action:manipulation}
    .canvas{position:fixed;z-index:3;background:#f7f3ec;color:#283342;border:1px solid #ded9d0;border-radius:9px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 4px 18px #27364a18}
    .canvas-head{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:6px 9px;background:#fffdfa;border-bottom:1px solid #e3ded5}
    .canvas-head button{padding:5px 8px;min-height:30px;touch-action:manipulation}
    .history-overview{display:flex;align-items:center;gap:7px;padding:5px 9px;border-bottom:1px solid #e3ded5;background:#fffdfa;min-width:0;font:11px system-ui;color:#526174}.history-overview[hidden]{display:none}.overview-legend{flex:0 0 auto;line-height:1.35}.overview-track{display:flex;gap:3px;flex:1;min-width:0}.overview-bin{display:flex;flex-direction:column;gap:2px;flex:1 1 0;min-width:0;padding:2px!important;border:1px solid transparent!important;background:none!important;min-height:26px!important;border-radius:4px}.overview-bin[disabled]{opacity:1}.overview-bin[data-current="1"]{border-color:#4663b5!important}.overview-bar{position:relative;display:flex;height:15px;border-radius:2px;overflow:hidden;background:#dce0ef;width:100%}.overview-bar i{display:block;background:#a8bcb0;height:100%}.overview-position{position:absolute;top:0;bottom:0;width:3px;background:#3a59b8;box-shadow:0 0 0 1px #fffdfa;z-index:3;pointer-events:none;transform:translateX(-50%)}.overview-date{font-weight:650;color:#395279;white-space:nowrap;min-width:0}.overview-mark{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed #9d7015;pointer-events:none;z-index:1}.overview-mark[data-note="1"]{border-left:2px solid #8b5d0b}.overview-mark[data-both="1"]{border-right:1px dashed #d9ae47}.overview-bin[disabled] .overview-bar{background:#f4f1eb;border:1px dashed #bbb9b2}.overview-label{font:10px system-ui;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .canvas-count{flex:1;min-width:110px;font-size:12px;line-height:16px;height:32px;overflow:hidden;overflow-wrap:anywhere;color:#657487}
    .canvas-view{position:relative;flex:1;min-height:0;overflow:hidden;overflow:clip;touch-action:none;overscroll-behavior:contain;user-select:none;cursor:grab;background-color:#f5f2eb;background-image:radial-gradient(#d8d4ca 1px,transparent 1px);background-size:20px 20px}
    .canvas-view.dragging{cursor:grabbing}
    .interaction-board{position:absolute;top:7px;left:8px;z-index:3;display:flex;flex-direction:column;align-items:flex-start;gap:3px;max-width:min(360px,72%);pointer-events:none;user-select:none;font:11px/1.35 system-ui;color:#283342}
    .interaction-event{box-sizing:border-box;max-width:100%;padding:3px 7px;border-radius:4px;background:rgba(255,253,250,.94);border:1px solid #ded9d0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.85;animation:dw-event-in .13s ease-out}
    .interaction-event:last-child{opacity:1}.interaction-event:only-child{opacity:.68}.interaction-event[data-kind="fallback"],.interaction-event[data-kind="error"]{color:#92400e;border-color:#d6b47b;background:#fff6e3}
    .interaction-event b{font-weight:650;margin-right:5px}.interaction-event[data-kind="input"] b{color:#395279}
    @keyframes dw-event-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:translateY(0)}}
    @media(prefers-reduced-motion:reduce){.interaction-event{animation:none}}
    .canvas-world{position:absolute;top:0;left:0;transform-origin:0 0;will-change:transform;touch-action:none}
    .canvas-card{position:absolute;width:300px;height:174px;overflow:hidden;box-sizing:border-box;padding:11px 13px;text-align:left;border:1px solid #d9dce3;border-radius:8px;background:#fffdfa;color:#283342;display:flex;flex-direction:column;gap:6px;touch-action:none;cursor:pointer}
    .canvas-card[data-density="1"]{background:#efede8}.canvas-card[data-density="2"]{background:#eae8f1}.canvas-card[data-density="3"]{background:#e1e0ec}
    .canvas-card[data-low="1"]{color:#8792a1;background:#f7f4ee;border-color:#e7e2d9}
    .canvas-card[data-saved="1"]{border-left:4px solid #4663b5}
    .canvas-card[data-favorite="1"]{border-left:4px dashed #c39b38}.canvas-card[data-note="1"]{border-left:4px solid #c39b38}.canvas-markbar{display:flex;gap:4px;position:absolute;right:7px;bottom:5px;background:inherit;border-radius:5px}.canvas-markbar button,.mark-action{min-width:29px;min-height:26px;padding:2px 6px;border:1px solid transparent;background:transparent;color:#687689;font-size:16px;line-height:1}.canvas-markbar button[aria-pressed="true"],.mark-action[aria-pressed="true"]{color:#9a7018;background:#fff1c7}.canvas-preview{padding-bottom:18px}.note-editor{position:fixed;z-index:20;top:54px;right:12px;width:min(360px,calc(100vw - 24px));background:#fff6d9;border:1px solid #d9bf74;border-radius:8px;padding:12px;box-shadow:0 6px 25px #27364a33}.note-editor textarea{min-height:110px;background:#fffdf4}.saved-mark{border-left:3px solid #c39b38;padding-left:8px}
    .canvas-card:focus-visible{outline:3px solid #4663b5}
    .card-overflow{position:absolute;right:8px;bottom:38px;font:650 11px system-ui;color:#526174;background:#fffdfa;border:1px solid #ccd1db;border-radius:4px;padding:2px 5px;pointer-events:none}
    .explored-strip{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:8px;background:#e9e7e1;border:1px solid #d5d1c8;border-radius:8px;color:#46546a;min-height:52px;font:600 15px system-ui;cursor:pointer}
    .canvas-card[data-seen-before="1"] .canvas-meta{color:#687487}.seen-corner{position:absolute;left:10px;bottom:8px;color:#65758a;font:600 11px system-ui;pointer-events:none}.forum-title{font-size:15px;font-weight:700;line-height:1.25;flex:none;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .canvas-meta{font-size:11px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .canvas-label{font-size:12px;color:#4663b5;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .canvas-card:not(.server-card){padding-bottom:34px}.canvas-meta,.canvas-label{flex:none}.canvas-preview{font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-y:auto;overflow-x:hidden;overflow-wrap:anywhere;display:block;flex:1;min-height:0;padding:0 3px 0 0;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#c6c7d1 transparent}.canvas-preview[data-scrollable="1"]{border-bottom:1px solid #d9dce3}.canvas-view[data-card-scroll="1"]{cursor:ns-resize}
    .canvas-detail{position:absolute;z-index:4;right:10px;bottom:10px;width:min(400px,calc(100% - 20px));max-height:65%;overflow:auto;padding:12px;background:#fffdfa;border:1px solid #cbd4ed;border-radius:9px;box-shadow:0 6px 30px #27364a28;user-select:text}
    .canvas-detail.has-media{width:min(680px,calc(100% - 20px));max-height:83%}.detail-image{display:block;max-width:100%;max-height:65vh;object-fit:contain;margin:8px auto;border-radius:5px}.media-thumb{float:right;width:88px;height:65px;margin:0 0 4px 7px;padding:0!important;min-height:0!important;border:1px solid #c5cbd7!important;border-radius:5px;overflow:hidden;background:#e9e7e1;position:relative}.media-thumb img{display:block;width:100%;height:100%;object-fit:contain}.media-thumb span{position:absolute;bottom:0;right:0;font:600 11px system-ui;background:#fffdfa;color:#344155;padding:2px 3px}.embed-preview{display:block;font-weight:650;color:#395279;margin:3px 0;white-space:normal}.embed-description{display:block;color:#425065;font-size:14px;line-height:1.4;font-weight:400;white-space:pre-wrap}
    .canvas-detail.forum-discussion{width:min(360px,calc(100% - 20px));max-height:55%;padding:9px;font-size:12px;touch-action:pan-y;overscroll-behavior:contain}
    .forum-discussion-head{position:sticky;top:-9px;z-index:1;background:#fffdfa;padding:5px 0;border-bottom:1px solid #ded9d0}.forum-discussion-head button{font-size:11px;padding:4px 6px;white-space:nowrap}.forum-discussion-head .row{align-items:flex-start;gap:4px}.forum-discussion-message{padding:5px 0;border-bottom:1px solid #e3ded5}.forum-discussion-message:last-child{border-bottom:0}.forum-discussion p{font-size:12px;line-height:1.45;margin:4px 0}.forum-discussion .detail-image{max-height:150px;margin:5px auto}
    .canvas-detail p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;margin:8px 0}
    .canvas-detail .row{margin:4px 0}
    .canvas-day{position:absolute;font-size:12px;color:#687689;font-weight:650;white-space:nowrap}
    .server-card{width:224px;height:132px;justify-content:flex-start;padding:9px 12px 7px;background:#fffdfa;gap:4px}.server-name{font-size:16px;font-weight:650;line-height:1.2;overflow-wrap:anywhere;min-height:0;flex:1;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}.server-card .canvas-markbar{position:static;flex:none;display:flex;justify-content:flex-end;align-items:center;min-height:27px;width:100%;gap:4px;margin-top:auto;background:transparent}.server-card .canvas-markbar button{flex:none}.server-card[data-saved="1"]{background:#e9eefc}
    .server-card[data-folder-role="parent"]{background:var(--dw-folder-parent);border-color:var(--dw-folder-accent);border-top:4px solid var(--dw-folder-accent)}
    .server-card[data-folder-role="child"]{background:var(--dw-folder-child);border-color:var(--dw-folder-border)}
    .server-card[data-folder-role] .canvas-meta{color:#4e5969}
    .server-card[data-saved="1"]{outline:2px solid #4663b5;outline-offset:-3px}
    .server-card[data-favorite="1"]{border-left:4px solid #c39b38}
    .folder-heading{display:flex;justify-content:space-between;align-items:center;gap:5px;flex:none;font-size:11px;font-weight:650;color:#394659}
    .folder-heading span:last-child{font-size:15px;line-height:1}
    .server-card[data-folder-role="parent"] .server-name{font-weight:750}
    @media(max-width:480px){.launcher{flex-wrap:wrap}}
    .panel details{border-top:1px solid #e1dce7;padding:9px 0}.panel summary{cursor:pointer;font-weight:500;color:#53647b}
    .panel .entry{background:#fffdfa;border-color:#e1dce7}
    .panel .scroll{max-height:none;overflow:visible}
    .panel h3{color:#27364a}
    @media(max-width:900px){.panel{width:min(340px,calc(100vw - 24px));box-shadow:0 5px 24px #27364a44}}
    @media(max-width:480px){:host{right:8px!important;top:48px!important}.panel{top:88px}}
    .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:7px 0} .grow{flex:1;min-width:0} input,textarea,select{border:1px solid #cbd5e1;background:white;color:#1e293b;padding:7px;border-radius:5px;width:100%}
    textarea{min-height:65px;resize:vertical} .muted{font-size:11px;color:#64748b} .status{margin:7px 0;overflow-wrap:anywhere} .entry{background:white;padding:8px;border:1px solid #e2e8f0;border-radius:6px;margin:6px 0;overflow-wrap:anywhere;white-space:pre-wrap}
    a{color:#384da5} h3{margin:0;font-size:14px} .scroll{max-height:34vh;overflow:auto} [hidden]{display:none!important}
  `,shadow);
  // Focus is reversible CSS only. Keep conversation text, author identity,
  // replies, attachments, navigation and search available.
  // Selector precedents: 3pm-dev/vencord-ui-compact-customization/custom.css,
  // bildpunkt/focus-discord/focus.theme.css. No remote stylesheet dependency.
  const focusStyle=el('style',`
    html.dw-focus :is([id^="chat-messages-"],[class*="searchResult_"]) [class*="reactions_"],
    html.dw-focus :is([role="menu"],[aria-label="Message Actions"]) :is([id*="message-quickreact"],[id*="message-actions-quickreact"],[aria-label^="Click to react with"]),
    html.dw-focus [class*="avatarDecoration_"],
    html.dw-focus [class*="profileEffects_"],
    html.dw-focus :is([role="button"],button):is([aria-label="Send a gift"],[aria-label="Open sticker picker"],[aria-label="Open GIF picker"],[aria-label="Select emoji"]) {display:none!important}
    html.dw-focus [data-dw-low="1"] {opacity:.48!important}
    html.dw-focus [data-dw-low="1"]:hover,html.dw-focus [data-dw-low="1"]:focus-within {opacity:1!important}
    html.dw-focus [data-dw-label]::before {content:attr(data-dw-label);display:block;color:var(--text-normal,#64748b);font-size:12px;font-weight:600;padding:5px 0 3px;border-top:1px solid var(--background-modifier-accent,#9ca3af);white-space:normal;pointer-events:none}
    html.dw-focus [id^="message-content-"] img.emoji {filter:grayscale(1);opacity:.68}
    html.dw-focus [id^="message-content-"] img.emoji:hover {filter:none;opacity:1}
    html.dw-focus [id^="message-content-"] img.emoji[class*="jumboable"] {width:1.3em!important;height:1.3em!important;object-fit:contain}
    html.dw-focus #channels :is([class*="name_"],[class*="nameContainer_"]) {filter:grayscale(1)}
    html.dw-focus [aria-label="Servers sidebar"] img {filter:grayscale(.85)}
    html.dw-focus [aria-label="Servers sidebar"] img:hover {filter:none}
    html.dw-focus [data-list-id="chat-messages"] [class*="guildTag_"],
    html.dw-focus [data-list-id="chat-messages"] [class*="nameplate_"],
    html.dw-focus [class*="channelTextArea_"] [class*="emojiButtonNormal_"] {display:none!important}
    html.dw-focus [data-list-id="chat-messages"] [class*="username_"] {color:var(--text-default,inherit)!important}
    html.dw-focus [data-list-id="chat-messages"] [class*="timestamp_"] {color:var(--text-muted,inherit)!important}
    html.dw-focus [data-list-id="chat-messages"] [id^="message-content-"] {line-height:1.45}
    html.dw-focus [data-dw-label]::before {color:var(--text-default,#94a3b8);border-color:var(--border-subtle,#64748b)}
    html.dw-focus #channels img.emoji {filter:grayscale(1)}
    html.dw-focus [id^="chat-messages-"] [class*="avatar_"] {filter:grayscale(.85);opacity:.72}
    html.dw-focus [id^="chat-messages-"] [class*="avatar_"]:hover {filter:none;opacity:1}
    html.dw-focus [id^="chat-messages-"] [class*="username_"] {color:var(--text-default,inherit)!important}
  `,document.head);
  // Notebook palette and layout, grounded in the captured native list/header/grid
  // and Discord-Wiki's own paper theme. No rearrangement of React message nodes.
  const notebookStyle=el('style',`
    html.dw-focus,html.dw-focus :is(.theme-dark,.theme-darker,.theme-light){
      color-scheme:light!important;
      --app-frame-background:#f2ede3!important;--app-frame-border:#e3ded5!important;
      --background-base-low:#fffdfa!important;--background-base-lower:#f2ede3!important;--background-base-lowest:#eae5dc!important;
      --background-surface-high:#fffdfa!important;--background-surface-higher:#fffdfa!important;--background-surface-highest:#fff!important;
      --background-primary:#fffdfa!important;--background-secondary:#f2ede3!important;--background-secondary-alt:#eee9df!important;--background-tertiary:#eae5dc!important;
      --chat-background:#fffdfa!important;--chat-background-default:#fffdfa!important;--chat-border:#e3ded5!important;
      --channel-background-default:#f2ede3!important;--channeltextarea-background:#f7f3ec!important;
      --background-mod-muted:#27364a08!important;--background-mod-subtle:#27364a0b!important;--background-mod-normal:#27364a12!important;--background-mod-strong:#27364a1a!important;
      --background-modifier-hover:#4663b50b!important;--background-modifier-active:#4663b514!important;--background-modifier-selected:#e9eefc!important;
      --interactive-background-hover:#4663b50c!important;--interactive-background-active:#e9eefc!important;--interactive-background-selected:#e9eefc!important;--interactive-background-default:#eae5dc!important;
      --text-default:#283342!important;--text-strong:#1c2734!important;--text-muted:#6a788a!important;--text-subtle:#657487!important;--text-normal:#283342!important;
      --header-primary:#283342!important;--header-secondary:#687689!important;--channels-default:#46546a!important;--channel-icon:#748195!important;
      --interactive-text-default:#46546a!important;--interactive-text-hover:#26374a!important;--interactive-text-active:#26374a!important;
      --interactive-icon-default:#687689!important;--interactive-icon-hover:#334257!important;--interactive-icon-active:#334257!important;
      --interactive-normal:#657487!important;--interactive-hover:#334257!important;--interactive-active:#334257!important;
      --icon-default:#46546a!important;--icon-strong:#26374a!important;--icon-subtle:#778497!important;--icon-muted:#8290a1!important;
      --border-subtle:#e3ded5!important;--border-muted:#eee9e2!important;--border-normal:#d6dce5!important;--border-strong:#bbc5d3!important;--border-focus:#4663b5!important;
      --input-background-default:#fffdfa!important;--input-border-default:#d6dce5!important;--input-text-default:#283342!important;--input-placeholder-text-default:#748195!important;
      --channel-text-area-placeholder:#748195!important;--text-link:#3557a6!important;--text-brand:#4663b5!important;--icon-link:#3557a6!important;
      --text-code:#283342!important;--text-code-keyword:#a03b58!important;--text-code-string:#386849!important;--text-code-comment:#6a788a!important;--text-code-number:#975a27!important;--background-code:#eef1f5!important;
      --scrollbar-auto-thumb:#c8c8c4!important;--scrollbar-auto-scrollbar-color-thumb:#c8c8c4!important;--scrollbar-auto-scrollbar-color-track:#f7f3ec!important;--scrollbar-thin-thumb:#c8c8c4!important;
      --custom-message-margin-left-content-cozy:24px!important;--custom-message-margin-horizontal:18px!important;--custom-message-spacing-vertical-container-cozy:3px!important;
    }
    html.dw-focus body{background:#f7f3ec!important;color:#283342!important}
    html.dw-focus :is([class*="base_"],[class*="page_"]):has([data-list-id="chat-messages"]){background:#f7f3ec}
    html.dw-focus [class*="sidebarList_"]{background:#f2ede3!important;border-color:#e3ded5!important}
    html.dw-focus #channels{background:#f2ede3!important;padding:3px 6px!important}
    html.dw-focus [aria-label="Servers sidebar"]{background:#eae5dc!important}
    html.dw-focus.dw-server-channel [class*="sidebar_"]:has(#channels){--custom-guild-sidebar-width:258px!important;--custom-guild-list-width:54px!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="sidebar_"]:has(#channels){--custom-guild-sidebar-width:205px!important;--custom-guild-list-width:0px!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) nav[aria-label="Servers sidebar"]{display:none!important}
    html.dw-focus #channels a[href^="/channels/"] [class*="iconContainer_"],
    html.dw-focus #channels a[href^="/channels/"] [class*="iconItem_"],
    html.dw-focus #channels a[href^="/channels/"] [class*="children_"],
    html.dw-focus #channels [class*="basicChannelRowLink_"] > svg,
    html.dw-focus [aria-label="Channel header"] [class*="channelIcon_"],
    html.dw-focus [aria-label="Channel header"] [class*="dot_"],
    html.dw-focus [class*="headerEllipseBackdrop_"],
    html.dw-focus [class*="headerEllipseForeground_"],
    html.dw-focus [class*="headerGlass_"],
    html.dw-focus [class*="inviteButton_"],
    html.dw-focus [data-list-id="chat-messages"] img[class*="avatar_"],
    html.dw-focus [data-list-id="chat-messages"] [class*="avatarDecoration_"],
    html.dw-focus [data-list-id="chat-messages"] [class*="timestampVisibleOnHover_"],
    html.dw-focus [aria-label="Channel header"] [aria-label="Notification Settings"]{display:none!important}
    html.dw-focus #channels a[href^="/channels/"]{padding:4px 7px!important;border-radius:5px!important}
    html.dw-focus #channels a[href^="/channels/"] [class*="name_"]{font-size:13px;line-height:1.5;color:#46546a!important}
    html.dw-focus #channels [class*="modeSelected_"] a{background:#e9eefc!important;box-shadow:inset 2px 0 #4663b5}
    html.dw-focus #channels [class*="modeSelected_"] [class*="name_"]{color:#26374a!important;font-weight:650}
    html.dw-focus #channels [class*="name_"][data-dw-clean-name]{font-size:0!important}
    html.dw-focus #channels [data-dw-clean-name]>*{display:none!important}
    html.dw-focus #channels [data-dw-clean-name]::after{content:attr(data-dw-clean-name);font-size:13px;line-height:1.5;color:inherit}
    html.dw-focus #channels h3{color:#718098!important;font-size:11px!important;letter-spacing:.4px}
    html.dw-focus #channels [class*="unread_"]{opacity:.45}
    html.dw-focus [aria-label="Channel header"] [class*="title_"][data-dw-clean-name]{font-size:0!important}
    html.dw-focus [aria-label="Channel header"] [data-dw-clean-name]::after{content:attr(data-dw-clean-name);font-size:16px;color:#283342;font-weight:700}
    html.dw-focus #channels h3[data-dw-clean-name]::after{font-size:11px}
    html.dw-focus [aria-label="Channel header"]{background:#f7f3ec!important;color:#283342!important;border-color:#e3ded5!important}
    html.dw-focus [aria-label="Channel header"] h1{font-size:16px!important;font-weight:700!important;color:#283342!important}
    html.dw-focus main[class*="chatContent_"],html.dw-focus [class*="messagesWrapper_"]{background:#fffdfa!important}
    html.dw-focus [data-list-id="chat-messages"]{padding-inline:12px!important}
    html.dw-focus [data-list-id="chat-messages"] > li[id^="chat-messages-"] > [role="article"]{padding-inline:12px!important;border-radius:5px;box-sizing:border-box}
    html.dw-focus [data-list-id="chat-messages"] [class*="header_"]{padding-inline-start:0!important;margin-inline-start:0!important;font-size:12px!important}
    html.dw-focus [data-list-id="chat-messages"] [class*="username_"]{font-size:12px!important;font-weight:650!important;color:#526174!important}
    html.dw-focus [data-list-id="chat-messages"] [class*="timestamp_"]{font-size:11px!important;color:#748195!important}
    html.dw-focus [data-list-id="chat-messages"] [id^="message-content-"]{font-size:15px;line-height:1.55;color:#283342}
    html.dw-focus [data-list-id="chat-messages"] [data-dw-density="1"]{background:#efede8}
    html.dw-focus [data-list-id="chat-messages"] [data-dw-density="2"]{background:#eae8f1}
    html.dw-focus [data-list-id="chat-messages"] [data-dw-density="3"]{background:#e1e0ec}
    html.dw-focus [data-dw-label]::before{color:#4663b5!important;font-size:13px!important;font-weight:700!important;border-color:#cbd4ed!important;padding:7px 0 5px!important}
    html.dw-focus .dw-native-marks{display:inline-flex;gap:2px;vertical-align:middle;margin-left:8px}html.dw-focus .dw-native-marks button{font:15px system-ui;color:#758195;background:transparent;border:0;padding:2px 6px;cursor:pointer}html.dw-focus .dw-native-marks button[aria-pressed="true"]{color:#9a7018;background:#fff1c7;border-radius:4px}html:not(.dw-focus) .dw-native-marks{display:none!important}
    html.dw-focus #channels [data-dw-channel-row]{display:flex!important;align-items:center!important;min-width:0!important;gap:2px!important}html.dw-focus #channels [data-dw-channel-row]>a{flex:1 1 0!important;min-width:0!important;width:0!important;padding-right:3px!important;overflow:hidden!important}html.dw-focus #channels [data-dw-channel-row]>a [class*="name_"]{min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}html.dw-focus #channels .dw-channel-marks{position:static!important;transform:none!important;display:flex!important;flex:0 0 44px!important;align-items:center;gap:0;background:inherit}html.dw-focus #channels .dw-channel-marks button{box-sizing:border-box;font:14px system-ui;width:22px;min-width:22px;height:28px;padding:0;border:0;background:transparent;color:#8792a1;cursor:pointer}html.dw-focus #channels .dw-channel-marks button[aria-pressed="true"]{color:#946d14;background:#fff1c7;border-radius:3px}html.dw-focus [data-dw-favorite-channel="1"]>a{box-shadow:inset 2px 0 #c39b38}html:not(.dw-focus) .dw-channel-marks{display:none!important}
    html.dw-focus [data-dw-low="1"]{opacity:.52!important}
    html.dw-focus [data-dw-low="1"]:hover,html.dw-focus [data-dw-low="1"]:focus-within{opacity:1!important}
    html.dw-focus [class*="panels_"] [class*="container_"]:has(> [class*="avatarWrapper_"]){display:flex!important;align-items:center!important;gap:6px!important;min-width:0!important}
    html.dw-focus [class*="panels_"] [class*="avatarWrapper_"]{flex:1 1 0!important;min-width:0!important;max-width:none!important;overflow:hidden!important;margin-right:3px!important}
    html.dw-focus [class*="panels_"] [class*="avatarWrapper_"] [class*="avatar_"]{flex:none!important}
    html.dw-focus [class*="panels_"] [class*="container_"]:has(> [class*="avatarWrapper_"]) > [class*="buttons_"]{display:flex!important;flex:0 0 auto!important;gap:3px!important;position:relative!important}
    html.dw-focus [data-dw-account-row]{display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;gap:6px!important;padding-inline:7px!important;box-sizing:border-box!important;min-width:0!important}
    html.dw-focus [data-dw-account-profile]{flex:1 1 40px!important;min-width:36px!important;max-width:100%!important;position:relative!important;margin:0!important;overflow:hidden!important}
    html.dw-focus [data-dw-account-controls]{display:flex!important;flex:0 0 auto!important;min-width:max-content!important;position:relative!important;margin:0!important;gap:2px!important}
    html.dw-focus [data-dw-account-controls] button{margin-inline:0!important}
    /* Observed Safari account row: 188px, 14px profile wrapper, 146px controls.
       Compact the two audio groups while preserving their independent menus. */
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="container_"]:has(> [class*="accountPopoutButtonWrapper_"]){display:flex!important;align-items:center!important;flex-wrap:wrap!important;justify-content:flex-start!important;gap:4px!important;padding:6px!important;box-sizing:border-box!important;height:auto!important;min-height:48px!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="accountPopoutButtonWrapper_"]{flex:0 0 42px!important;width:42px!important;min-width:42px!important;max-width:42px!important;margin:0!important;padding:3px!important;box-sizing:border-box!important;overflow:visible!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="accountPopoutButtonWrapper_"] > [class*="nameTag_"]{display:none!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="container_"]:has(> [class*="accountPopoutButtonWrapper_"]) > [class*="buttons_"]{display:flex!important;flex:0 0 auto!important;gap:2px!important;margin:0!important;min-width:0!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="buttons_"] [class*="audioButtonParent_"]{flex:0 0 auto!important;gap:0!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="buttons_"] button{width:28px!important;min-width:28px!important;max-width:28px!important;margin:0!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="buttons_"] button[class*="buttonChevron_"]{width:14px!important;min-width:14px!important;max-width:14px!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [class*="panels_"] [class*="avatarWrapper_"]{flex:0 0 44px!important;min-width:44px!important;width:44px!important;max-width:44px!important;box-sizing:border-box!important;padding-inline:2px!important;margin-inline:0!important;position:relative!important;transform:none!important}
    html.dw-focus.dw-server-channel:not(.dw-communities) [data-dw-account-profile]{flex:0 0 44px!important;min-width:44px!important;width:44px!important;max-width:44px!important}
    html.dw-focus [data-dw-account-row]{column-gap:8px!important;row-gap:3px!important}
    html.dw-focus [data-dw-account-controls],html.dw-focus [data-dw-account-controls] [class*="micButtonParent_"]{inset:auto!important;transform:none!important;margin-left:0!important}
    html.dw-focus [class*="channelTextArea_"] [class*="scrollableContainer_"]{background:#f7f3ec!important;border:1px solid #e3ded5!important;border-radius:8px}
    html.dw-focus [data-dw-clean-name]{overflow:hidden;text-overflow:ellipsis}
    @media(min-width:901px){html.dw-focus.dw-contents-open [class*="page_"]:has([data-list-id="chat-messages"]){padding-inline-end:324px!important;box-sizing:border-box!important}}
    @media(max-width:900px){html.dw-focus.dw-server-channel [class*="sidebar_"]:has(#channels){--custom-guild-sidebar-width:225px!important}html.dw-focus.dw-server-channel:not(.dw-communities) [class*="sidebar_"]:has(#channels){--custom-guild-sidebar-width:171px!important}}
  `,document.head);
  let focus=true;try{focus=(await read('dw-focus',true))!==false}catch(e){record('focus-load-failed');fail('load-focus',e)}
  let readingView='canvas';try{readingView=(await read('dw-reading-view','canvas'))==='timeline'?'timeline':'canvas'}catch(e){fail('load-reading-view',e)}
  const launcher=el('div',undefined,shadow);launcher.className='row launcher';launcher.style.margin='0';
  const communities=el('button','Servers',launcher);communities.title='Browse communities spatially';
  let communitiesOpen=false;
  function updateRouteStyle(){const root=document.documentElement;const onServer=!!channelRoute();root.classList.toggle('dw-server-channel',onServer);root.classList.toggle('dw-communities',communitiesOpen);communities.hidden=!focus;communities.setAttribute('aria-expanded',String(communitiesOpen));}
  communities.addEventListener('click',()=>{try{openCanvas('servers')}catch(e){fail('server-map',e);showReport()}});
  const focusToggle=el('button','');
  focusToggle.title='Switch between notebook and original Discord';
  function applyFocus(){
    document.documentElement.classList.toggle('dw-focus',focus);
    focusToggle.textContent=focus?'Reading: on':'Reading: off';
    focusToggle.setAttribute('aria-pressed',String(focus));updateRouteStyle();
  }
  focusToggle.addEventListener('click',async(e)=>{
    if(!e.isTrusted)return;
    focus=!focus;metrics.appearance.explicitToggles++;record('appearance-toggle',String(focus));applyFocus();if(focus)restoreReading();else closeCanvas();syncComposerGuard();
    try{await write('dw-focus',focus);record('focus',String(focus))}catch(e){record('focus-save-failed');fail('save-focus',e)}
  });
  applyFocus();
  const toggle=el('button','Contents',launcher); toggle.className='primary';
  const panel=el('section',undefined,shadow); panel.className='panel'; panel.hidden=true;
  const titleRow=el('div',undefined,panel); titleRow.className='row';
  const title=el('h3','Saved',titleRow); title.className='grow';
  function btn(parent,label,fn,primary=false) {
    const b=el('button',label,parent); if(primary)b.className='primary';
    b.addEventListener('click',async()=>{const m=metrics.actions[label]||=( {attempts:0,completed:0,failed:0} );m.attempts++;if(b.disabled)return;b.disabled=true;try{await fn();m.completed++}catch(e){m.failed++;status('Error: '+e.message);record('action-failed',label);fail('action:'+label,e);showReport()}finally{b.disabled=false}}); return b;
  }
  // The Contents launcher itself toggles the saved pane.
  const canvasToggle=btn(launcher,readingView==='canvas'?'Timeline':'Canvas',async()=>{await chooseReadingView(canvasToggle.textContent==='Timeline'?'timeline':'canvas')});launcher.insertBefore(canvasToggle,toggle);
  const stats=el('div','',panel); stats.className='muted';
  const captureBox=el('details',undefined,panel);el('summary','Label a conversation',captureBox);
  const row=el('div',undefined,captureBox); row.className='row';
  const topics=el('select',undefined,row); topics.className='grow'; topics.setAttribute('aria-label','Current topic');
  topics.addEventListener('change',()=>{topic=topics.value;render()});
  btn(row,'New topic',async()=>{const n=prompt('Topic name (e.g. MEMS / Fabrication)');if(n===null)return;const t=topicName(n);const next=await latest();next.topics[t] ||= [];topic=t;await save(next,'topic-created')});
  const sourceInput=el('input',undefined,captureBox);sourceInput.placeholder='Paste Discord message link';sourceInput.setAttribute('aria-label','Source message link');
  sourceInput.addEventListener('input',()=>{picked=null;packet=[];packetOrigin=''});
  const labelInput=el('input',undefined,captureBox);labelInput.placeholder='Conversation title (optional)';labelInput.setAttribute('aria-label','Conversation title');
  const note=el('textarea',undefined,captureBox);note.placeholder='Why is this worth returning to? Optional personal annotation.';note.setAttribute('aria-label','Personal annotation');
  const actions=el('div',undefined,captureBox);actions.className='row';
  btn(actions,'Save',async()=>{
    const source=parseLink(sourceInput.value.trim()) || (!sourceInput.value.trim() ? picked : null);
    if(!source)throw Error('Select a message in its original channel or paste its Copy Message Link URL.');
    const selected = picked && source.url === picked.url && packet.length ? packet.map(p=>p.source) : [source];
    const next=await latest(), entries=next.topics[topic] ||= [], text=note.value.trim().slice(0,4000);
    for(const src of selected){
      const id=keyOf(src);next.sources[id]=src;
      if(!entries.some(e=>e.source===id && e.note===text))entries.push({source:id,note:text});
    }
    if(labelInput.value.trim()){const r=region({title:labelInput.value,messages:selected.map(p=>p.url),topics:[topic],note:text,verified:true});if(next.conversations.some(x=>x.id===r.id)&&!confirm('Replace existing conversation label?'))return;upsert(next,r);}
    await save(next,'capture');sourceInput.value='';note.value='';labelInput.value='';picked=null;packet=[];packetOrigin='';status('Saved '+selected.length+' source(s) in '+topic);
  },true);
  btn(actions,'Use visible messages',async()=>{
    const rows=visibleRows();if(!rows.length)throw Error('No visible messages recognized. Copy report to diagnose.');
    stage(rows.slice(0,30),'visible');
  });
  btn(actions,'Copy conversation',async()=>{
    if(!packet.length)throw Error('Select text spanning the messages you want to explore first.');
    await write('dw-last-packet',packet.map(p=>p.source.url));
    await copy(JSON.stringify({topic,messages:packet.map(packetJSON)},null,2),'text');
    status('Copied '+packet.length+' selected message(s) for LLM exploration. Review before sharing.');
    record('conversation-copied',String(packet.length));
  });
  async function copyForLabels(){
    if(!packet.length||packetOrigin==='loaded'||packetOrigin==='visible'){const rows=visibleRows(true);if(!rows.length)throw Error('No loaded channel messages recognized');const bounded=[];let chars=0;for(const p of rows){if(bounded.length>=100||chars+p.text.length>60000)break;bounded.push(p);chars+=p.text.length;}stage(bounded,'loaded');record('loaded-window',String(rows.length));}
    await write('dw-last-packet',packet.map(p=>p.source.url));
    await copy(JSON.stringify({instruction:'Propose concise specific conversation titles. Group related messages; ignore trivial chatter. Windows may contain chronological gaps, so do not assume every adjacent record belongs to the same conversation. Use only the supplied exact URLs. Return JSON: {"conversations":[{"title":"...","messages":["exact URL"],"topics":["..."],"note":"optional"}]}',messages:packet.map(packetJSON)},null,2),'text');
    status('Copied '+packet.length+' messages. Paste into ChatGPT, then Import LLM labels.');record('label-packet',String(packet.length));packetOrigin='loaded';
  }
  const quick=el('div',undefined,panel);quick.className='row';panel.insertBefore(quick,captureBox);
  btn(quick,'Copy for AI',()=>copyResearch(),true);
  const hint=el('div','Select messages, or use visible messages. Save a title to return later. AI copy uses selected messages or the loaded channel window, not the entire channel.',captureBox);hint.className='muted';
  const msg=el('div','',panel);msg.className='status';msg.setAttribute('role','status');
  function status(s){msg.textContent=s}
  const indexHeader=el('div',undefined,panel);indexHeader.className='row';
  const indexLabel=el('h3','Favorites & notes',indexHeader);indexLabel.className='grow';
  const scope=el('select',undefined,indexHeader);scope.style.width='auto';
  for(const [value,label] of [['channel','This channel'],['all','All channels']]){const o=el('option',label,scope);o.value=value;}
  scope.addEventListener('change',()=>renderIndex());
  const filter=el('input',undefined,panel);filter.placeholder='Find conversation or topic';filter.addEventListener('input',()=>renderIndex());
  const index=el('div',undefined,panel);index.className='scroll';
  const proposalBox=el('details',undefined,panel);el('summary','Import AI organization',proposalBox);
  const proposalInput=el('textarea',undefined,proposalBox);proposalInput.placeholder='Paste JSON returned by ChatGPT';
  const preview=el('div',undefined,proposalBox);
  btn(proposalBox,'Review',async()=>{
    const raw=JSON.parse(proposalInput.value.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));
    if(!Array.isArray(raw.conversations)||raw.conversations.length>50)throw Error('Expected up to 50 conversations');
    const allow=new Set(await read('dw-last-packet',[]));
    if(!allow.size)throw Error('Copy a labeling packet first.');
    const candidates=raw.conversations.map(x=>region({...x,verified:false}));
    if(candidates.some(r=>r.messages.some(u=>!allow.has(u))))throw Error('Proposal contains URLs not in last copied packet');
    preview.replaceChildren();
    if(candidates.length)btn(preview,'Apply new labels',async()=>{const next=await latest();let added=0;for(const r of candidates){if(next.conversations.some(x=>x.id===r.id))continue;upsert(next,{...r,verified:false});added++}if(added)await save(next,'ai-labels-imported');preview.replaceChildren();status('Added '+added+' AI labels; existing labels preserved.');});
    for(const r of candidates){
      const item=el('div',undefined,preview);item.className='entry';
      const label=el('input',undefined,item);label.value=r.title;
      el('div',r.messages.length+' messages · '+r.topics.join(' / '),item).className='muted';
      if(r.note)el('div',r.note,item);
      const a=el('a','Open source',item);a.href=r.messages[0];a.target='_blank';a.rel='noopener';
      btn(item,'Accept',async()=>{const next=await latest();const existing=next.conversations.find(x=>x.id===r.id);if(existing&&!confirm('Replace existing label: '+existing.title+'?'))return;upsert(next,{...r,title:label.value,verified:true});await save(next,'label-accepted');item.remove();status('Label accepted');});
      btn(item,'Ignore',()=>item.remove());
    }
    status(candidates.length+' proposals ready.');
  });
  const legacy=el('details',undefined,panel);el('summary','Individual bookmarks',legacy);
  const list=el('div',undefined,legacy);list.className='scroll';
  const tools=el('details',undefined,panel);el('summary','Settings / backup',tools);tools.append(focusToggle,captureBox,legacy);captureBox.querySelector('summary').textContent='Advanced manual capture';
  btn(tools,'Native server rail',()=>{communitiesOpen=!communitiesOpen;updateRouteStyle();record('communities',String(communitiesOpen));setOpen(false)});
  const footer=el('div',undefined,tools);footer.className='row';
  btn(footer,'Copy JSON',async()=>{await copy(JSON.stringify(await latest(),null,2),'text');status('Workspace copied (links + your notes).')});
  btn(footer,'Import JSON',async()=>{const raw=prompt('Paste exported workspace JSON to merge');if(raw===null)return;await merge(normalize(JSON.parse(raw)));status('Merged workspace.')});
  // Diagnostics already has an independent persistent launcher.
  extraReport=()=>({interaction:{current:interactionState,recent:interactionEvents},retainedChannels:retainedCanvases.size,acquisition:'DOM',storageMode:storage,topics:Object.keys(data.topics).length,sources:Object.keys(data.sources).length,conversations:data.conversations.length,staged:packet.length,packetOrigin,stagedCharacters:packet.reduce((n,p)=>n+p.text.length,0),nativeListCount:count('[data-list-id="chat-messages"]'),nativeRowCount:count('[data-list-id="chat-messages"] > li[id^="chat-messages-"]'),storageWarning:!!warning,marks:Object.keys(data.marks).length,noteEditor:{open:!noteEditor.hidden,focused:document.activeElement===noteField},markKinds:Object.values(data.marks).reduce((a,m)=>(a[m.kind]=(a[m.kind]||0)+1,a),{}),focus,recognition:recognitionReport(),geometry:geometryReport(),canvas:{open:canvasOpen,readingView,columns:messageCols,mode:canvasMode,geometry:lastCanvasGeometry,serverCards:{folders:serverRows.filter(x=>x.folder).length,groupedMembers:serverRows.filter(x=>!x.folder&&x.folderId).length,coloredParents:canvasMode==='servers'?world.querySelectorAll('[data-folder-role="parent"]').length:null,coloredChildren:canvasMode==='servers'?world.querySelectorAll('[data-folder-role="child"]').length:null,markable:serverRows.filter(x=>x.folder?!!markSource('dw-folder:'+x.id):isId(x.id)).length,renderedControls:canvasMode==='servers'?world.querySelectorAll('.server-card .canvas-markbar').length:null},serverEntries:serverRows.length,forum:{nativeIndex:nativeForumIndex(),recognized:readForumPosts().length,displayed:canvasMode==='posts'?forumRows.length:0,trace:forumTrace},navigationDocument:{type:navigationBoot,previousExit:previousNavigation,lastIntent:lastNavigationIntent},diagnosticCopy,world:[canvasSize.w,canvasSize.h],messages:canvasRows.length,logicalBatchTarget:HISTORY_BATCH,sessionLimit:HISTORY_LIMIT,media:{cards:canvasRows.filter(p=>p.media?.images.length||p.media?.embeds.length).length},exploration:{entryDecision,known:exploration?.entry.known.size||0,overviewRegions:overviewBins.length,seen:exploration?.seen.size||0,previouslySeen:exploration?.prior.size||0,loadedPreviouslySeen:canvasRows.filter(p=>exploration?.prior.has(p.source.message)).length,collapsed:collapsedSeen,loading:!!explorationLoading},historyBusy,historyStatus,historyEnds,historyStalls,historyTrace:summarizeHistoryTrace(historyTrace),recentHistory:historyEvidence,nativeWindowEvidence,nativeScrollEvidence,lateWatch:!!lateHistory,canvasRange:dateRange(canvasRows),nativeRange:historyRange(visibleRows(true)),retainedMessages:[...retainedCanvases.values()].reduce((n,v)=>n+v.rows.length,0),nativeScroller:(()=>{const n=nativeScroller();return n?{top:Math.round(n.scrollTop),height:n.clientHeight,scrollHeight:n.scrollHeight}:null})(),encountered:encountered.size,zoom:Math.round(camera.z*100)/100,x:Math.round(camera.x),y:Math.round(camera.y),width:canvasView.clientWidth,height:canvasView.clientHeight},notebook:{communitiesOpen,accountGeometry,cleanNames:count('[data-dw-clean-name]'),densityCards:count('[data-dw-density]'),channelIcons:effectReport('#channels a[href^="/channels/"] [class*="iconContainer_"]'),themeBackground:getComputedStyle(document.querySelector('main[class*="chatContent_"]')||document.body).backgroundColor},effects:{reactions:effectReport('[class*="reactions_"]'),emoji:effectReport('[id^="message-content-"] img.emoji'),lowSignal:effectReport('[data-dw-low]'),avatarDecorations:effectReport('[class*="avatarDecoration_"]'),inlineLabels:count('[data-dw-label]')},indexEntries:index.children.length});

  function forumThreadRoute(path=location.pathname){return path.match(/^\/channels\/(\d{15,22})\/(\d{15,22})\/threads\/(\d{15,22})(?:\/|$)/)}
  function channelRoute(path=location.pathname){
    const t=forumThreadRoute(path);
    if(t)return [t[0],t[1],t[3]];
    return path.match(/^\/channels\/(\d{15,22})\/(\d{15,22})(?:\/|$)/);
  }
  function effectiveRoute(path=location.pathname){return channelRoute(path)?.slice(1,3).join('/')||path.split('/').slice(0,4).join('/')}
  function forumList(){const r=channelRoute();if(!r)return null;const t=forumThreadRoute();return document.querySelector('[data-list-id="forum-channel-list-'+(t?t[2]:r[2])+'"]')}
  function classifySource(node){
    const route=channelRoute();
    if(!route)return {reason:'no-server-channel'};
    if(node.closest('[class*="searchResult"],[class*="searchResults"],[class*="searchResultGroup"]'))return {reason:'search-result'};
    const row=node.closest('li[id^="chat-messages-"]');
    if(!row)return {reason:'no-message-row'};
    if(!row.parentElement?.matches('[data-list-id="chat-messages"]'))return {reason:'outside-native-message-list'};
    const match=row.id.match(/^chat-messages-(\d{15,22})-(\d{15,22})$/);
    if(!match)return {reason:'row-id-shape'};
    const mid=node.id.slice('message-content-'.length);
    if(match[1]!==route[2])return {reason:'channel-mismatch'};
    if(match[2]!==mid)return {reason:'message-mismatch'};
    const source=parseLink('https://discord.com/channels/'+route[1]+'/'+route[2]+'/'+mid);
    return source?{reason:'recognized',source}:{reason:'link-invalid'};
  }
  function sourceFor(node){return classifySource(node).source||null;}
  function recognitionReport(){
    const reasons={},visibleReasons={},unique=new Set();let duplicate=0;
    for(const node of document.querySelectorAll('[id^="message-content-"]')){
      const r=classifySource(node),box=node.getBoundingClientRect();
      reasons[r.reason]=(reasons[r.reason]||0)+1;
      if(box.bottom>0&&box.top<innerHeight&&box.width>0&&box.height>0)visibleReasons[r.reason]=(visibleReasons[r.reason]||0)+1;
      if(r.source){const id=keyOf(r.source);if(unique.has(id))duplicate++;unique.add(id);}
    }
    return {reasons,visibleReasons,uniqueRecognized:unique.size,duplicates:duplicate};
  }
  function effectReport(selector){
    const nodes=[...document.querySelectorAll(selector)],out={matched:nodes.length,hidden:0,faded:0,grayscale:0};
    for(const n of nodes){const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden')out.hidden++;if(Number(c.opacity)<.95)out.faded++;if(c.filter.includes('grayscale'))out.grayscale++;}
    return out;
  }
  function geometryReport(){
    const box=node=>{const r=node.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),overflowBottom:Math.max(0,Math.round(r.bottom-innerHeight)),scrollHeight:node.scrollHeight,clientHeight:node.clientHeight}};
    return {opened,panel:box(panel),launcher:box(launcher),visualViewport:window.visualViewport?[Math.round(visualViewport.width),Math.round(visualViewport.height)]:null};
  }
  // Native list is the identity contract, not arbitrary chat-messages containers.
  function safeMediaURL(raw){
    if(!raw)return null;
    try{const u=new URL(raw);return u.protocol==='https:'&&/^(?:cdn\.discordapp\.(?:com|net)|media\.discordapp\.net|images-ext-\d+\.discordapp\.net)$/.test(u.hostname)?u.href:null}catch{return null}
  }
  function messageMedia(row){
    const images=[],embeds=[],seen=new Set(),imageCaptions=[];let pendingImages=0,unavailableImages=0;if(!row)return {images,embeds,pendingImages,unavailableImages,imageCaptions};
    const accessories=row.querySelector('[id^="message-accessories-"]')||row;
    const excluded=n=>n.closest('[class*="repliedMessage_"],[class*="spoiler"],[class*="Spoiler"]');
    const addImage=(url,alt)=>{if(!url||seen.has(url)||images.length>=6)return;seen.add(url);images.push({url,alt:(alt||'Message image').slice(0,150)})};
    const selector='[class*="attachment_"],[class*="messageAttachment_"],[class*="imageWrapper_"],[class*="embedFull_"],[class*="embedImage_"],[class*="embedThumbnail_"],[class*="mediaAttachmentsContainer_"],[class*="imageContent_"],[class*="imageContainer_"],[class*="mosaic"],[class*="visualMedia"],[class*="embedMedia"],[class*="embedVideo"],[class*="clickableWrapper"],[class*="bodyMedia_"],[class*="thumbnailOverride_"]';
    // Each wrapper owns a sibling originalLink even when its lazy img is absent.
    for(const wrapper of accessories.querySelectorAll('[class*="imageWrapper_"]')){
      if(excluded(wrapper)||wrapper.closest('[class*="embedVideo_"],[class*="videoWrapper_"]'))continue;
      const img=wrapper.querySelector('img:not(.emoji):not([class*="imagePlaceholder_"])'),link=wrapper.querySelector('a[class*="originalLink_"][href]');
      const caption=(wrapper.querySelector('[class*="clickableWrapper_"][aria-label]')?.getAttribute('aria-label')||'').trim();
      const url=safeMediaURL(img?.currentSrc)||safeMediaURL(img?.getAttribute('src'))||safeMediaURL(link?.getAttribute('href'));
      if(url)addImage(url,img?.getAttribute('alt')||caption);
      else if(wrapper.querySelector('[class*="loadingOverlay_"]')){pendingImages++;if(caption&&caption!=='Image'&&!imageCaptions.includes(caption))imageCaptions.push(caption.slice(0,300))}
      else if(link||img)unavailableImages++;
    }
    for(const img of accessories.querySelectorAll('img')){
      if(!img.closest(selector)||excluded(img)||img.closest('[class*="imageWrapper_"]')||img.matches('.emoji,[class*="emoji_"],[class*="avatar_"]'))continue;
      const url=safeMediaURL(img.currentSrc)||safeMediaURL(img.getAttribute('src'))||safeMediaURL(img.closest('a[href]')?.getAttribute('href'));if(!url||seen.has(url))continue;
      addImage(url,img.getAttribute('alt'));if(images.length>=6)break;
    }
    for(const e of row.querySelectorAll('[class*="embedFull_"],[class*="embedWrapper_"]:not(:has([class*="embedFull_"]))')){
      const title=(e.querySelector('[class*="embedTitle_"]')?.textContent||'').trim().slice(0,300),description=(e.querySelector('[class*="embedDescription_"]')?.textContent||'').trim().slice(0,3000);
      if(title||description)embeds.push({title,description});if(embeds.length>=3)break;
    }return {images,embeds,pendingImages,unavailableImages,imageCaptions};
  }
  // A mounted message row is the extraction unit. Discard its cached packet
  // only when its own DOM changes, the native list changes, or identity changes.
  let packetList=null,packetCache=new WeakMap();
  const packetStats=metrics.domPackets={extracted:0,reused:0,invalidated:0,listChanges:0};
  const PACKET_ROW='li[id^="chat-messages-"]';
  function invalidatePackets(records){
    for(const m of records){
      const target=m.target.nodeType===1?m.target:m.target.parentElement;
      if(!target||target.closest('.dw-native-marks'))continue;
      const changed=[...m.addedNodes,...m.removedNodes];
      if(changed.length&&changed.every(n=>n.nodeType===1&&n.matches('.dw-native-marks')))continue;
      const row=target.closest(PACKET_ROW);
      if(row&&packetCache.delete(row))packetStats.invalidated++;
    }
  }
  const packetObserver=new MutationObserver(invalidatePackets);
  function packetMediaLoad(e){
    if(e.target?.tagName!=='IMG')return;
    const row=e.target.closest(PACKET_ROW);
    if(row&&packetCache.delete(row)){packetStats.invalidated++;scheduleScan()}
  }
  function preparePacketCache(list){
    if(list!==packetList){
      packetObserver.disconnect();packetList?.removeEventListener('load',packetMediaLoad,true);
      packetCache=new WeakMap();packetList=list;packetStats.listChanges++;
      if(list){
        packetObserver.observe(list,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['id','src','srcset','href','alt','class','style','hidden','aria-label','datetime']});
        list.addEventListener('load',packetMediaLoad,true);
      }
    }else invalidatePackets(packetObserver.takeRecords());
  }
  function messagePacket(node,source){
    const row=node.closest(PACKET_ROW),list=row?.parentElement;
    preparePacketCache(list||null);
    const cached=row&&packetCache.get(row);
    if(cached&&cached.node===node&&cached.packet.source.url===source.url&&cached.focus===focus){packetStats.reused++;return cached.packet}
    packetStats.extracted++;
    const author=row?.querySelector('h3 [class*="username_"]');
    const time=row?.querySelector('time[datetime]');
    const reply=row?.querySelector('[class*="repliedMessage_"]');
    const date=new Date(Number(BigInt(source.message)>>22n)+1420070400000);
    const result={source,text:node.innerText||node.textContent||'',author:author?.textContent?.trim()||null,
      timestamp:Number.isFinite(date.getTime())?date.toISOString():time?.getAttribute('datetime')||null,
      reply:reply?.innerText?.trim().slice(0,1000)||null,
      attachments:row?.querySelectorAll('[class*="attachment_"],[class*="embedFull_"],[class*="mosaicItem_"],[class*="fileWrapper_"]').length||0,media:messageMedia(row)};
    if(row)packetCache.set(row,{node,focus,packet:result});return result;
  }
  function packetJSON(p){return {url:p.source.url,text:p.text,author:p.author,timestamp:p.timestamp,reply:p.reply,attachments:p.attachments}}
  function visibleRows(loaded=false){
    const result=[],seen=new Set();
    const list=document.querySelector('[data-list-id="chat-messages"]');if(!list)return result;
    preparePacketCache(list);
    for(const node of list.querySelectorAll('[id^="message-content-"]')){
      if(!loaded){const r=node.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight||r.width===0||r.height===0)continue;}
      const source=sourceFor(node);if(source&&!seen.has(keyOf(source))){seen.add(keyOf(source));result.push(messagePacket(node,source));}
    }
    return result;
  }
  // Stable chronological grid, adapted from RSM_Tree_Viewer's atlas camera.
  // Snapshot the currently rendered window; no automatic history requests.
  let canvasOpen=false,canvasMode='messages',canvasRows=[],serverRows=[],canvasSize={w:0,h:0},canvasFrame=0;
  let canvasSlots=[],messageCols=0,historyBusy=false,historyStatus='',historyGeneration=0,edgeDirection='',edgeTravel=0,lastHistoryAt=0,lastHistoryDirection='',historyTrace=null;let historyEnds={older:false,newer:false},historyStalls={older:0,newer:0};
  let prefetchIntent='',prefetchFrontiers={older:'',newer:''},queuedHistoryDirection='',historyHandoff=false;const HISTORY_LIMIT=1200,HISTORY_BATCH=100,HISTORY_BATCH_CYCLES=30,HISTORY_BATCH_MS=30000;
  let canvasChannel='',historyObserved=null,lateHistory=null,lastTrustedActivity=null;
  const retainedCanvases=new Map(),RETAINED_CHANNELS=3;
  const historyEvidence=[],nativeWindowEvidence=[],nativeScrollEvidence=[];
  const scrollIdentities=new WeakMap();let scrollIdentityCounter=0,lastNativeWindow='',lastNativeScrollAt=-Infinity;
  const routeKey=()=>channelRoute()?.slice(1,3).join('/')||'';
  let exploration=null,explorationLoading='',explorationTimer=0,explorationWriteTimer=0,explorationWriteQueue=Promise.resolve(),collapsedSeen=0,showPreviouslySeen=false;
  let forumRows=[],forumSignature='',entryDecision='none',entryRoute='',entryContextRun=0,entryInteracted=false;
  const forumCache=new Map(),forumCards=new Map();let forumBusy=false,forumStatus='',forumNavRun=0,forumTrace=null,forumLastLoad=0,inlinePost=null,forumRenderTimer=0,forumTapUntil=0;
  const explorationCache=new Map();
  let inertiaFrame=0,velocity={x:0,y:0},lastMotion=0;const PAN_GAIN=1.85,PINCH_GAIN=1.65,FRICTION_MS=95,FLING_MAX_MS=300;
  const encountered=new Map();let encounteredChannel='';
  const camera={x:0,y:0,z:1},pointers=new Map();let pinch=null,dragged=false,suppressUntil=0;
  const canvas=el('section',undefined,shadow);canvas.className='canvas';canvas.hidden=true;canvas.setAttribute('aria-label','Conversation canvas');
  const canvasHead=el('div',undefined,canvas);canvasHead.className='canvas-head';
  const canvasCount=el('span','',canvasHead);canvasCount.className='canvas-count';
  btn(canvasHead,'−',()=>zoomCanvas(camera.z/1.6));
  btn(canvasHead,'+',()=>zoomCanvas(camera.z*1.6));
  btn(canvasHead,'Fit',()=>canvasMode==='servers'?fitCanvas():fitReadingWidth());
  const canvasCopy=btn(canvasHead,'Copy for AI',()=>copyResearch(canvasFocusRows()));
  const forumBack=el('a','← Forum',canvasHead);forumBack.hidden=true;forumBack.style.cssText='font-size:12px;color:#4663b5;white-space:nowrap';
  const resumeLink=el('a','Resume exploration',canvasHead);resumeLink.hidden=true;resumeLink.style.cssText='font-size:12px;color:#4663b5;white-space:nowrap';
  const overview=el('div',undefined,canvas);overview.className='history-overview';overview.hidden=true;let overviewBins=[],overviewSignature='',overviewDate=null,overviewCursorId=null;
  const canvasView=el('div',undefined,canvas);canvasView.className='canvas-view';canvasView.setAttribute('aria-label','Drag to pan, pinch to zoom');
  const world=el('div',undefined,canvasView);world.className='canvas-world';
  // Transient feed, independent of the reading layout. Keep only four
  // recent rows, let each older row expire individually, retain the latest.
  const interactionBoard=el('div',undefined,canvasView);interactionBoard.className='interaction-board';interactionBoard.setAttribute('role','log');interactionBoard.setAttribute('aria-label','Recent Wiki interactions');
  const interactionState={input:'None',action:'Ready'},interactionEvents=[],interactionVisible=[];
  const INTERACTION_KEEP=4,INTERACTION_MS=4000;let interactionTimer=0;
  function pruneInteractionBoard(now=performance.now()){
    clearTimeout(interactionTimer);interactionTimer=0;
    while(interactionVisible.length>1&&(interactionVisible.length>INTERACTION_KEEP||interactionVisible[0].until<=now))interactionVisible.shift().node.remove();
    if(interactionVisible.length>1)interactionTimer=setTimeout(()=>pruneInteractionBoard(),Math.max(1,interactionVisible[0].until-now));
  }
  function clearInteractionBoard(){
    clearTimeout(interactionTimer);interactionTimer=0;interactionVisible.length=0;interactionBoard.replaceChildren();
  }
  function interaction(kind,value){
    if(kind==='input'||kind==='action'){
      if(interactionState[kind]===value)return;
      interactionState[kind]=value;
    }
    interactionEvents.push({at:new Date().toISOString(),kind,value,mode:canvasMode});if(interactionEvents.length>80)interactionEvents.shift();
    const node=el('div',undefined,interactionBoard);node.className='interaction-event';node.dataset.kind=kind;
    const label=kind==='input'?'Input':kind==='action'?'Action':kind==='fallback'?'Fallback':'Error';
    el('b',label,node);node.append(document.createTextNode(value));node.title=label+' · '+value;
    interactionVisible.push({node,until:performance.now()+INTERACTION_MS});pruneInteractionBoard();
  }
  publishInteraction=(kind,value)=>{if(canvasOpen)interaction(kind,value)};
  const historyBoundary=el('div',undefined,canvasView);historyBoundary.setAttribute('role','status');historyBoundary.hidden=true;historyBoundary.style.cssText='position:absolute;z-index:2;left:50%;transform:translateX(-50%);top:8px;max-width:90%;padding:5px 10px;border:1px solid #d9dce3;border-radius:6px;background:#fffdfa;color:#657487;font:12px system-ui;white-space:normal;text-align:center;pointer-events:none';
  const detail=el('section',undefined,canvas);detail.className='canvas-detail';detail.hidden=true;
  const forumMore=btn(canvasHead,'More posts',()=>{interaction('input','More posts button');return loadForumMore(30)});forumMore.hidden=true;
  const navigationFallback=el('a','Open in new tab',canvasHead);navigationFallback.target='_blank';navigationFallback.rel='noopener noreferrer';navigationFallback.hidden=true;navigationFallback.style.cssText='font-size:12px;color:#4663b5';navigationFallback.title='Native navigation unavailable; preserve this tab and open the destination separately';
  window.addEventListener('click',e=>{if(!canvasOpen||detail.hidden||inlinePost||e.composedPath().includes(detail)||e.composedPath().includes(noteEditor))return;detail.hidden=true},true);
  forumBack.addEventListener('click',e=>{e.preventDefault();navigateDiscord(forumBack.href)});
  // The two human actions share one message identity and one local record.
  // A real document textarea, not a shadow-retargeted event target. Discord's
  // global type-to-chat handling must see that the user is editing an input.
  const noteEditor=el('section',undefined,document.body);noteEditor.id='dw-note-editor';noteEditor.hidden=true;noteEditor.setAttribute('role','dialog');noteEditor.setAttribute('aria-label','Personal note');
  el('style',`
    #dw-note-editor{position:fixed!important;z-index:2147483647!important;top:54px;right:12px;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 70px);overflow:auto;box-sizing:border-box;background:#fff6d9;color:#283342;border:1px solid #d9bf74;border-radius:8px;padding:12px;box-shadow:0 6px 25px #27364a33;font:14px system-ui;color-scheme:light}
    #dw-note-editor[hidden]{display:none!important}
    #dw-note-editor textarea{display:block;box-sizing:border-box;width:100%;height:120px;min-height:64px;margin:8px 0;padding:9px;border:1px solid #d9bf74;border-radius:5px;background:#fffdf4;color:#283342;font:16px system-ui;resize:vertical;user-select:text;touch-action:auto}
    #dw-note-editor .row{display:flex;gap:6px;justify-content:flex-end}
    #dw-note-editor button{background:white;color:#283342;border:1px solid #cbd5e1;border-radius:5px;padding:7px 12px;font:14px system-ui}
  `,document.head);
  el('strong','Note',noteEditor);
  const noteField=el('textarea',undefined,noteEditor);noteField.placeholder='What matters to you?';
  const noteActions=el('div',undefined,noteEditor);noteActions.className='row';
  const markNotice=el('div',undefined,shadow);markNotice.setAttribute('role','status');markNotice.hidden=true;
  markNotice.style.cssText='position:fixed;top:39px;right:12px;z-index:30;background:#fff6d9;color:#694a17;border:1px solid #d9bf74;border-radius:6px;padding:7px 10px;max-width:min(320px,90vw);font:13px system-ui;pointer-events:none';
  let markNoticeTimer=0;
  function notifyMarkError(){markNotice.textContent='Favorite not verified. See Diagnostics.';markNotice.hidden=false;clearTimeout(markNoticeTimer);markNoticeTimer=setTimeout(()=>{markNotice.hidden=true},4500)}
  let noteTarget=null,markQueue=Promise.resolve();
  function positionNoteEditor(){
    if(noteEditor.hidden)return;const v=window.visualViewport;
    const top=(v?.offsetTop||0)+Math.min(54,Math.max(8,(v?.height||innerHeight)*.08));
    noteEditor.style.top=top+'px';noteEditor.style.maxHeight=Math.max(100,(v?.height||innerHeight)-(top-(v?.offsetTop||0))-12)+'px';
  }
  for(const name of ['keydown','keypress','keyup','beforeinput','input','compositionstart','compositionupdate','compositionend','paste','cut','copy']){
    noteEditor.addEventListener(name,e=>{e.stopPropagation();if(name==='keydown'&&e.key==='Escape'){e.preventDefault();closeNoteEditor()}});
  }
  for(const name of ['pointerdown','pointerup','click'])noteEditor.addEventListener(name,e=>e.stopPropagation());
  noteField.addEventListener('focus',()=>{metrics.marks.noteFocus++});
  noteField.addEventListener('input',()=>{metrics.marks.noteInputEvents++});
  noteField.addEventListener('blur',()=>{if(!noteEditor.hidden)metrics.marks.noteFocusLost++});
  document.addEventListener('focusin',e=>{if(!noteEditor.hidden&&!noteEditor.contains(e.target)&&e.target?.closest?.('[contenteditable="true"],[role="textbox"]'))metrics.marks.noteComposerFocus++},true);
  window.visualViewport?.addEventListener('resize',positionNoteEditor);
  window.visualViewport?.addEventListener('scroll',positionNoteEditor);
  function closeNoteEditor(){noteEditor.hidden=true;noteTarget=null;noteField.blur()}
  function mutateMark(p,change){
    const task=markQueue.then(async()=>{
      const next=await latest(),url=p.source.url;
      const old=next.marks[url]||{favorite:false,note:'',text:'',at:''};
      const m={...old,...change(old),kind:markSource(url)?.kind||'message',text:String(p.text||old.text||'').slice(0,12000),at:new Date().toISOString()};
      if(m.favorite||m.note)next.marks[url]=m;else delete next.marks[url];
      await save(next,'mark-saved');
    });
    markQueue=task.catch(()=>{});return task;
  }
  function editMarkNote(p){
    noteTarget=p;noteField.value=data.marks[p.source.url]?.note||'';noteEditor.hidden=false;metrics.marks.noteOpens++;positionNoteEditor();noteField.focus({preventScroll:true});
  }
  btn(noteActions,'Save',async()=>{if(!noteTarget)return;const target=noteTarget,value=noteField.value.trim().slice(0,4000);await mutateMark(target,()=>({note:value}));metrics.marks.note++;if(noteTarget===target)closeNoteEditor()});
  btn(noteActions,'Cancel',closeNoteEditor);
  function syncMarkButton(b){
    const m=data.marks[b.dataset.dwMarkUrl],isNote=b.dataset.dwMarkKind==='note',active=isNote?!!m?.note:!!m?.favorite;
    const glyph=isNote?(active?'▣':'✎'):(active?'★':'☆');
    if(b.textContent!==glyph)b.textContent=glyph;
    b.setAttribute('aria-pressed',String(active));
    const name=isNote?'Note':'Favorite';b.setAttribute('aria-label',name);b.title=name;
    const card=b.closest('.canvas-card');if(card){if(m?.favorite)card.dataset.favorite='1';else delete card.dataset.favorite;if(m?.note)card.dataset.note='1';else delete card.dataset.note;}const nav=b.closest('.dw-channel-marks')?.parentElement;if(nav){if(m?.favorite)nav.dataset.dwFavoriteChannel='1';else delete nav.dataset.dwFavoriteChannel;}
  }
  function syncMarks(){
    for(const b of [...shadow.querySelectorAll('[data-dw-mark-url]'),...document.querySelectorAll('[data-dw-mark-url]')])syncMarkButton(b);
    if(canvasOpen&&canvasMode==='messages')renderOverview();
  }
  function addMarkControls(parent,p,native=false){
    if(!p?.source?.url)return;
    for(const kind of ['favorite','note']){
      const b=el('button',undefined,parent);b.type='button';b.className='mark-action';b.dataset.dwMarkUrl=p.source.url;b.dataset.dwMarkKind=kind;
      b.addEventListener('click',async e=>{
        e.stopPropagation();e.preventDefault();if(Date.now()<suppressUntil&&canvasOpen)return;
        const row=native?b.closest(PACKET_ROW):null,content=row?.querySelector('[id="message-content-'+p.source.message+'"]');
        const current=content&&sourceFor(content)?.url===p.source.url?messagePacket(content,p.source):p;
        if(kind==='note'){editMarkNote(current);return}
        if(b.disabled)return;b.disabled=true;
        try{await mutateMark(current,m=>({favorite:!m.favorite}));metrics.marks.favorite++}catch(err){fail('favorite',err);notifyMarkError()}finally{b.disabled=false}
      });syncMarkButton(b);
    }
  }
  function canvasFocusRows(){
    const cx=(canvasView.clientWidth/2-camera.x)/camera.z,cy=(canvasView.clientHeight/2-camera.y)/camera.z;
    const cols=messageCols||1;
    const ranked=canvasSlots.slice(0,canvasSlots.length-collapsedSeen).map((p,i)=>({p,d:Math.hypot(160+(i%cols)*316-cx,97+Math.floor(i/cols)*190-cy)})).filter(x=>x.p).sort((a,b)=>a.d-b.d).slice(0,100).map(x=>x.p);
    return chronological(ranked);
  }
  async function copyResearch(rows=null){
    const state=await latest(),route=channelRoute();
    const all=scope.value==='all'&&!rows;
    const matches=url=>{const p=markSource(url);return p&&(all||route&&p.guild===route[1]&&(!p.channel||p.channel===route[2]))};
    const sourceRows=rows||visibleRows(true);
    const marks=Object.entries(state.marks).filter(([url])=>matches(url)).map(([url,m])=>({url,...m}));
    // Favorited material remains recoverable even when its original row is unloaded.
    const saved=[];let bytes=0;
    // Personal notes take precedence; reserve space for the currently explored window.
    for(const m of marks){if(saved.length>=100||bytes+m.note.length>24000)break;const text=m.text.slice(0,Math.min(2500,Math.max(0,24000-bytes-m.note.length)));saved.push({...m,text});bytes+=text.length+m.note.length}
    const messages=[];for(const p of boundedRows(sourceRows)){if(bytes+p.text.length>60000)break;messages.push(packetJSON(p));bytes+=p.text.length}
    if(!messages.length&&!saved.length)throw Error('No messages or saved notes to copy');
    await write('dw-last-packet',[...new Set([...messages.map(m=>m.url),...saved.filter(m=>m.kind==='message'||parseLink(m.url)).map(m=>m.url)])]);
    await copy(JSON.stringify({instruction:'Explore these source-backed messages and personal notes. Preserve source URLs. If useful, propose concise conversation titles and topics. Return JSON {"conversations":[{"title":"...","messages":["exact supplied URL"],"topics":["..."],"note":"optional"}]}. Each conversation must belong to one channel and reference message URLs only; server/channel favorites and notes provide context, not conversation message IDs. Local dw-folder: anchors are navigation identifiers, not source URLs. Chronological gaps may exist. Notes are personal interpretations, not source claims.',messages,saved,omittedSaved:marks.length-saved.length},null,2));
    record('research-copied',messages.length+' messages, '+saved.length+' saved');
    status('Copied '+messages.length+' messages and '+saved.length+' saved notes/favorites.');
    if(canvasOpen&&canvasMode==='messages'){historyStatus='Copied '+messages.length+' messages + '+saved.length+' saved';scheduleCamera();}
  }
  function boundedRows(rows){const result=[];let chars=0;for(const r of rows){if(result.length>=100||chars+r.text.length>60000)break;result.push(r);chars+=r.text.length}return result}
  function mediaImproved(old,next){
    const a=old?.media,b=next?.media;if(!b)return false;
    return b.images.length>(a?.images.length||0)||b.embeds.length>(a?.embeds.length||0)||b.embeds.some((e,i)=>e.description.length>(a?.embeds[i]?.description?.length||0));
  }
  function refreshCanvasMedia(rows){
    if(!canvasOpen||canvasMode!=='messages'||historyBusy||pointers.size||inertiaFrame||!detail.hidden||!noteEditor.hidden)return;
    const byId=new Map(rows.map(p=>[p.source.url,p])),changed=new Map();
    for(const p of canvasRows){
      const q=byId.get(p.source.url);if(!q||p===q)continue;
      if(mediaImproved(p,q))changed.set(p.source.url,q);
      else if(p.text!==q.text||p.reply!==q.reply||q.author&&p.author!==q.author||p.attachments!==q.attachments){
        // Preserve previously resolved lazy media when the native row has
        // only a partial accessory representation.
        changed.set(p.source.url,{...q,author:q.author||p.author,media:mediaImproved(q,p)&&p.attachments===q.attachments?p.media:q.media});
      }
    }
    if(!changed.size)return;
    const update=p=>p?(changed.get(p.source.url)||p):p;
    canvasRows=canvasRows.map(update);canvasSlots=canvasSlots.map(update);renderCanvas();scheduleCamera();
  }
  function rememberWindow(rows){
    const route=channelRoute(),key=route?route[1]+'/'+route[2]:'';
    if(key!==encounteredChannel){encountered.clear();encounteredChannel=key}
    if(!key)return;
    for(const p of rows){const id=keyOf(p.source);if(p.source.guild+'/'+p.source.channel!==key)continue;encountered.delete(id);encountered.set(id,p)}
    while(encountered.size>HISTORY_LIMIT)encountered.delete(encountered.keys().next().value);
    if(historyObserved&&canvasOpen&&canvasMode==='messages'&&key===canvasChannel){for(const p of rows)if(p.source.guild+'/'+p.source.channel===key){historyObserved.set(p.source.url,p);while(historyObserved.size>HISTORY_LIMIT)historyObserved.delete(historyObserved.keys().next().value)}}
  }
  function chronological(rows){return [...rows].sort((a,b)=>{const x=BigInt(a.source.message),y=BigInt(b.source.message);return x<y?-1:x>y?1:0})}
  // Measure the current native layout, not the transient geometry of the
  // previously selected server. Observe actual layout changes after navigation.
  let layoutFrame=0,layoutTargets=[],lastCanvasGeometry=null;
  const layoutObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>scheduleLayout()):null;
  function layoutNodes(){
    const main=canvasMode==='posts'?forumList()?.parentElement:document.querySelector('main[class*="chatContent_"]')||document.querySelector('[class*="messagesWrapper_"]');
    const channels=document.querySelector('#channels');
    const sidebar=channels?.closest('[class*="sidebar_"]')||channels;
    return {main,sidebar};
  }
  function observeLayout(nodes){
    const next=[nodes.main,nodes.sidebar].filter(Boolean);
    if(next.length===layoutTargets.length&&next.every((n,i)=>n===layoutTargets[i]))return;
    layoutObserver?.disconnect();layoutTargets=next;for(const n of next)layoutObserver?.observe(n);
  }
  function scheduleLayout(){
    if(!canvasOpen||layoutFrame)return;
    layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;if(canvasOpen)positionCanvas()});
  }
  function positionCanvas(){
    if(!canvasOpen||inlinePost)return;
    const nodes=layoutNodes();observeLayout(nodes);
    const r=nodes.main?.getBoundingClientRect(),side=nodes.sidebar?.getBoundingClientRect();
    const hasSidebar=side&&side.width>20&&side.right>0&&side.right<innerWidth-200;
    const left=hasSidebar?Math.max(8,Math.round(side.right)+5):r&&r.width>260?Math.max(8,Math.round(r.left)+5):8;
    const top=r?Math.max(48,Math.round(r.top)+3):48;
    const right=opened&&innerWidth>900?330:8;
    const geometry={left,top,right,bottom:8,mainLeft:r?Math.round(r.left):null,sidebarRight:side?Math.round(side.right):null};
    const old=lastCanvasGeometry;lastCanvasGeometry=geometry;
    if(old&&old.left===left&&old.top===top&&old.right===right&&canvas.style.left)return;
    canvas.style.left=left+'px';canvas.style.top=top+'px';canvas.style.right=right+'px';canvas.style.bottom='8px';metrics.canvas.geometryUpdates++;
    if(canvasRows.length||canvasMode==='servers'||canvasMode==='posts'){constrainCamera();scheduleCamera()}
  }
  function stopInertia(){if(inertiaFrame){cancelAnimationFrame(inertiaFrame);inertiaFrame=0;metrics.canvas.flingStops++}velocity={x:0,y:0}}
  function boundAxis(pos,extent,viewport){
    if(extent<=viewport)return Math.max((viewport-extent)/2-64,Math.min((viewport-extent)/2+64,pos));
    return Math.max(viewport-extent-64,Math.min(64,pos));
  }
  function constrainCamera(){
    const w=canvasView.clientWidth,h=canvasView.clientHeight;if(!w||!h)return;
    camera.x=boundAxis(camera.x,canvasSize.w*camera.z,w);camera.y=boundAxis(camera.y,canvasSize.h*camera.z,h);
  }
  function startInertia(){
    if(Math.hypot(velocity.x,velocity.y)<.12)return;
    // Keep a short physical continuation, never a second uncontrolled swipe.
    const cap=Math.max(0,canvasView.clientHeight*.4),speed=Math.hypot(velocity.x,velocity.y),scale=Math.min(1,cap/(FRICTION_MS*speed));
    velocity.x*=scale;velocity.y*=scale;
    metrics.canvas.flings++;let last=performance.now();const began=last;
    function tick(now){
      inertiaFrame=0;if(!canvasOpen||pointers.size||now-began>=FLING_MAX_MS){velocity={x:0,y:0};return}
      const dt=Math.min(40,Math.max(1,now-last));last=now;
      const decay=Math.exp(-dt/FRICTION_MS),travel=FRICTION_MS*(1-decay);
      const x=camera.x,y=camera.y;
      trackHistoryEdge(velocity.y*travel);camera.x+=velocity.x*travel;camera.y+=velocity.y*travel;constrainCamera();
      if(consumeHistoryEdge()){velocity={x:0,y:0};scheduleCamera();return}
      velocity.x*=decay;velocity.y*=decay;
      if(Math.abs(camera.x-x)<.01)velocity.x=0;if(Math.abs(camera.y-y)<.01)velocity.y=0;
      scheduleCamera();
      if(Math.hypot(velocity.x,velocity.y)>.025)inertiaFrame=requestAnimationFrame(tick);
    }
    inertiaFrame=requestAnimationFrame(tick);
  }
  function explorationKey(route){return 'dw-exploration-v1:'+route}
  function cleanExploration(value){
    const ids=Array.isArray(value?.ids)?value.ids.filter(x=>typeof x==='string'&&/^\d{15,22}$/.test(x)):[];
    return new Set(ids);
  }
  function saveExploration(){
    if(explorationWriteTimer){clearTimeout(explorationWriteTimer);explorationWriteTimer=0}
    for(const [key,e] of explorationCache){
      if(!e.dirty)continue;e.dirty=false;
      explorationWriteQueue=explorationWriteQueue.then(async()=>{
        const stored=await read(explorationKey(key),{});
        for(const id of cleanExploration(stored)){e.seen.add(id);e.known.add(id)}
        for(const id of cleanExploration({ids:stored?.known}))e.known.add(id);
        await write(explorationKey(key),{ids:[...e.seen],known:[...e.known]});
        metrics.canvas.explorationWrites++;
      }).catch(err=>{e.dirty=true;fail('exploration-save',err)});
    }
  }
  function scheduleExplorationSave(){if(!explorationWriteTimer)explorationWriteTimer=setTimeout(saveExploration,750)}
  async function prepareExploration(route){
    if(!route)return;
    if(exploration?.route===route)return;
    if(explorationLoading===route)return;
    explorationLoading=route;
    let e=explorationCache.get(route);
    if(!e){
      let seen=new Set(),known=new Set();try{const saved=await read(explorationKey(route),{});seen=cleanExploration(saved);known=cleanExploration({ids:saved?.known})}catch(err){fail('exploration-read',err)}
      for(const id of seen)known.add(id);e={route,seen,known,dirty:false};explorationCache.set(route,e);
    }
    if(explorationLoading!==route||routeKey()!==route)return;
    explorationLoading='';exploration={route,seen:e.seen,prior:new Set(e.seen),entry:e};
    showPreviouslySeen=false;
    if(canvasOpen&&canvasMode==='messages'&&canvasChannel===route)fillMessageCanvas();
  }
  function oldestSeen(ids){
    let oldest=null;for(const id of ids)if(oldest===null||BigInt(id)<BigInt(oldest))oldest=id;return oldest;
  }
  function entryPlan(rows,prior,explicit,autoArrival=false){
    if(!rows.length)return {kind:'wait'};
    if(explicit&&!autoArrival)return {kind:'explicit',id:explicit};
    const unseen=rows.filter(p=>!prior.has(p.source.message));
    if(unseen.length)return {kind:'unseen',id:unseen.at(-1).source.message};
    const oldest=oldestSeen(prior);
    if(oldest&&BigInt(oldest)<BigInt(rows[0].source.message)&&!autoArrival)return {kind:'jump',id:oldest};
    return {kind:'older',id:rows[0].source.message};
  }
  function focusMessageCard(id){
    const i=canvasSlots.findIndex(p=>p?.source.message===id);
    if(i<0)return false;
    if(i>=canvasSlots.length-collapsedSeen){showPreviouslySeen=true;renderCanvas()}
    stopInertia();camera.y=12-Math.floor(i/5)*190*camera.z;constrainCamera();scheduleCamera();return true;
  }
  const ENTRY_KEY='dw-entry-resume-v1';
  function readEntryJump(){
    try{const raw=JSON.parse(sessionStorage.getItem(ENTRY_KEY)||'null');return raw&&Date.now()-raw.at<60000?raw:null}catch{return null}
  }
  async function loadEntryFrontier(route){
    const initial=canvasRows[0]?.source.message;
    if(initial&&!entryInteracted)focusMessageCard(initial);
    metrics.canvas.explorationEntryLoads++;
    // Loading may extend the grid, but must not choose a new reading
    // position after entry. integrateHistory preserves the existing anchor.
    await loadHistory('older');
  }
  async function loadJumpContext(route,id){
    const run=++entryContextRun,generation=historyGeneration;
    const interaction=()=>[metrics.canvas.pans,metrics.canvas.pinches,metrics.canvas.zooms,metrics.canvas.inspections,metrics.canvas.fitCount].join('/');
    const token=interaction(),active=()=>run===entryContextRun&&generation===historyGeneration&&canvasOpen&&canvasMode==='messages'&&routeKey()===route&&interaction()===token&&!pointers.size&&!inertiaFrame&&detail.hidden&&noteEditor.hidden;
    if(!active())return;
    focusMessageCard(id);
    for(const dir of ['older','newer']){
      if(!active()||historyBusy)break;
      const count=canvasRows.filter(p=>dir==='older'?BigInt(p.source.message)<BigInt(id):BigInt(p.source.message)>BigInt(id)).length;
      if(count<35){await loadHistory(dir,Math.max(1,50-count));if(!active())return}
    }
  }
  function landOnExploration(route){
    if(!canvasOpen||canvasMode!=='messages'||route!==routeKey()||entryRoute===route||!canvasRows.length)return;
    if(entryInteracted){entryRoute=route;entryDecision='user-position';return}
    const explicit=location.pathname.match(/^\/channels\/\d{15,22}\/\d{15,22}\/(\d{15,22})\/?$/)?.[1]||null;
    if(explicit&&!canvasRows.some(p=>p.source.message===explicit)){historyStatus='Waiting for requested message';scheduleCamera();return}
    entryRoute=route;
    const pending=readEntryJump(),autoArrival=pending?.route===route&&(!explicit||pending.id===explicit);
    const plan=entryPlan(canvasRows,exploration?.prior||new Set(),explicit,autoArrival);
    entryDecision=plan.kind;
    if(plan.kind==='explicit'||autoArrival&&explicit){showPreviouslySeen=true;renderCanvas();loadJumpContext(route,explicit||plan.id);return}
    if(plan.kind==='unseen'){metrics.canvas.explorationEntryUnseen++;focusMessageCard(plan.id);if(canvasRows.length<50)loadJumpContext(route,plan.id);return}
    if(plan.kind==='jump'){
      try{sessionStorage.setItem(ENTRY_KEY,JSON.stringify({route,id:plan.id,at:Date.now()}));if(readEntryJump()?.id!==plan.id)throw Error('entry guard unavailable')}
      catch{entryDecision='older';loadEntryFrontier(route);return}
      metrics.canvas.explorationEntryJumps++;navigateDiscord('https://discord.com/channels/'+route+'/'+plan.id,{automatic:true}).then(ok=>{if(!ok&&canvasOpen&&canvasMode==='messages'&&routeKey()===route){entryDecision='older';loadEntryFrontier(route)}});return;
    }
    if(plan.kind==='older')loadEntryFrontier(route);
  }
  function resumeExploration(){
    if(!exploration||exploration.route!==routeKey())return;
    const id=oldestSeen(exploration.prior);
    if(!id)return;
    if(focusMessageCard(id)){metrics.canvas.explorationResumes++;return;}
    // Use the real Discord message permalink for an anchor not in the live window.
    // No synthetic request or assertion that unseen history has been downloaded.
    navigateDiscord('https://discord.com/channels/'+exploration.route+'/'+id);
  }
  resumeLink.addEventListener('click',e=>{e.preventDefault();resumeExploration()});
  function updateResume(){
    const id=exploration?.route===routeKey()?oldestSeen(exploration.prior):null;
    resumeLink.hidden=!(canvasMode==='messages'&&id);
    if(id){const day=new Date(Number(BigInt(id)>>22n)+1420070400000).toISOString().slice(0,10);resumeLink.href='https://discord.com/channels/'+exploration.route+'/'+id;resumeLink.title='Resume at '+day+' · previously visible messages, not a guarantee of reading';resumeLink.textContent='Resume · '+exploration.seen.size+' seen';}
  }
  // Sample the actual visible grid during motion, not just at settled stops.
  // A sampled card is encountered/seen, not proof it has been read.
  function visibleExplorationIds(slots,hidden,camera,w,h){
    const z=camera.z;if(z<.30||!w||!h)return [];
    const first=Math.max(0,Math.floor((-camera.y/z-184)/190));
    const last=Math.min(Math.ceil((slots.length-hidden)/5)-1,Math.floor((h-camera.y)/z/190));
    const ids=[];
    for(let r=first;r<=last;r++)for(let c=0;c<5;c++){
      const i=r*5+c;if(i>=slots.length-hidden)break;
      const p=slots[i];if(!p)continue;
      const x=camera.x+(10+c*316)*z,y=camera.y+(10+r*190)*z,cw=300*z,ch=174*z;
      const area=Math.max(0,Math.min(w,x+cw)-Math.max(0,x))*Math.max(0,Math.min(h,y+ch)-Math.max(0,y));
      if(area>=cw*ch*.45)ids.push(p.source.message);
    }
    return ids;
  }
  function markVisibleExploration(){
    explorationTimer=0;
    if(!canvasOpen||canvasMode!=='messages'||!exploration||exploration.route!==routeKey()||document.visibilityState!=='visible'||!detail.hidden||!noteEditor.hidden)return;
    metrics.canvas.explorationSamples++;
    if(pointers.size||inertiaFrame)metrics.canvas.explorationMovingSamples++;
    const ids=visibleExplorationIds(canvasSlots,collapsedSeen,camera,canvasView.clientWidth,canvasView.clientHeight);
    metrics.canvas.explorationVisibleCandidates+=ids.length;
    let added=0;
    for(const id of ids){if(!exploration.seen.has(id)){exploration.seen.add(id);added++}}
    if(added){exploration.entry.dirty=true;metrics.canvas.explorationSeen+=added;scheduleExplorationSave();updateResume();renderOverview()}
  }
  function scheduleExploration(){if(!explorationTimer)explorationTimer=setTimeout(markVisibleExploration,150)}
  window.addEventListener('pagehide',saveExploration);
  function messageMonth(id){
    const d=new Date(Number(BigInt(id)>>22n)+1420070400000);return d.getUTCFullYear()*12+d.getUTCMonth();
  }
  // Coverage follows the same timestamp axis as the gold engagement ticks.
  // A cell reports observed IDs only, never a claim about unobserved messages.
  function coverageCells(ids,seen,start,end,resolution=12){
    const from=Date.UTC(Math.floor(start/12),start%12,1),next=end+1,to=Date.UTC(Math.floor(next/12),next%12,1);
    const cells=Array.from({length:resolution},()=>({known:0,seen:0}));
    for(const id of ids){
      const t=Number(BigInt(id)>>22n)+1420070400000;
      if(t<from||t>=to)continue;
      const i=Math.min(resolution-1,Math.floor(resolution*(t-from)/(to-from)));
      cells[i].known++;if(seen.has(id))cells[i].seen++;
    }
    return cells;
  }
  function coverageColor(cell){
    if(!cell.known)return '#f0ede7';
    const ratio=cell.seen/cell.known,unseen=[220,224,239],seen=[168,188,176];
    return 'rgb('+unseen.map((v,i)=>Math.round(v+(seen[i]-v)*ratio)).join(',')+')';
  }
  function historyBins(known,seen){
    const groups=new Map();let lo=Infinity,hi=-Infinity;
    for(const id of known){const m=messageMonth(id);if(!Number.isFinite(m))continue;lo=Math.min(lo,m);hi=Math.max(hi,m);if(!groups.has(m))groups.set(m,[]);groups.get(m).push(id)}
    if(!Number.isFinite(lo))return [];
    const step=Math.max(1,Math.ceil((hi-lo+1)/18)),bins=[];
    for(let start=lo;start<=hi;start+=step){
      const end=Math.min(hi,start+step-1),ids=[];for(let m=start;m<=end;m++)for(const id of groups.get(m)||[])ids.push(id);
      const unseen=ids.filter(id=>!seen.has(id)),latest=arr=>arr.reduce((a,id)=>a===null||BigInt(id)>BigInt(a)?id:a,null);
      bins.push({start,end,total:ids.length,seen:ids.length-unseen.length,target:latest(unseen)||latest(ids),cells:coverageCells(ids,seen,start,end)});
    }return bins;
  }
  function monthLabel(m){const d=new Date(Date.UTC(Math.floor(m/12),m%12,1));return d.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'})+' ’'+String(d.getUTCFullYear()).slice(-2)}
  function engagementMarks(marks,route){
    const result=[];
    for(const [url,m] of Object.entries(marks)){const p=parseLink(url);if(p&&p.guild+'/'+p.channel===route&&(m.favorite||m.note))result.push({id:p.message,favorite:!!m.favorite,note:!!m.note})}
    return result;
  }
  function engagementTicks(marks,start,end){
    const from=Date.UTC(Math.floor(start/12),start%12,1),next=end+1,to=Date.UTC(Math.floor(next/12),next%12,1),out=[];
    for(const m of marks){const t=Number(BigInt(m.id)>>22n)+1420070400000;if(t>=from&&t<to)out.push({position:Math.max(1,Math.min(99,100*(t-from)/(to-from))),favorite:m.favorite,note:m.note})}
    return out;
  }
  function renderOverview(){
    if(!canvasOpen||canvasMode!=='messages'||!exploration||exploration.route!==routeKey()){overview.hidden=true;return}
    const e=exploration.entry;let changed=false;for(const p of canvasRows)if(!e.known.has(p.source.message)){e.known.add(p.source.message);changed=true}
    if(changed){e.dirty=true;scheduleExplorationSave()}
    const marks=engagementMarks(data.marks,exploration.route),sig=exploration.route+'|'+e.known.size+'|'+e.seen.size+'|'+marks.map(m=>m.id+':'+Number(m.favorite)+Number(m.note)).sort().join(',');
    if(sig===overviewSignature){overview.hidden=!overviewBins.length;return}
    overviewSignature=sig;overview.replaceChildren();overviewBins=historyBins(new Set([...e.known,...marks.map(m=>m.id)]),e.seen);overview.hidden=!overviewBins.length;if(overview.hidden)return;
    const legend=el('div',undefined,overview);legend.className='overview-legend';overviewDate=el('div','Older → newer',legend);overviewDate.className='overview-date';overviewCursorId=null;const key=el('div','Green seen · lilac unseen · gold marks',legend);key.style.fontSize='10px';key.title='Only among observed messages, not complete channel coverage. Colors follow actual dates; mixed colors mean mixed seen status, pale grey means no recorded messages. Gold marks share the same time axis.';
    const track=el('div',undefined,overview);track.className='overview-track';
    for(const b of overviewBins){
      const button=el('button',undefined,track);button.type='button';button.className='overview-bin';button.disabled=!b.total;b.node=button;
      const label=monthLabel(b.start)+(b.end!==b.start?'–'+monthLabel(b.end):'');button.title=label+' · '+(b.total?b.seen+' seen / '+b.total+' observed (not total coverage)':'No recorded messages; coverage unknown');button.setAttribute('aria-label',button.title);
      const bar=el('span',undefined,button);bar.className='overview-bar';b.cursor=el('span',undefined,bar);b.cursor.className='overview-position';b.cursor.hidden=true;if(b.total)for(const cell of b.cells){const segment=el('i',undefined,bar);segment.style.flex='1 1 0';segment.style.background=coverageColor(cell)}const ticks=engagementTicks(marks,b.start,b.end);for(const t of ticks){const tick=el('span',undefined,bar);tick.className='overview-mark';tick.style.left=t.position+'%';if(t.note)tick.dataset.note='1';if(t.note&&t.favorite)tick.dataset.both='1'}button.title+=' · '+ticks.filter(t=>t.favorite).length+' favorites · '+ticks.filter(t=>t.note).length+' notes';button.setAttribute('aria-label',button.title);el('span',label,button).className='overview-label';
      if(b.target)button.addEventListener('click',()=>{if(!canvasOpen||canvasMode!=='messages'||exploration?.route!==routeKey())return;const local=canvasRows.filter(p=>messageMonth(p.source.message)>=b.start&&messageMonth(p.source.message)<=b.end&&!e.seen.has(p.source.message)).at(-1);const target=local?.source.message||b.target;if(!focusMessageCard(target))navigateDiscord('https://discord.com/channels/'+exploration.route+'/'+target)});
    }updateOverviewCursor();
  }
  function overviewPosition(slots,hidden,camera,w,h){
    if(!w||!h||camera.z<=0)return null;
    const cx=(w/2-camera.x)/camera.z,cy=(h/2-camera.y)/camera.z,limit=slots.length-hidden;
    let nearest=null;
    // Use the nearest actual visible card, including after prepend holes.
    const lo=Math.max(0,Math.floor((-camera.y/camera.z-184)/190));
    const hi=Math.min(Math.ceil(limit/5)-1,Math.floor((h-camera.y)/camera.z/190));
    for(let r=lo;r<=hi;r++)for(let c=0;c<5;c++){
      const i=r*5+c,p=i<limit?slots[i]:null;if(!p)continue;
      const x=10+c*316,y=10+r*190;
      if((x+300)*camera.z+camera.x<=0||x*camera.z+camera.x>=w||(y+174)*camera.z+camera.y<=0||y*camera.z+camera.y>=h)continue;
      const distance=Math.hypot(x+150-cx,y+87-cy);
      if(!nearest||distance<nearest.distance)nearest={id:p.source.message,distance};
    }
    return nearest?.id||null;
  }
  function timestampPosition(id,start,end){
    const from=Date.UTC(Math.floor(start/12),start%12,1),next=end+1,to=Date.UTC(Math.floor(next/12),next%12,1);
    const t=Number(BigInt(id)>>22n)+1420070400000;return Math.max(0,Math.min(100,100*(t-from)/(to-from)));
  }
  function updateOverviewCursor(){
    if(canvasMode!=='messages'||!exploration||exploration.route!==routeKey()){overview.hidden=true;return}
    if(!overviewBins.length)return;overview.hidden=false;
    const id=overviewPosition(canvasSlots,collapsedSeen,camera,canvasView.clientWidth,canvasView.clientHeight);
    if(id===overviewCursorId)return;overviewCursorId=id;
    const month=id?messageMonth(id):null;
    if(overviewDate)overviewDate.textContent=id?new Date(Number(BigInt(id)>>22n)+1420070400000).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+' · UTC':'Older → newer';
    for(const b of overviewBins){
      const active=month!==null&&month>=b.start&&month<=b.end;
      if(active){b.node.dataset.current='1';b.cursor.hidden=false;b.cursor.style.left=timestampPosition(id,b.start,b.end)+'%'}
      else{delete b.node.dataset.current;b.cursor.hidden=true}
    }
  }
  function applyCamera(){
    canvasFrame=0;world.style.transform='translate('+camera.x+'px,'+camera.y+'px) scale('+camera.z+')';
    canvasCount.textContent=(canvasMode==='servers'?serverRows.length+' navigation entries':canvasMode==='posts'?forumRows.length+' encountered posts · '+forumStatus:canvasRows.length+' encountered messages')+' · '+Math.round(camera.z*100)+'%'+(canvasMode==='messages'&&historyStatus?' · '+historyStatus:'');
    canvasCount.title=canvasCount.textContent+' — '+(canvasMode==='servers'?'Native server and folder entries; select a folder to expand it.':canvasMode==='posts'?'Posts retained across native list windows; scroll toward the bottom to discover more.':'Initially up to 100 encountered messages, extended by native history loading; chronological gaps may exist.');
    const extent=canvasSize.h*camera.z,top=extent<=canvasView.clientHeight?(canvasView.clientHeight-extent)/2:0;
    const atTop=canvasMode==='messages'&&camera.y>=top-30;
    const boundary=historyEnds.older?'Beginning of channel':historyBusy?historyStatus:lateHistory&&historyStatus.includes('Discord still loading')?'Discord still loading · watching for messages':historyStalls.older&&lastHistoryDirection==='older'?(historyStatus||'Older history paused'):'';
    historyBoundary.hidden=!(atTop&&boundary);historyBoundary.textContent=boundary;updateOverviewCursor();
    const thread=forumThreadRoute();forumBack.hidden=!(canvasMode==='messages'&&thread);if(thread)forumBack.href='https://discord.com/channels/'+thread[1]+'/'+thread[2];
    forumMore.hidden=canvasMode!=='posts'||!!inlinePost||forumRows.length>=300;forumMore.disabled=forumBusy;forumMore.textContent=forumBusy?'Loading…':'More posts';
    updateResume();if(canvasMode==='messages'){scheduleExploration();maybePrefetchHistory()}else if(canvasMode==='posts'&&!inlinePost&&prefetchIntent==='newer'){prefetchIntent='';if(!forumBusy&&(canvasSize.h*camera.z<=canvasView.clientHeight||nearHistoryEdge('newer',camera.y,canvasSize.h*camera.z,canvasView.clientHeight)))loadForumMore(30)}
  }
  function scheduleCamera(){if(!canvasFrame)canvasFrame=requestAnimationFrame(applyCamera)}
  function clampScale(z){return Math.max(.025,Math.min(3.5,z))}
  function zoomCanvas(z,px=canvasView.clientWidth/2,py=canvasView.clientHeight/2){
    stopInertia();const next=clampScale(z);const wx=(px-camera.x)/camera.z,wy=(py-camera.y)/camera.z;
    camera.x=px-wx*next;camera.y=py-wy*next;camera.z=next;constrainCamera();metrics.canvas.zooms++;scheduleCamera()
  }
  function fitCanvas(){
    stopInertia();const w=canvasView.clientWidth,h=canvasView.clientHeight;if(!w||!h||!canvasSize.w||!canvasSize.h)return;
    metrics.canvas.fitCount++;camera.z=clampScale(Math.min(1,(w-28)/canvasSize.w,(h-28)/canvasSize.h));
    camera.x=(w-canvasSize.w*camera.z)/2;camera.y=(h-canvasSize.h*camera.z)/2;scheduleCamera();
  }
  function fitReadingWidth(){
    metrics.canvas.fitCount++;stopInertia();const w=canvasView.clientWidth,h=canvasView.clientHeight;if(!w||!h||!canvasSize.w||!canvasSize.h)return;
    camera.z=clampScale(Math.min(1,(w-24)/canvasSize.w));camera.x=(w-canvasSize.w*camera.z)/2;camera.y=canvasSize.h*camera.z>h?12:(h-canvasSize.h*camera.z)/2;scheduleCamera();
  }
  function nativeOriginalRow(source){
    const route=channelRoute();if(!source?.message||!route||route[1]!==source.guild||route[2]!==source.channel)return null;
    const row=document.getElementById('chat-messages-'+source.channel+'-'+source.message);
    return row?.parentElement?.matches('[data-list-id="chat-messages"]')?row:null;
  }
  async function openOriginalMessage(source){
    // Most recently loaded canvas cards still have a native counterpart.
    // No router, no URL transition and no reload is needed in this case.
    const local=nativeOriginalRow(source);
    if(local){
      metrics.canvas.sourceJumpLocal++;record('source-jump','native-row');
      // chooseReadingView switches synchronously before persisting the setting.
      const saved=chooseReadingView('timeline');local.scrollIntoView({block:'center',behavior:'instant'});await saved;
      requestAnimationFrame(()=>nativeOriginalRow(source)?.scrollIntoView({block:'center'}));return 'local';
    }
    const ok=await navigateDiscord(source.url);
    if(!ok)return 'unavailable';
    // Do not declare a successful jump merely because the URL matched.
    for(let i=0;i<12&&!nativeOriginalRow(source);i++)await navWait(100);
    const row=nativeOriginalRow(source);
    if(!row){record('source-jump','target-not-rendered');return 'not-visible'}
    const saved=chooseReadingView('timeline');row.scrollIntoView({block:'center'});await saved;return 'routed';
  }
  function inspectCanvas(p){
    detail.classList.remove('forum-discussion');metrics.canvas.inspections++;detail.replaceChildren();detail.hidden=false;
    const media=p.media||{images:[],embeds:[]};detail.classList.toggle('has-media',media.images.length>0);
    const head=el('div',undefined,detail);head.className='row';
    const name=el('strong',p.author||'Message',head);name.className='grow';
    btn(head,'Close',()=>{detail.hidden=true});
    el('div',p.timestamp||'',detail).className='muted';
    if(p.reply)el('p','Reply context: '+p.reply,detail).className='muted';
    el('p',p.text||'(No text in this rendered message)',detail);
    for(const embed of media.embeds){if(embed.title)el('strong',embed.title,detail);if(embed.description)el('p',embed.description,detail)}
    for(const item of media.images){const img=el('img',undefined,detail);img.className='detail-image';img.alt=item.alt;img.referrerPolicy='no-referrer';img.decoding='async';img.src=item.url;img.addEventListener('error',()=>img.replaceWith(el('p','Image unavailable · open original to view')),{once:true})}
    for(const caption of media.imageCaptions||[])el('p',caption,detail).className='muted';
    if(media.pendingImages||media.unavailableImages)el('div','Some images are not available as previews yet. Open original to view.',detail).className='muted';
    if(p.attachments)el('div','Open original for other attachments, video or unavailable previews.',detail).className='muted';
    const actions=el('div',undefined,detail);actions.className='row';
    const link=el('a','Open original',actions);link.href=p.source.url;
    const separate=el('a','Open in new tab',actions);separate.href=p.source.url;separate.target='_blank';separate.rel='noopener noreferrer';
    const feedback=el('div','',detail);feedback.className='muted';feedback.setAttribute('role','status');feedback.hidden=true;
    let opening=false;
    link.addEventListener('click',async e=>{
      e.preventDefault();e.stopPropagation();if(opening)return;opening=true;
      metrics.canvas.sourceJumps++;feedback.hidden=false;feedback.textContent='Locating original message…';link.textContent='Opening…';
      try{
        const result=await openOriginalMessage(p.source);
        if(result==='unavailable'){metrics.canvas.sourceJumpFallback++;feedback.textContent='Message is outside the native window and native jump is unavailable. Open in new tab to preserve this canvas.'}
        else if(result==='not-visible'){metrics.canvas.sourceJumpFallback++;feedback.textContent='Discord did not reveal the exact message. Open in new tab.'}
      }catch(err){fail('open-original',err);feedback.textContent='Could not open original. Use Open in new tab.'}
      finally{opening=false;link.textContent='Open original'}
    });
    addMarkControls(actions,p);
  }
  const cardScrollOffsets=new Map();
  function seenSuffix(slots,prior){
    // Retain one frontier card. Unknown IDs and holes break the run.
    let n=0;for(let i=slots.length-1;i>=0;i--){if(!slots[i]||!prior.has(slots[i].source.message))break;n++}
    // Keep at least five full rows of local context, even when everything is seen.
    const keep=Math.max(0,25-(slots.length-n));return n>=6?Math.max(0,n-Math.max(1,keep)):0;
  }
  const messageCards=new Map();
  function renderCanvas(recomputeCollapse=false){
    const renderStats=metrics.canvas.cardRendering??={created:0,reused:0,removed:0};
    // Only entry or an explicit collapse may hide more cards. A late page
    // must never silently remove previously visible reading context.
    const eligible=showPreviouslySeen||exploration?.route!==routeKey()?0:seenSuffix(canvasSlots,exploration.prior);
    collapsedSeen=recomputeCollapse?eligible:Math.min(collapsedSeen,eligible);
    const shown=canvasSlots.slice(0,canvasSlots.length-collapsedSeen);
    const wanted=new Set(shown.filter(Boolean).map(p=>p.source.url)),ordered=[],measureNew=[];
    for(const [url,entry] of messageCards)if(!wanted.has(url)||entry.card.parentNode!==world){entry.card.remove();messageCards.delete(url);renderStats.removed++}
    for(const child of [...world.children])if(!child.dataset.dwMessageId||!messageCards.has(child.dataset.dwMessageId))child.remove();
    const labels=new Map();for(const r of data.conversations)for(const url of r.messages){if(!labels.has(url))labels.set(url,r.title)}
    const strideX=316,strideY=190,margin=10;
    const cols=5;messageCols=cols;
    let row=0,col=0;
    for(const p of shown){
      if(!p){if(++col>=cols){col=0;row++}continue;}
      const title=labels.get(p.source.url),seenBefore=!!exploration?.prior.has(p.source.message),entry=messageCards.get(p.source.url);
      const left=(margin+col*strideX)+'px',top=(margin+row*strideY)+'px';
      if(entry&&entry.packet===p&&entry.title===title&&entry.seen===seenBefore){
        const card=entry.card;if(card.style.left!==left)card.style.left=left;if(card.style.top!==top)card.style.top=top;
        ordered.push(card);renderStats.reused++;if(++col>=cols){col=0;row++}continue;
      }
      if(entry){entry.card.remove();renderStats.removed++}
      const day=p.timestamp?.slice(0,10)||'';
      const card=el('div',undefined,world);card.tabIndex=0;card.setAttribute('role','group');card.className='canvas-card';card.dataset.dwMessageId=p.source.url;
      card.style.left=left;card.style.top=top;ordered.push(card);
      messageCards.set(p.source.url,{card,packet:p,title,seen:seenBefore});renderStats.created++;
      if(title){card.dataset.saved='1';el('div',title,card).className='canvas-label'}
      const time=p.timestamp?.slice(11,16)||'';
      el('div',[p.author||'Message',day,time,p.attachments?p.attachments+' attachments':''].filter(Boolean).join(' · '),card).className='canvas-meta';
      const preview=el('div',undefined,card);preview.className='canvas-preview';preview.dataset.cardUrl=p.source.url;
      const media=p.media||{images:[],embeds:[]};
      if(media.images.length){const thumb=el('button',undefined,preview);thumb.className='media-thumb';thumb.type='button';thumb.setAttribute('aria-label','Expand message images');const img=el('img',undefined,thumb);img.alt=media.images[0].alt;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=media.images[0].url;el('span',media.images.length>1?'+'+(media.images.length-1)+' images':'Expand',thumb);img.addEventListener('error',()=>{img.remove();thumb.textContent='Image · open'},{once:true});thumb.addEventListener('click',e=>{e.stopPropagation();if(Date.now()>=suppressUntil)inspectCanvas(p)})}
      const redundantLink=media.embeds.length>0&&/^https?:\/\/\S+$/i.test(p.text.trim());
      if(p.text&&!redundantLink)preview.append(document.createTextNode(p.text));else if(!p.text&&!p.attachments&&!media.images.length&&!media.embeds.length)preview.append(document.createTextNode('(No text · open original)'));
      for(const e of media.embeds){if(e.title)el('span',e.title,preview).className='embed-preview';if(e.description)el('span',e.description,preview).className='embed-description'}
      for(const caption of media.imageCaptions||[])el('span',caption,preview).className='embed-description';
      if(media.pendingImages||media.unavailableImages)el('span','Image · open original if preview unavailable',preview).className='embed-description';
      else if(p.attachments&&!media.images.length&&!media.embeds.length)el('span','Attachment · open message',preview).className='embed-preview';
      preview.scrollTop=cardScrollOffsets.get(p.source.url)||0;
      preview.addEventListener('scroll',()=>cardScrollOffsets.set(p.source.url,preview.scrollTop),{passive:true});
      if(exploration?.prior.has(p.source.message)){card.dataset.seenBefore='1';el('span','Seen',card).className='seen-corner';}
      const n=p.text.length;card.dataset.density=n>=400?'3':n>=150?'2':n>=60?'1':'0';
      if(!p.attachments&&!p.reply&&lowSignal(p.text))card.dataset.low='1';
      const markbar=el('div',undefined,card);markbar.className='canvas-markbar';addMarkControls(markbar,p);
      const overflow=el('span','↓ More',card);overflow.className='card-overflow';overflow.hidden=true;
      const measure=()=>{const max=preview.scrollHeight-preview.clientHeight;overflow.hidden=max<=2||preview.scrollTop>=max-2;preview.dataset.scrollable=max>2?'1':'0';};
      preview.addEventListener('scroll',measure,{passive:true});
      card.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();return}inspectCanvas(p)});
      card.addEventListener('keydown',e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();inspectCanvas(p)}});
      measureNew.push(()=>{if(card.parentNode!==world)return;preview.scrollTop=cardScrollOffsets.get(p.source.url)||0;measure()});
      if(++col>=cols){col=0;row++}
    }
    // Preserve native focus order without moving cards that already occupy
    // the correct DOM position. Prepending moves only newly created nodes.
    let next=world.firstElementChild;
    for(const card of ordered){if(card!==next)world.insertBefore(card,next);next=card.nextElementSibling}
    let rowsHeight=(row+(col?1:0))*strideY;
    const priorCount=collapsedSeen;
    const localSeen=seenSuffix(canvasSlots,exploration?.prior||new Set());
    if(priorCount||showPreviouslySeen&&localSeen){
      const strip=el('button',priorCount?'▸ '+priorCount+' loaded seen messages · '+exploration.prior.size+' previously seen in channel':'▾ Collapse '+localSeen+' loaded seen messages',world);strip.className='explored-strip';strip.style.left=margin+'px';strip.style.top=(margin+rowsHeight)+'px';strip.style.width=(cols*strideX-16)+'px';
      strip.addEventListener('click',()=>{showPreviouslySeen=!showPreviouslySeen;renderCanvas(true);constrainCamera();scheduleCamera()});rowsHeight+=65;
    }
    canvasSize={w:margin*2+cols*strideX-16,h:margin*2+rowsHeight-16};
    world.style.width=canvasSize.w+'px';world.style.height=canvasSize.h+'px';renderOverview();
    if(measureNew.length)requestAnimationFrame(()=>{for(const measure of measureNew)measure()});
  }
  function gridColumns(n,sx,sy){
    const aspect=Math.max(.5,Math.min(3,(canvasView.clientWidth||800)/(canvasView.clientHeight||500)));
    return Math.min(5,Math.max(1,n),Math.max(1,Math.round(Math.sqrt(n*aspect*sy/sx))));
  }
  // The native folderGroup wrapper is the membership contract (observed in
  // the captured Discord HTML). Never infer membership from a display name.
  function nativeFolder(node){
    const group=node.closest('[class*="folderGroup_"]');
    if(!group)return null;
    const header=[...group.querySelectorAll('[role="treeitem"][data-list-item-id^="guildsnav___"][aria-expanded]')].find(n=>n.closest('[class*="folderGroup_"]')===group);
    return header?.getAttribute('data-list-item-id')?.slice('guildsnav___'.length)||null;
  }
  function folderPalette(ids){
    // Stable for the same set of folders, regardless of expanded state or order.
    // Resolve hue collisions so neighboring folders need not share a color.
    const hues=[0,28,54,86,119,151,180,208,237,264,291,321,343,42,165,224];
    const used=new Set(),out=new Map();
    for(const id of [...new Set(ids)].sort()){
      let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);
      let slot=(h>>>0)%hues.length,tries=0;
      while(used.has(slot)&&tries<hues.length){slot=(slot+1)%hues.length;tries++}
      used.add(slot);
      const hue=tries===hues.length?(h>>>0)%360:hues[slot];
      out.set(id,{parent:'hsl('+hue+', 58%, 79%)',child:'hsl('+hue+', 47%, 93%)',accent:'hsl('+hue+', 48%, 46%)',border:'hsl('+hue+', 32%, 77%)'});
    }
    return out;
  }
  function readServers(){
    const rail=document.querySelector('nav[aria-label="Servers sidebar"]');if(!rail)return [];
    const result=[];
    for(const node of rail.querySelectorAll('[role="treeitem"][data-list-item-id^="guildsnav___"]')){
      const raw=node.querySelector('[class*="hiddenVisually_"]')?.textContent?.trim()||'';
      const id=node.getAttribute('data-list-item-id')?.slice('guildsnav___'.length)||'';
      const folder=node.hasAttribute('aria-expanded');
      if(!folder&&node.querySelector('[role="treeitem"][data-list-item-id^="guildsnav___"]'))continue;
      if(!raw||(!folder&&id!=='home'&&(!/^\d{15,22}$/.test(id)||!node.hasAttribute('aria-selected'))))continue;
      const name=raw.replace(/^(?:Unread messages,\s*|\d+\s+mentions?,\s*)+/i,'').replace(/,\s*(?:Voice call active|folder)$/i,'').trim();
      result.push({id,name:name||raw,folder,folderId:folder?id:nativeFolder(node),expanded:node.getAttribute('aria-expanded')==='true',selected:node.getAttribute('aria-selected')==='true',node});
    }
    return result;
  }
  function renderServers(refit=true){
    serverRows=readServers();world.replaceChildren();detail.hidden=true;
    const palette=folderPalette(serverRows.filter(x=>x.folder).map(x=>x.id));
    const sx=236,sy=144,margin=10,cols=gridColumns(serverRows.length,sx,sy);
    for(const [i,item] of serverRows.entries()){
      const card=el('div',undefined,world);card.tabIndex=0;card.setAttribute('role','group');card.className='canvas-card server-card';
      card.style.left=(margin+(i%cols)*sx)+'px';card.style.top=(margin+Math.floor(i/cols)*sy)+'px';
      card.dataset.serverId=item.id;
      if(item.selected)card.dataset.saved='1';
      const colors=palette.get(item.folderId);
      if(colors){
        card.dataset.folderRole=item.folder?'parent':'child';
        for(const [key,value] of Object.entries(colors))card.style.setProperty('--dw-folder-'+key,value);
      }
      if(item.folder){
        const heading=el('div',undefined,card);heading.className='folder-heading';
        el('span','Folder',heading);el('span',item.expanded?'⌄':'›',heading);
        card.setAttribute('aria-expanded',String(item.expanded));
      }else el('div',item.selected?'Current community':'Community',card).className='canvas-meta';
      card.title=item.name;card.setAttribute('aria-label',item.name);el('div',item.name,card).className='server-name';
      const source=item.folder?markSource('dw-folder:'+item.id):isId(item.id)?markSource('https://discord.com/channels/'+item.id):null;
      if(source){const bar=el('div',undefined,card);bar.className='canvas-markbar';addMarkControls(bar,{source,text:item.name});}
      const activate=()=>{
        if(Date.now()<suppressUntil)return;
        if(!item.node.isConnected){renderServers(false);return}
        if(item.folder){
          metrics.canvas.folderToggles++;item.node.click();
          // Native React state owns folder expansion; re-read after the render settles.
          const anchor={x:card.offsetLeft,y:card.offsetTop};
          setTimeout(()=>{if(canvasOpen&&canvasMode==='servers'){
            renderServers(false);
            const next=[...world.querySelectorAll('.server-card')].find(n=>n.dataset.serverId===item.id);
            if(next){camera.x+=(anchor.x-next.offsetLeft)*camera.z;camera.y+=(anchor.y-next.offsetTop)*camera.z}
            constrainCamera();scheduleCamera()
          }},200);
        }else{metrics.canvas.serverJumps++;const old=location.pathname;item.node.click();if(item.selected||location.pathname===old&&item.id===channelRoute()?.[1])restoreReading();else{historyStatus='Opening community…';scheduleCamera();}}
      };
      card.addEventListener('click',activate);card.addEventListener('keydown',e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();activate()}});
    }
    canvasSize={w:margin*2+cols*sx-12,h:margin*2+Math.ceil(serverRows.length/cols)*sy-12};
    world.style.width=canvasSize.w+'px';world.style.height=canvasSize.h+'px';
    if(refit)fitCanvas();else scheduleCamera();
  }
  // Reading mode is persistent; the server map is a temporary projection.
  function updateViewButtons(){
    canvasToggle.textContent=canvasOpen||readingView==='canvas'&&!nativeForumIndex()?'Timeline':'Canvas';canvasToggle.setAttribute('aria-label',canvasToggle.textContent==='Timeline'?'Switch to timeline':'Switch to canvas');
    communities.textContent=canvasOpen&&canvasMode==='servers'?'Back':'Servers';
  }
  function fillMessageCanvas(){
    if(!canvasOpen||canvasMode!=='messages'||canvasRows.length||explorationLoading===routeKey())return;
    rememberWindow(visibleRows(true));const rows=chronological([...encountered.values()]);
    if(!rows.length){historyStatus='Waiting for channel messages';scheduleCamera();return}
    const explicit=location.pathname.split('/')[4];const anchor=rows.findIndex(p=>p.source.message===explicit);
    canvasRows=anchor>=0?rows.slice(Math.max(0,anchor-50),anchor+51):rows.slice(-100);canvasSlots=[...canvasRows];messageCols=5;historyStatus='Drag past an edge for more';
    positionCanvas();renderCanvas(true);const entry=routeKey();requestAnimationFrame(()=>{if(canvasOpen&&canvasMode==='messages'&&routeKey()===entry&&!entryInteracted){fitReadingWidth();landOnExploration(entry)}else if(canvasOpen&&canvasMode==='messages'&&routeKey()===entry)entryRoute=entry});
    record('canvas-filled',String(canvasRows.length));
  }
  function openCanvas(mode='messages'){
    if(mode==='servers'&&canvasOpen&&canvasMode==='servers'){restoreReading();return}
    if(mode==='servers'&&!readServers().length)throw Error('No native server entries recognized');
    if(canvasOpen&&canvasMode===mode)return;
    if(canvasOpen)closeCanvas();
    canvasMode=mode;entryInteracted=false;canvasOpen=true;clearInteractionBoard();interactionState.input='';interactionState.action='';interaction('input','Open '+mode);interaction('action','Ready');canvas.hidden=false;canvasCopy.hidden=mode!=='messages';updateViewButtons();resetComposerIntent('canvas');
    positionCanvas();
    navigationFallback.hidden=true;
    if(mode==='servers'){renderServers(false);metrics.canvas.serverOpens++;requestAnimationFrame(()=>{if(canvasOpen&&canvasMode==='servers')fitCanvas()})}
    else if(mode==='posts'){forumStatus='Swipe down or More posts';renderForumPosts(mergeForumPosts(readForumPosts()));metrics.canvas.forumOpens++;requestAnimationFrame(()=>{if(canvasOpen&&canvasMode==='posts'&&!entryInteracted)fitReadingWidth()})}
    else{
      canvasChannel=routeKey();
      const saved=retainedCanvases.get(canvasChannel),explicit=location.pathname.match(/^\/channels\/\d{15,22}\/\d{15,22}\/(\d{15,22})\/?$/)?.[1];
      if(saved?.rows.length&&!explicit){
        retainedCanvases.delete(canvasChannel);
        canvasRows=saved.rows;canvasSlots=saved.slots;messageCols=5;
        exploration=saved.exploration;showPreviouslySeen=saved.showPreviouslySeen;entryRoute=canvasChannel;
        cardScrollOffsets.clear();for(const [k,v] of saved.offsets)cardScrollOffsets.set(k,v);
        historyEnds={...saved.ends,newer:false};
        historyStalls={...saved.stalls};historyStatus=saved.status;
        Object.assign(camera,saved.camera);collapsedSeen=saved.collapsedSeen??0;renderCanvas();
        rememberWindow(visibleRows(true));
        const added=integrateHistory([...encountered.values()],'both');
        if(added){historyStatus='+'+added+' messages from timeline';metrics.canvas.historyAdded+=added}
        constrainCamera();scheduleCamera();metrics.canvas.historyRestores++;record('canvas-restored',String(canvasRows.length));
      }else{
        canvasRows=[];canvasSlots=[];messageCols=5;cardScrollOffsets.clear();historyEnds={older:false,newer:false};historyStalls={older:0,newer:0};canvasSize={w:0,h:0};world.replaceChildren();camera.x=0;camera.y=0;camera.z=1;if(exploration?.route!==canvasChannel){exploration=null;prepareExploration(canvasChannel)}fillMessageCanvas();
      }
    }
    metrics.canvas.opens++;record('canvas-open',mode+':'+(mode==='servers'?serverRows.length:canvasRows.length));
  }
  function closeCanvas(){
    if(!canvasOpen)return;
    clearInteractionBoard();inlinePost=null;detail.classList.remove('forum-discussion');clearTimeout(forumRenderTimer);forumRenderTimer=0;forumTapUntil=0;forumCards.clear();
    if(explorationTimer){clearTimeout(explorationTimer);explorationTimer=0}saveExploration();
    if(layoutFrame){cancelAnimationFrame(layoutFrame);layoutFrame=0}layoutObserver?.disconnect();layoutTargets=[];lastCanvasGeometry=null;
    if(canvasMode==='messages'&&canvasRows.length&&canvasChannel){
      retainedCanvases.delete(canvasChannel);
      retainedCanvases.set(canvasChannel,{rows:canvasRows,slots:canvasSlots,camera:{...camera},ends:{...historyEnds},stalls:{...historyStalls},exploration,showPreviouslySeen,collapsedSeen,offsets:new Map(cardScrollOffsets),status:historyBusy?'Drag past an edge for more':historyStatus});
      while(retainedCanvases.size>RETAINED_CHANNELS)retainedCanvases.delete(retainedCanvases.keys().next().value);
    }
    historyGeneration++;historyBusy=false;historyObserved=null;lateHistory=null;edgeDirection='';edgeTravel=0;prefetchIntent='';prefetchFrontiers={older:'',newer:''};queuedHistoryDirection='';historyHandoff=false;forumBusy=false;forumNavRun++;navigationFallback.hidden=true;stopInertia();canvasOpen=false;canvas.hidden=true;detail.hidden=true;pointers.clear();pinch=null;dragged=false;delete canvasView.dataset.cardScroll;
    canvasView.classList.remove('dragging');updateViewButtons();syncComposerGuard();metrics.canvas.closes++;record('canvas-close');
  }
  const navWait=ms=>new Promise(r=>setTimeout(r,ms));
  let lastNavigationIntent=null;
  const navigationBoot=performance.getEntriesByType?.('navigation')?.[0]?.type||'unknown';
  let previousNavigation=null;try{previousNavigation=JSON.parse(sessionStorage.getItem('dw-document-exit')||'null');sessionStorage.removeItem('dw-document-exit')}catch{}
  window.addEventListener('pagehide',e=>{try{sessionStorage.setItem('dw-document-exit',JSON.stringify({version:VERSION,at:Date.now(),persisted:e.persisted,intent:lastNavigationIntent&&Date.now()-lastNavigationIntent.at<10000?lastNavigationIntent:null}))}catch{} });
  function validDiscordPath(raw){
    try{const u=new URL(raw,location.origin);return u.origin===location.origin&&/^\/channels\/\d{15,22}(?:\/\d{15,22}(?:\/(?:threads\/)?\d{15,22})?)?\/?$/.test(u.pathname)?u.pathname.replace(/\/$/,''):null}catch{return null}
  }
  function nativePostTarget(id){
    const list=forumList();if(!list)return null;
    const parent=forumThreadRoute()?.[2]||channelRoute()?.[2];
    const n=list.querySelector('[data-list-item-id="forum-channel-list-'+parent+'___'+id+'"]');
    const wrapper=n?.closest('[class*="mainCard_"]')||n?.parentElement;
    return wrapper?.querySelector('[class*="postTitleText_"],h3')||wrapper||null;
  }
  async function navigateDiscord(raw,{automatic=false,postId=null}={}){
    const path=validDiscordPath(raw);if(!path)return false;
    const start=location.pathname,run=++forumNavRun;
    lastNavigationIntent={at:Date.now(),kind:postId?'post':automatic?'automatic-frontier':'link'};
    const current=()=>run===forumNavRun&&location.pathname===start;
    const arrived=()=>location.pathname.replace(/\/$/,'')===path||(postId&&channelRoute()?.[2]===postId);
    if(arrived()){const id=path.split('/')[4];if(id&&id!=='threads')document.getElementById('message-content-'+id)?.scrollIntoView({block:'center'});return true}
    navigationFallback.hidden=true;
    if(postId){
      // The canvas retains posts after native virtualization unmounts them.
      // Seek a missing native target using the same scroller, not a reload.
      const live=nativePostTarget(postId);
      if(live){interaction('action','Open mounted post');live.click();for(let i=0;i<20&&!arrived()&&current();i++)await navWait(100);if(arrived()){metrics.canvas.softNavigations++;record('navigate','native-post');return true}
        // Already clicked: a missing route is not evidence that the post is unmounted.
        if(current()){metrics.canvas.softNavigationUnavailable++;record('navigate-unavailable','mounted-post-no-route');return false}return arrived()}
      interaction('action','Locate unmounted post');if(inlinePost)inlinePost.status.textContent='Locating post in native list…';
    }else{
      const anchor=[...document.querySelectorAll('#channels a[href]')].find(n=>validDiscordPath(n.getAttribute('href'))===path&&n.getClientRects().length);
      if(anchor){
        // Let React's native handler run, but forbid the anchor's browser default.
        const guard=e=>{if(e.composedPath().includes(anchor))e.preventDefault()};
        document.addEventListener('click',guard);try{anchor.click()}finally{document.removeEventListener('click',guard)}for(let i=0;i<8&&!arrived()&&current();i++)await navWait(100);if(arrived()){metrics.canvas.softNavigations++;record('navigate','native-link');return true}}
    }
    if(!current()||location.pathname!==start)return arrived();
    if(postId&&canvasMode==='posts'){
      const found=await seekForumPost(postId,run);
      if(found){found.click();for(let i=0;i<10&&!arrived()&&current();i++)await navWait(100);if(arrived()){metrics.canvas.softNavigations++;record('navigate','native-post-seek');return true}}
    }
    if(!current()||location.pathname!==start)return arrived();
    metrics.canvas.softNavigationUnavailable++;record('navigate-unavailable',automatic?'automatic':'explicit');
    if(!automatic){noteFallback('navigation','native navigation unavailable','offer open in new tab');navigationFallback.href=location.origin+path;navigationFallback.hidden=false}
    return false;
  }
  function readForumPosts(){
    const route=channelRoute(),list=forumList();if(!route||!list)return [];
    const rows=[],seen=new Set(),parent=forumThreadRoute()?.[2]||route[2],scroller=forumScroller(),origin=scroller?scroller.getBoundingClientRect().top+scroller.clientTop:0;
    const prefix='forum-channel-list-'+parent+'___';
    for(const node of list.querySelectorAll('[data-list-item-id]')){
      const identity=node.getAttribute('data-list-item-id')||'';
      if(!identity.startsWith(prefix))continue;
      const id=identity.slice(prefix.length);
      if(!/^\d{15,22}$/.test(id)||id===parent||seen.has(id))continue;
      // Actual DOM: the focusTarget is empty; its parent owns title and body.
      const wrapper=node.closest('[class*="mainCard_"]')||node.parentElement;
      if(!wrapper||!wrapper.getClientRects().length)continue;
      const heading=wrapper.querySelector('[class*="postTitleText_"],h3');
      if(!heading)continue;
      const clean=heading.cloneNode(true);for(const badge of clean.querySelectorAll('[class*="newBadgeWrapper_"],[class*="newBadge_"]'))badge.remove();
      const title=(clean.textContent||'').trim().slice(0,300);
      if(!title)continue;
      const text=(wrapper.querySelector('[class*="messageFocusBlock_"] [class*="messageContent_"],[class*="messageContent_"]')?.textContent||'').trim().slice(0,6000);
      const author=(wrapper.querySelector('[class*="author_"]')?.textContent||'').trim().slice(0,150);
      const count=(wrapper.querySelector('[class*="messageCountText_"]')?.textContent||'').trim();
      const tags=[...wrapper.querySelectorAll('[class*="tags_"] [class*="pill_"]')].map(n=>n.textContent.trim()).filter(Boolean);
      const media=messageMedia(wrapper);
      const source=markSource('https://discord.com/channels/'+route[1]+'/'+id);
      if(!source)continue;
      const box=wrapper.getBoundingClientRect(),nativeOffset=scroller&&scroller.contains(wrapper)&&box.height>0?{top:Math.max(0,Math.round(scroller.scrollTop+box.top-origin)),width:scroller.clientWidth}:null;
      seen.add(id);rows.push({id,title,text,author,count,tags,media,source,nativeOffset,openURL:'https://discord.com/channels/'+route[1]+'/'+parent+'/threads/'+id});
    }
    return rows;
  }
  function nativeForumIndex(){return !forumThreadRoute()&&!!forumList()}
  function forumPostSignature(x){return JSON.stringify([x.id,x.title,x.text,x.author,x.count,x.tags,x.media.images.map(y=>y.url)])}
  function forumRowsSignature(rows){return routeKey()+'|'+rows.map(forumPostSignature).join('|')}
  function renderForumPosts(rows=mergeForumPosts(readForumPosts())){
    const wanted=new Set(rows.map(x=>x.id)),ordered=[];
    for(const [id,e] of forumCards)if(!wanted.has(id)||e.card.parentNode!==world){e.card.remove();forumCards.delete(id)}
    for(const child of [...world.children])if(!child.dataset.dwForumId||!forumCards.has(child.dataset.dwForumId))child.remove();
    forumRows=rows;forumSignature=forumRowsSignature(rows);
    const cols=5,sx=316,sy=190;messageCols=cols;collapsedSeen=0;
    for(const [i,item] of rows.entries()){
      const sig=forumPostSignature(item),existing=forumCards.get(item.id),left=(10+i%cols*sx)+'px',top=(10+Math.floor(i/cols)*sy)+'px';
      if(existing&&existing.sig===sig){existing.item=item;existing.card.style.left=left;existing.card.style.top=top;ordered.push(existing.card);continue}
      if(existing)existing.card.remove();
      const card=el('div',undefined,world);card.dataset.dwForumId=item.id;card.className='canvas-card forum-card';card.tabIndex=0;card.setAttribute('role','group');card.style.left=left;card.style.top=top;ordered.push(card);forumCards.set(item.id,{card,sig,item});
      card.dataset.density=item.text.length>=400?'3':item.text.length>=150?'2':'1';
      el('div',['Post',item.author,item.count?item.count+' messages':''].filter(Boolean).join(' · '),card).className='canvas-meta';
      el('div',item.title,card).className='forum-title';
      const preview=el('div',undefined,card);preview.className='canvas-preview';preview.dataset.cardUrl=item.source.url;
      if(item.media.images.length){
        const thumb=el('span',undefined,preview);thumb.className='media-thumb';
        const img=el('img',undefined,thumb);img.alt='Post thumbnail';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=item.media.images[0].url;
        img.addEventListener('error',()=>{thumb.textContent='Image · open post'},{once:true});
      }
      if(item.tags.length)el('div',item.tags.join(' · '),preview).className='embed-preview';
      preview.append(document.createTextNode(item.text||'Open post to read discussion'));
      const bar=el('div',undefined,card);bar.className='canvas-markbar';addMarkControls(bar,{source:item.source,text:item.title+'\n'+item.text});
      const overflow=el('span','↓ More',card);overflow.className='card-overflow';overflow.hidden=true;
      const measure=()=>{const max=preview.scrollHeight-preview.clientHeight;overflow.hidden=max<=2||preview.scrollTop>=max-2;preview.dataset.scrollable=max>2?'1':'0'};
      preview.scrollTop=cardScrollOffsets.get(item.source.url)||0;
      preview.addEventListener('scroll',()=>cardScrollOffsets.set(item.source.url,preview.scrollTop),{passive:true});
      preview.addEventListener('scroll',measure,{passive:true});requestAnimationFrame(measure);
      const activate=()=>{if(Date.now()<suppressUntil){interaction('input','Post tap suppressed after drag');return}interaction('input','Tap post');openInlinePost(forumCards.get(item.id)?.item||item).catch(e=>{interaction('action','Post open failed');fail('inline-post',e)})};
      card.addEventListener('click',activate);card.addEventListener('keydown',e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();activate()}});
    }
    let next=world.firstElementChild;for(const card of ordered){if(card!==next)world.insertBefore(card,next);next=card.nextElementSibling}
    canvasSize={w:1584,h:Math.max(194,Math.ceil(rows.length/5)*sy+4)};world.style.width=canvasSize.w+'px';world.style.height=canvasSize.h+'px';
    scheduleCamera();
  }
  // Keep the forum grid in place while Discord opens the selected thread
  // underneath. Read only the matching native message rows; never create a
  // second Discord client, request messages directly or move React-owned DOM.
  function inlineRouteMatches(path,p=inlinePost){
    if(!p)return false;
    const t=forumThreadRoute(path),r=channelRoute(path);
    return !!r&&r[1]===p.guild&&(t?t[2]===p.parent&&t[3]===p.item.id:r[2]===p.item.id);
  }
  function inlineParentMatches(path,p=inlinePost){
    return !!p&&!forumThreadRoute(path)&&effectiveRoute(path)===p.guild+'/'+p.parent;
  }
  function finishInlinePost(p){
    if(inlinePost!==p)return;
    // Consume the known return transition before clearing the inline owner.
    // Otherwise scan() sees an unrelated channel change and rebuilds the grid.
    if(inlineParentMatches(location.pathname,p)&&lastPath!==location.pathname){lastPath=location.pathname;resetComposerIntent('route');record('forum-inline-route','return')}
    inlinePost=null;detail.hidden=true;detail.classList.remove('forum-discussion');navigationFallback.hidden=true;
    const n=forumScroller();if(n&&Number.isFinite(p.scrollTop)&&Math.abs(n.scrollTop-p.scrollTop)>2){interaction('action','Restore native forum position');n.scrollTop=p.scrollTop;record('forum-native-restore')}else interaction('action','Discussion closed');
    scheduleLayout();scheduleScan();scheduleCamera();record('forum-inline-close');
  }
  async function closeInlinePost(){
    const p=inlinePost;if(!p)return false;interaction('input','Close discussion');if(p.closing){interaction('action','Already returning to forum');return false}
    if(inlineParentMatches(location.pathname,p)&&!p.opening){finishInlinePost(p);return true}
    if(p.opening){p.status.textContent='Opening discussion · close when it arrives';interaction('action','Opening discussion; close deferred');return false}
    p.closing=true;p.status.textContent='Returning to forum…';interaction('action','Return to forum');
    const ok=await navigateDiscord('/channels/'+p.guild+'/'+p.parent);
    if(inlinePost!==p)return true;
    p.closing=false;
    if(ok&&inlineParentMatches(location.pathname,p)){finishInlinePost(p);return true}
    p.status.textContent='Could not return automatically. Select the forum channel in the sidebar.';
    return false;
  }
  function updateInlinePost(rows){
    const p=inlinePost;if(!p||p.closing||!inlineRouteMatches(location.pathname,p))return;
    const matching=chronological(rows.filter(x=>x.source.guild===p.guild&&x.source.channel===p.item.id));
    if(!matching.length){if(!p.rows.length)p.status.textContent='Waiting for native discussion…';return}
    const sig=matching.map(x=>[x.source.message,x.text,x.author,x.attachments,x.media?.images?.map(i=>i.url).join(',')].join('|')).join('\n');
    if(sig===p.signature)return;
    p.signature=sig;p.rows=matching;
    const top=detail.scrollTop;p.body.replaceChildren();
    for(const msg of matching){
      const block=el('div',undefined,p.body);block.className='forum-discussion-message';
      const heading=el('div',undefined,block);heading.className='row';
      el('strong',msg.author||'Message',heading).className='grow';
      el('span',msg.timestamp||'',heading).className='muted';
      if(msg.reply)el('p','Reply: '+msg.reply,block).className='muted';
      el('p',msg.text||'(No rendered text)',block);
      for(const embed of msg.media?.embeds||[]){if(embed.title)el('strong',embed.title,block);if(embed.description)el('p',embed.description,block)}
      for(const image of msg.media?.images||[]){const img=el('img',undefined,block);img.className='detail-image';img.alt=image.alt||'Attachment';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=image.url;img.addEventListener('error',()=>img.replaceWith(el('p','Image unavailable · open thread')),{once:true})}
      if(msg.attachments&&!msg.media?.images?.length)el('div','Attachments · open thread to view',block).className='muted';
      addMarkControls(el('div',undefined,block),msg);
    }
    p.status.textContent=matching.length+' loaded messages · open Timeline for more';interaction('action','Discussion open · '+matching.length+' messages');
    detail.scrollTop=top;metrics.canvas.inlinePostMessages=(metrics.canvas.inlinePostMessages||0)+matching.length;
  }
  async function openInlinePost(item){
    if(!canvasOpen||canvasMode!=='posts'){interaction('action','Post tap ignored · not in forum');return}
    if(inlinePost){if(inlinePost.item.id===item.id){await closeInlinePost();return}if(!await closeInlinePost()){interaction('action','Post selection deferred · current discussion busy');return}}
    const r=channelRoute();if(!r||!nativeForumIndex()){interaction('action','Post unavailable · native forum missing');return}
    // Cancel an in-flight forum acquisition, not the retained forum cards.
    if(forumBusy){record('forum-load-interrupted','post selected');forumStatus='Loading paused · post selected'}historyGeneration++;forumBusy=false;stopInertia();prefetchIntent='';interaction('action','Open discussion');
    const p={item,guild:r[1],parent:r[2],scrollTop:forumScroller()?.scrollTop,opening:true,closing:false,signature:'',rows:[]};inlinePost=p;
    detail.replaceChildren();detail.classList.remove('has-media');detail.classList.add('forum-discussion');detail.hidden=false;detail.scrollTop=0;
    const head=el('div',undefined,detail);head.className='forum-discussion-head';
    const actions=el('div',undefined,head);actions.className='row';el('strong',item.title,actions).className='grow';
    btn(actions,'Close',()=>closeInlinePost());btn(actions,'Timeline',async()=>{if(inlineRouteMatches(location.pathname,p))await chooseReadingView('timeline');else p.status.textContent='Thread not loaded. Use its original link.'});
    const original=el('a','Open original',head);original.href=item.openURL;original.target='_blank';original.rel='noopener noreferrer';
    p.status=el('div','Opening discussion…',head);p.status.className='muted';p.status.setAttribute('role','status');
    p.body=el('div',undefined,detail);el('p',item.text||'Waiting for native discussion…',p.body);
    metrics.canvas.inlinePostOpens=(metrics.canvas.inlinePostOpens||0)+1;scheduleCamera();record('forum-inline-open');
    const ok=await navigateDiscord(item.openURL,{postId:item.id});
    if(inlinePost!==p)return;
    p.opening=false;
    if(ok&&inlineRouteMatches(location.pathname,p)){updateInlinePost(visibleRows(true));scheduleScan()}
    else if(!inlineRouteMatches(location.pathname,p)){interaction('action','Post open failed');p.status.textContent='Native post did not open. Use Open original or close.';noteFallback('forum inline','native thread unavailable','original link')}
  }
  function mergePostWindows(old,window,limit=300){
    const out=[...old],index=new Map(out.map((x,i)=>[x.id,i]));
    for(let j=0;j<window.length;j++){
      const p=window[j],i=index.get(p.id);if(i!==undefined){out[i]=p.nativeOffset?p:{...p,nativeOffset:out[i].nativeOffset};continue}
      if(out.length>=limit)continue;
      const next=window.slice(j+1).find(x=>index.has(x.id)),at=next?index.get(next.id):out.length;
      out.splice(at,0,p);index.clear();out.forEach((x,k)=>index.set(x.id,k));
    }
    return out;
  }
  function mergeForumPosts(rows){
    const key=routeKey(),old=forumCache.get(key)||[],merged=mergePostWindows(old,rows);
    forumCache.set(key,merged);return merged;
  }
  function forumScroller(){
    const list=forumList();if(!list)return null;
    // Captured native forum list is itself the scroller (list_BkGrJJ).
    if(list.clientHeight>0&&/auto|scroll|overlay/.test(getComputedStyle(list).overflowY))return list;
    for(let n=list.parentElement;n&&n!==document.body;n=n.parentElement){if(/auto|scroll|overlay/.test(getComputedStyle(n).overflowY)&&n.clientHeight>0&&n.scrollHeight>n.clientHeight+2)return n}return null;
  }
  function syncForumWindow(live=readForumPosts()){
    const rows=mergeForumPosts(live);
    if(forumSignature!==forumRowsSignature(rows)&&!inlinePost){
      if(pointers.size||Date.now()<forumTapUntil){
        // Preserve the pressed element until Safari has delivered its click.
        if(!pointers.size&&!forumRenderTimer)forumRenderTimer=setTimeout(()=>{forumRenderTimer=0;if(canvasOpen&&canvasMode==='posts'&&!inlinePost)syncForumWindow()},Math.max(10,forumTapUntil-Date.now()+10));
      }else{renderForumPosts(rows);constrainCamera();scheduleCamera()}
    }return rows;
  }
  async function loadForumMore(target=30){
    if(inlinePost||forumBusy||!canvasOpen||canvasMode!=='posts'||forumRows.length>=300||Date.now()-forumLastLoad<600)return;
    forumBusy=true;forumLastLoad=Date.now();const route=routeKey(),gen=historyGeneration,initial=forumCache.get(route)?.length??forumRows.length;
    const acquired=()=>forumCache.get(route)?.length??forumRows.length;
    const active=()=>gen===historyGeneration&&canvasOpen&&canvasMode==='posts'&&routeKey()===route;
    const trace=forumTrace={initial,target,steps:[],events:0,stop:'running',added:0};
    const listener=e=>{if(e.target===forumScroller())trace.events++};
    document.addEventListener('scroll',listener,true);
    const deadline=performance.now()+20000;let stagnantAt=null,rearmed=false;
    forumStatus='Loading posts…';interaction('action','Load more posts · native list');scheduleCamera();metrics.canvas.forumBatches++;
    try{
      for(let i=0;i<80&&active()&&performance.now()<deadline&&acquired()-initial<target&&acquired()<300;i++){
        if(pointers.size){await navWait(100);continue}
        const n=forumScroller();if(!n){trace.stop='scroller-unavailable';break}
        const before=n.scrollTop,height=n.scrollHeight,count=acquired(),max=Math.max(0,height-n.clientHeight);
        // A previous attempt may already be at the native edge. Re-arm once.
        let to=Math.min(max,before+Math.max(60,n.clientHeight*.65));
        if(max>4&&max-before<2&&!rearmed){to=Math.max(0,max-Math.max(60,n.clientHeight*.8));rearmed=true}
        // At a stationary edge, wait for a new post window instead of
        // repeatedly assigning the identical scrollTop and scraping.
        const stationary=Math.abs(to-before)<2;
        if(!stationary)n.scrollTop=to;
        const wait=stationary?Math.min(4000,deadline-performance.now(),stagnantAt===null?4000:Math.max(0,4000-(performance.now()-stagnantAt))):250;
        const wake=await waitForNativeChange(n,wait,'[data-list-item-id^="forum-channel-list-"],[class*="loadingPlaceholder_"],[class*="skeleton_"],[role="progressbar"]');
        if(!active())return;
        const live=readForumPosts(),merged=syncForumWindow(live);
        const next=forumScroller(),after=next?.scrollTop??null,newHeight=next?.scrollHeight??null;
        const added=merged.length-count;
        boundedPush(trace.steps,{before,to,after,height,newHeight,client:n.clientHeight,added,live:live.length,events:trace.events,wake},30);
        if(stationary&&!added&&newHeight===height&&Math.abs((after??before)-before)<2&&wake==='deadline'){trace.stop='no-new-window';break}
        if(added||Math.abs((after??before)-before)>2||newHeight!==height){stagnantAt=null;continue}
        if(stagnantAt===null)stagnantAt=performance.now();
        if(performance.now()-stagnantAt>=4000){trace.stop='no-new-window';break}
      }
      if(active()){
        const added=acquired()-initial;trace.added=added;metrics.canvas.forumAdded+=added;
        if(trace.stop==='running')trace.stop=added>=target?'target':acquired()>=300?'session-limit':'budget';
        interaction('action','Posts loaded · +'+added+' · '+trace.stop);
        forumStatus=(added?'+'+added+' posts · ':'')+(acquired()>=300?'300-post session limit':trace.stop==='target'?'Swipe down for more':trace.stop==='scroller-unavailable'?'Native forum scroller unavailable':'More posts to retry');
      }
    }catch(e){if(active()){trace.stop='error';forumStatus='Forum load failed · More posts to retry';fail('forum-history',e)}}
    finally{document.removeEventListener('scroll',listener,true);if(active()){forumBusy=false;scheduleCamera()}else trace.stop='cancelled'}
  }
  async function seekForumPost(id,run){
    const route=routeKey(),gen=historyGeneration,active=()=>run===forumNavRun&&gen===historyGeneration&&canvasOpen&&canvasMode==='posts'&&routeKey()===route;
    // Avoid fighting an active native scan. Wait briefly, then let its
    // bounded operation finish before seeking.
    for(let i=0;i<20&&forumBusy&&active();i++)await navWait(200);
    if(!active()||forumBusy)return null;
    forumBusy=true;
    try{
      // One previously observed position is a hint, not an identity. Jump
      // only inside the loaded list at the same width; validate the exact ID.
      const n=forumScroller(),hint=forumCache.get(route)?.find(p=>p.id===id)?.nativeOffset;
      if(n&&hint&&Math.abs(n.clientWidth-hint.width)<=8&&hint.top<=n.scrollHeight-n.clientHeight+ n.clientHeight){
        const to=Math.max(0,Math.min(n.scrollHeight-n.clientHeight,hint.top-n.clientHeight*.25));
        interaction('action','Jump to remembered post position');n.scrollTop=to;metrics.canvas.forumPositionJumps=(metrics.canvas.forumPositionJumps||0)+1;
        await waitForNativeChange(n,250,'[data-list-item-id^="forum-channel-list-"]');if(!active())return null;
        const hit=nativePostTarget(id);if(hit){metrics.canvas.forumPositionHits=(metrics.canvas.forumPositionHits||0)+1;return hit}
      }
      noteFallback('forum navigation',hint?'remembered position did not expose post':'post position unavailable','scroll to locate post');
      for(let i=0;i<60&&active();i++){
      const target=nativePostTarget(id);if(target)return target;
      const n=forumScroller();if(!n)break;
      const cached=forumCache.get(route)||[],wanted=cached.findIndex(p=>p.id===id),live=readForumPosts(),first=cached.findIndex(p=>p.id===live[0]?.id);
      const before=n.scrollTop,dir=wanted>=0&&first>=0&&wanted<first?-1:1;
      interaction('action','Seek post · native list');n.scrollTop=Math.max(0,Math.min(n.scrollHeight-n.clientHeight,before+dir*Math.max(80,n.clientHeight*.75)));
      await navWait(180);if(!active())return null;syncForumWindow();
      if(Math.abs(n.scrollTop-before)<2&&!nativePostTarget(id))break;
    }return nativePostTarget(id)}finally{if(active())forumBusy=false}
  }
  function restoreReading(){
    if(!focus||readingView==='timeline'||!channelRoute()){closeCanvas();updateViewButtons();return}
    if(nativeForumIndex()){if(readForumPosts().length){if(!canvasOpen||canvasMode!=='posts')openCanvas('posts')}else{closeCanvas();updateViewButtons()}return}
    if(canvasOpen&&canvasMode==='messages')return;
    openCanvas('messages');
  }
  async function chooseReadingView(view){
    readingView=view;closeCanvas();restoreReading();updateViewButtons();await write('dw-reading-view',readingView);record('reading-view',readingView);
  }
  function edgeIntent(y,dy,height,extent){
    const center=(height-extent)/2,top=extent<=height?center:0,bottom=extent<=height?center:height-extent;
    if(dy>0&&y+dy>top)return {dir:'older',travel:Math.min(dy,y+dy-top)};
    if(dy<0&&y+dy<bottom)return {dir:'newer',travel:Math.min(-dy,bottom-y-dy)};
    return {dir:'',travel:0};
  }
  function trackHistoryEdge(dy){
    if(!canvasOpen||!['messages','posts'].includes(canvasMode)||!dy){edgeTravel=0;edgeDirection='';prefetchIntent='';return}
    if(Math.abs(dy)>=1)prefetchIntent=dy>0?'older':'newer';
    const {dir,travel}=edgeIntent(camera.y,dy,canvasView.clientHeight,canvasSize.h*camera.z);
    if(!dir){edgeTravel=0;edgeDirection='';return}
    if(dir!==edgeDirection){edgeDirection=dir;edgeTravel=0}
    edgeTravel+=travel;
  }
  function consumeHistoryEdge(){
    if(edgeTravel<=65||!edgeDirection)return false;
    const dir=edgeDirection;edgeTravel=0;edgeDirection='';prefetchIntent='';
    if(canvasMode==='posts'){if(dir==='newer'&&!inlinePost&&!forumBusy){loadForumMore(30);return true}return false}
    if(dir==='newer'&&collapsedSeen){showPreviouslySeen=true;renderCanvas();constrainCamera();scheduleCamera();return true}
    if(historyBusy){if(dir!==lastHistoryDirection){queuedHistoryDirection=dir;historyHandoff=true;metrics.canvas.historyDirectionHandoffs++}return false}
    loadHistory(dir);return true;
  }
  function nearHistoryEdge(dir,y,extent,height,lead=1.5){
    if(!height||extent<=height)return false;
    const distance=dir==='older'?-y:y-(height-extent);
    return distance<=height*lead;
  }
  function maybePrefetchHistory(){
    const dir=prefetchIntent;prefetchIntent='';
    if(lateHistory&&performance.now()>lateHistory.until)lateHistory=null;
    if(!dir||!canvasOpen||canvasMode!=='messages'||historyBusy||lateHistory||!canvasRows.length||!detail.hidden||!noteEditor.hidden||pinch||historyEnds[dir]||historyStalls[dir]||canvasRows.length>=HISTORY_LIMIT)return;
    // A real pan toward an edge authorizes at most one speculative batch
    // per distinct frontier. Never chain loads while the user is stationary.
    if(dir==='newer'&&collapsedSeen)return;
    if(!nearHistoryEdge(dir,camera.y,canvasSize.h*camera.z,canvasView.clientHeight,4))return;
    if(dir===lastHistoryDirection&&Date.now()-lastHistoryAt<600)return;
    const id=(dir==='older'?canvasRows[0]:canvasRows.at(-1)).source.message,key=routeKey()+'/'+id;
    if(prefetchFrontiers[dir]===key)return;
    prefetchFrontiers[dir]=key;metrics.canvas.historyPrefetches++;
    loadHistory(dir,HISTORY_BATCH,'prefetch');
  }
  function nativeScrollCandidates(){
    const list=document.querySelector('[data-list-id="chat-messages"]'),out=[];
    for(let n=list?.parentElement;n&&n!==document.body;n=n.parentElement){
      if(/auto|scroll|overlay/.test(getComputedStyle(n).overflowY)&&n.clientHeight>0)out.push(n);
    }
    return out;
  }
  function nativeScroller(){
    const candidates=nativeScrollCandidates();
    return candidates.find(n=>n.scrollHeight>n.clientHeight+2)||candidates[0]||null;
  }
  function scrollIdentity(n){
    if(!n)return null;
    if(!scrollIdentities.has(n))scrollIdentities.set(n,++scrollIdentityCounter);
    return scrollIdentities.get(n);
  }
  function scrollSnapshot(n){
    if(!n)return null;
    return {instance:scrollIdentity(n),classes:[...n.classList].filter(x=>/^(?:scroller|messagesWrapper|chatContent|scrollable|content)_/.test(x)).slice(0,8),top:Math.round(n.scrollTop),height:n.clientHeight,scrollHeight:n.scrollHeight,overflow:getComputedStyle(n).overflowY,connected:n.isConnected};
  }
  function boundedPush(list,value,max){list.push(value);if(list.length>max)list.shift()}
  document.addEventListener('scroll',e=>{
    const target=e.target;if(!target||target!==nativeScroller())return;
    metrics.canvas.nativeScrollEvents++;
    const at=performance.now(),trace=historyTrace;
    if(trace&&trace.channel===channelRoute()?.[2]&&historyBusy){
      trace.scrollEvents=(trace.scrollEvents||0)+1;
      boundedPush(trace.scrollSamples,{elapsed:Math.round(at-trace.started),instance:scrollIdentity(target),top:Math.round(target.scrollTop)},24);
    }
    if(at-lastNativeScrollAt>=120){
      lastNativeScrollAt=at;
      boundedPush(nativeScrollEvidence,{at:Math.round(at),view:canvasOpen?canvasMode:'timeline',driver:historyBusy,instance:scrollIdentity(target),top:Math.round(target.scrollTop),height:target.clientHeight,scrollHeight:target.scrollHeight,afterInput:lastTrustedActivity?Math.round(at-lastTrustedActivity.at):null},28);
    }
  },{capture:true,passive:true});
  function observeNativeWindow(rows){
    const ordered=chronological(rows),route=routeKey(),key=route+'|'+ordered.map(p=>p.source.message).join(',');
    if(key===lastNativeWindow)return;lastNativeWindow=key;
    const n=nativeScroller();
    metrics.canvas.historyWindowChanges++;
    boundedPush(nativeWindowEvidence,{at:Math.round(performance.now()),view:canvasOpen?canvasMode:'timeline',driver:historyBusy,range:historyRange(rows),scroll:scrollSnapshot(n),busy:nativeHistoryState(n).busy},24);
  }
  // Jump across the contiguous run of rows already mounted around the
  // viewport. Never leap over an unmounted gap in the virtualized list.
  function mountedScrollTarget(n,dir){
    const list=document.querySelector('[data-list-id="chat-messages"]');
    if(!list||!n.contains(list))return null;
    const top=n.scrollTop,height=n.clientHeight,max=Math.max(0,n.scrollHeight-height);
    const box=n.getBoundingClientRect(),origin=box.top+n.clientTop;
    const spans=[];
    for(const row of list.children){
      if(!row.matches(PACKET_ROW))continue;
      const r=row.getBoundingClientRect();if(r.height<=0)continue;
      spans.push([top+r.top-origin,top+r.bottom-origin]);
    }
    spans.sort((a,b)=>a[0]-b[0]);
    const runs=[];
    for(const span of spans){
      const tail=runs.at(-1);
      if(tail&&span[0]-tail[1]<=48)tail[1]=Math.max(tail[1],span[1]);else runs.push(span);
    }
    const run=runs.find(([a,b])=>b>top&&a<top+height);
    if(!run)return null;
    const target=Math.max(0,Math.min(max,dir==='older'?run[0]:run[1]-height));
    return (dir==='older'?top-target:target-top)>Math.max(60,height*.8)?target:null;
  }
  // Wait for a relevant native list mutation, not an arbitrary UI animation.
  // The timer is a bounded observation deadline, not a repeated scrape.
  const HISTORY_SIGNAL=PACKET_ROW+', [class*="loadingMore_"],[class*="loadingPlaceholder_"],[class*="skeleton_"],[role="progressbar"],[aria-busy="true"],[data-list-id="chat-messages"]';
  function waitForNativeChange(root,ms,selector=HISTORY_SIGNAL){
    if(ms<=0)return Promise.resolve('deadline');
    if(!root)return new Promise(resolve=>setTimeout(()=>resolve('deadline'),ms));
    return new Promise(resolve=>{
      let timer;
      const finish=reason=>{observer.disconnect();clearTimeout(timer);resolve(reason)};
      const relevant=n=>n.nodeType===1&&(n.matches(selector)||!!n.querySelector(selector));
      const observer=new MutationObserver(records=>{
        if(records.some(m=>m.type==='attributes'||[...m.addedNodes,...m.removedNodes].some(relevant)))finish('mutation');
      });
      observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-busy']});
      timer=setTimeout(()=>finish('deadline'),ms);
    });
  }
  function nextNativeScroll(top,max,height,dir){
    const step=Math.max(60,Math.round(height*.8));
    return Math.max(0,Math.min(max,top+(dir==='older'?-step:step)));
  }
  // Discord's scroll manager restores a logical anchor after pagination.
  // A mutation is not a settlement signal: wait until geometry is stable
  // across samples, or native loading/route cancellation intervenes.
  async function settleNativeScroll(active,deadline){
    const end=Math.min(deadline,performance.now()+650);
    let prev=null,stable=0;
    do{
      await new Promise(resolve=>setTimeout(resolve,70));
      if(!active())return null;
      const current=nativeScroller();
      if(!current)return null;
      if(nativeHistoryState(current).busy)return current;
      const next=[current,current.scrollTop,current.scrollHeight,current.clientHeight];
      stable=prev&&next[0]===prev[0]&&next.slice(1).every((v,i)=>Math.abs(v-prev[i+1])<2)?stable+1:0;
      prev=next;
      if(stable>=2)return current;
    }while(performance.now()<end);
    return nativeScroller();
  }
  // Native ir.getOffsetToTriggerLoading: topPlaceholderHeight + 500
  // (or -18 when unread); bottom: max - bottomPlaceholderHeight - 500.
  // First/last mounted row bounds conservatively enclose neither spacer.
  // A position strictly inside both bounds is outside both trigger regions,
  // even if some messages have been virtualized away.
  function neutralHistoryPosition(n,dir){
    const list=document.querySelector('[data-list-id="chat-messages"]');
    if(!list||!n.contains(list))return null;
    const top=n.scrollTop,height=n.clientHeight,max=Math.max(0,n.scrollHeight-height);
    const origin=n.getBoundingClientRect().top+n.clientTop;
    let first=Infinity,last=-Infinity;
    for(const row of list.children){
      if(!row.matches(PACKET_ROW))continue;
      const rect=row.getBoundingClientRect();if(rect.height<=0)continue;
      first=Math.min(first,top+rect.top-origin);last=Math.max(last,top+rect.bottom-origin);
    }
    const lo=Math.max(0,Math.ceil(first+502)),hi=Math.min(max,Math.floor(last-height-502));
    if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<4)return null;
    // Nearest neutral position in the requested direction, with a genuine
    // change from the current position. Keep the excursion small.
    let target=dir==='older'?lo:hi;
    if(Math.abs(target-top)<3)target=dir==='older'?Math.min(hi,lo+16):Math.max(lo,hi-16);
    return {lo,hi,target,first:Math.round(first),last:Math.round(last)};
  }
  async function driveNativeHistory(dir,active,trace,deadline=Infinity,rearm=false,earlyProbe=true){
    // Move in overlapping viewport-sized steps rather than skipping an entire
    // virtualized list. Stop on evidence of progress or native loading.
    let n=nativeScroller();if(!n)return 'scroller-missing';
    if(nativeHistoryState(n).busy)return 'already-loading';
    let max=Math.max(0,n.scrollHeight-n.clientHeight),edge=dir==='older'?0:max;
    if((rearm||Math.abs(n.scrollTop-edge)<2)&&max>4){
      const neutral=neutralHistoryPosition(n,dir),before=scrollSnapshot(n),events=trace.scrollEvents||0;
      if(neutral){
        // The native handler clears its pause only on a changed position
        // outside the trigger regions. Observe the actual result before
        // proceeding toward the edge.
        n.scrollTop=neutral.target;metrics.canvas.historyRearms++;trace.rearmed=true;
        const settled=await settleNativeScroll(active,deadline);if(!active())return 'cancelled';
        const rows=visibleRows(true);rememberWindow(rows);
        const after=scrollSnapshot(settled),current=settled&&neutralHistoryPosition(settled,dir);
        const outside=!!current&&after.top>=current.lo&&after.top<=current.hi;
        const eventCount=(trace.scrollEvents||0)-events;
        const confirmed=outside&&eventCount>0&&Math.abs(after.top-before.top)>=2;
        boundedPush(trace.driverSteps,{kind:'neutral-rearm',before,after,neutral,current,outside,eventCount,confirmed,range:historyRange(rows)},14);
        if(confirmed)metrics.canvas.historyNeutralRearms=(metrics.canvas.historyNeutralRearms||0)+1;
        if(nativeHistoryState(nativeScroller()).busy)return 'loading-after-rearm';
        if(!confirmed&&rearm)return 'neutral-rearm-unconfirmed';
      }else if(rearm){
        // Short or virtualized windows may not expose a demonstrably neutral
        // region. Native user input is the other explicit release condition.
        // Do not pretend an arbitrary displacement clears the pause.
        boundedPush(trace.driverSteps,{kind:'neutral-unavailable',before},14);
        return 'neutral-unavailable';
      }
    }
    let movement=0;
    for(let i=0;i<10;i++){
      if(!active())return 'cancelled';
      if(performance.now()>=deadline)return 'time-budget';
      n=nativeScroller();if(!n)return 'scroller-missing';
      if(nativeHistoryState(n).busy)return 'native-loading';
      max=Math.max(0,n.scrollHeight-n.clientHeight);edge=dir==='older'?0:max;
      if(Math.abs(n.scrollTop-edge)<2)return 'edge-reached';
      const before=scrollSnapshot(n),events=trace.scrollEvents||0;
      const mounted=mountedScrollTarget(n,dir),target=mounted??nextNativeScroll(n.scrollTop,max,n.clientHeight,dir);
      if(mounted!==null)metrics.canvas.mountedJumps=(metrics.canvas.mountedJumps||0)+1;
      n.scrollTop=target;metrics.canvas.historyDriverSteps++;
      const settled=await settleNativeScroll(active,deadline);if(!active())return 'cancelled';
      const rows=visibleRows(true);rememberWindow(rows);
      const current=settled||nativeScroller(),after=scrollSnapshot(current),range=historyRange(rows);
      if(current===n)movement+=Math.max(0,dir==='older'?before.top-after.top:after.top-before.top);
      boundedPush(trace.driverSteps,{kind:mounted!==null?'mounted-jump':'step',target:Math.round(target),before,after,events:(trace.scrollEvents||0)-events,range,busy:nativeHistoryState(current).busy},14);
      const candidates=historyCandidates([...historyObserved.values()],dir);
      if(candidates.older.length+candidates.gap.length+candidates.newer.length){metrics.canvas.historyDriverProgress++;return 'new-window'}
      if(nativeHistoryState(current).busy)return 'native-loading';
      // The live trace repeatedly traversed the same mounted records from
      // 1222 to 0 in 118px steps before a successful neutral rearm. Probe
      // once beyond the mounted frontier, then rearm early if idle.
      // Do not shorten observation after the rearm itself.
      const neutral=earlyProbe&&!rearm&&current===n&&neutralHistoryPosition(current,dir);
      if(neutral&&after&&after.scrollHeight===before.scrollHeight&&(dir==='older'?after.top<=neutral.first-18:after.top+after.height>=neutral.last+18)){
        metrics.canvas.historyEarlyProbes=(metrics.canvas.historyEarlyProbes||0)+1;
        return 'trigger-probe-idle';
      }
      const liveEdge=current?dir==='older'?0:Math.max(0,current.scrollHeight-current.clientHeight):null;
      if(current&&Math.abs(current.scrollTop-liveEdge)<2)return 'edge-reached';
      if(current===n&&Math.abs(n.scrollTop-before.top)<2&&Math.abs(target-before.top)>2&&Math.abs(after.scrollHeight-before.scrollHeight)<2)return 'scroll-not-moving';
    }
    return movement>2?'traversing':'step-budget';
  }
  function historyCandidates(rows,dir){
    if(!canvasRows.length)return {older:[],gap:[],newer:[]};
    const ids=new Set(canvasRows.map(p=>p.source.url)),ordered=chronological(canvasRows);
    const lo=BigInt(ordered[0].source.message),hi=BigInt(ordered.at(-1).source.message),scope=ordered[0].source;
    const out={older:[],gap:[],newer:[]};
    for(const p of chronological(rows)){
      if(p.source.guild!==scope.guild||p.source.channel!==scope.channel||ids.has(p.source.url))continue;
      ids.add(p.source.url);const id=BigInt(p.source.message);
      if(id<lo){if(dir!=='newer')out.older.push(p)}
      else if(id>hi){if(dir!=='older')out.newer.push(p)}
      else out.gap.push(p);
    }
    return out;
  }
  function viewportAnchor(){
    const cx=(canvasView.clientWidth/2-camera.x)/camera.z,cy=(canvasView.clientHeight/2-camera.y)/camera.z;
    let best=null;
    for(let i=0;i<canvasSlots.length-collapsedSeen;i++){
      const p=canvasSlots[i];if(!p)continue;
      const x=(i%messageCols)*316,y=Math.floor(i/messageCols)*190;
      const d=Math.hypot(x+160-cx,y+97-cy);
      if(!best||d<best.d)best={url:p.source.url,x,y,d};
    }
    return best;
  }
  function integrateHistory(rows,dir,limit=HISTORY_LIMIT){
    const room=Math.min(limit,HISTORY_LIMIT-canvasRows.length);if(room<=0)return 0;
    const {older,gap,newer}=historyCandidates(rows,dir);
    // Prefer unseen messages on the requested edge, then fill internal holes.
    const old=older.slice(-room),recent=newer.slice(0,room-old.length),middle=gap.slice(0,room-old.length-recent.length);
    const n=old.length+recent.length+middle.length;if(!n)return 0;
    // Newer history belongs after the seen suffix: show it before reflowing.
    if(recent.length&&collapsedSeen)showPreviouslySeen=true;
    const readingAnchor=viewportAnchor(),beforeCamera={...camera},beforeVisible=canvasSlots.length-collapsedSeen;
    if(middle.length){
      // Internal gaps require a compact reflow. Preserve the card closest to
      // the reading viewport, rather than jumping to an unrelated date.
      const anchor=readingAnchor;
      canvasRows=chronological([...canvasRows,...old,...middle,...recent]);canvasSlots=[...canvasRows];
      if(anchor){const i=canvasSlots.findIndex(p=>p?.source.url===anchor.url);if(i>=0){camera.x+=(anchor.x-(i%messageCols)*316)*camera.z;camera.y+=(anchor.y-Math.floor(i/messageCols)*190)*camera.z}}
      metrics.canvas.historyGapFilled+=middle.length;
    }else{
      if(old.length){const blanks=(messageCols-old.length%messageCols)%messageCols;canvasSlots=[...old,...Array(blanks).fill(null),...canvasSlots];camera.y-=Math.ceil(old.length/messageCols)*190*camera.z}
      if(recent.length)canvasSlots.push(...recent);
      canvasRows=chronological([...canvasRows,...old,...recent]);
    }
    if(old.length)historyEnds.older=false;if(recent.length)historyEnds.newer=false;
    renderCanvas();constrainCamera();
    if(readingAnchor){const i=canvasSlots.findIndex(p=>p?.source.url===readingAnchor.url);if(i>=0&&i<canvasSlots.length-collapsedSeen){const dx=camera.x+(i%messageCols)*316*camera.z-(beforeCamera.x+readingAnchor.x*beforeCamera.z),dy=camera.y+Math.floor(i/messageCols)*190*camera.z-(beforeCamera.y+readingAnchor.y*beforeCamera.z);const drift=Math.round(Math.hypot(dx,dy));metrics.canvas.maxHistoryAnchorDrift=Math.max(metrics.canvas.maxHistoryAnchorDrift||0,drift);if(drift>3)record('history-anchor-drift',JSON.stringify({dx:Math.round(dx),dy:Math.round(dy),added:n,middle:middle.length,beforeVisible,afterVisible:canvasSlots.length-collapsedSeen}))}else{metrics.canvas.historyAnchorLost=(metrics.canvas.historyAnchorLost||0)+1;record('history-anchor-lost',String(n))}}
    scheduleCamera();return n;
  }
  function dateRange(rows){
    if(!rows.length)return {first:null,last:null};
    const ordered=chronological(rows),day=p=>new Date(Number(BigInt(p.source.message)>>22n)+1420070400000).toISOString();
    return {first:day(ordered[0]),last:day(ordered.at(-1))};
  }
  function historyRange(rows){
    const groups=historyCandidates(rows,'both');
    return {recognized:rows.length,unseen:groups.older.length+groups.gap.length+groups.newer.length,older:groups.older.length,gaps:groups.gap.length,newer:groups.newer.length,...dateRange(rows)};
  }
  // Read-only observation: record resource timings, never request URLs,
  // headers, response bodies, credentials or conversation text.
  function historyResource(entry,channel){
    try{
      const u=new URL(entry.name);
      const m=u.pathname.match(/^\/api(?:\/v\d+)?\/channels\/(\d+)\/messages\/?$/);
      if(u.origin!==location.origin||!m||m[1]!==channel)return null;
      const direction=u.searchParams.has('before')?'older':u.searchParams.has('after')?'newer':u.searchParams.has('around')?'around':'initial';
      return {direction,limit:Number(u.searchParams.get('limit'))||null,start:Math.round(entry.startTime),end:Math.round(entry.responseEnd),duration:Math.round(entry.duration),status:Number(entry.responseStatus)||null};
    }catch{return null}
  }
  function nativeHistoryState(scroller){
    const root=scroller||document.querySelector('[class*="messagesWrapper_"]');
    if(!root)return {busy:false,placeholderCount:0,ariaBusy:false,olderView:false};
    const placeholders=root.querySelectorAll('[class*="loadingMore_"],[class*="loadingPlaceholder_"],[class*="placeholder_"],[class*="skeleton_"],[role="progressbar"]');
    let placeholderCount=0;
    for(const n of placeholders)if(!n.closest('li[id^="chat-messages-"]')&&n.getClientRects().length)placeholderCount++;
    const ariaBusy=root.getAttribute('aria-busy')==='true'||!!root.querySelector('[aria-busy="true"]');
    return {busy:ariaBusy||placeholderCount>0,placeholderCount,ariaBusy,olderView:!!document.querySelector('[class*="jumpToPresentBar_"]')};
  }
  function traceHistoryResources(trace){
    const channel=trace.channel;
    const entries=performance.getEntriesByType?.('resource')||[];
    const found=entries.filter(e=>e.responseEnd>=trace.started).map(e=>historyResource(e,channel)).filter(Boolean).slice(-24);
    metrics.canvas.historyResourceCompletions+=Math.max(0,found.length-(trace.resources?.length||0));trace.resources=found;
  }
  function summarizeHistoryTrace(trace){
    if(!trace)return;
    traceHistoryResources(trace);
    const {channel,...safe}=trace;
    return safe;
  }
  function observeHistoryActivity(e){
    if(!e.isTrusted)return;
    const target=e.composedPath?.()[0]||e.target;
    const surface=target?.closest?.('[data-list-id="chat-messages"],[class*="messagesWrapper_"]')?'native-history':target?.closest?.('.canvas-view')?'canvas':target?.closest?.('#channels,nav[aria-label="Servers sidebar"],.server-card')?'navigation':'other';
    lastTrustedActivity={at:Math.round(performance.now()),type:e.type,surface};
    const trace=historyTrace;
    if(trace&&trace.channel===channelRoute()?.[2]&&performance.now()-trace.started<45000){
      const list=trace.activity;
      if(list&&list.length<30)list.push({...lastTrustedActivity,elapsed:Math.round(performance.now()-trace.started)});
    }
  }
  window.addEventListener('pointerdown',observeHistoryActivity,true);
  window.addEventListener('touchstart',observeHistoryActivity,{capture:true,passive:true});
  window.addEventListener('wheel',observeHistoryActivity,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(historyTrace&&historyTrace.activity?.length<30)historyTrace.activity.push({type:'visibility',state:document.visibilityState,elapsed:Math.round(performance.now()-historyTrace.started)})});
  // Keep accepting data from the already initiated operation, without issuing
  // another scroll or request. Native React may complete after our wait window.
  function collectLateHistory(rows){
    const pending=lateHistory;
    if(!pending||historyBusy||!canvasOpen||canvasMode!=='messages')return;
    if(pending.generation!==historyGeneration||pending.route!==routeKey()||performance.now()>pending.until){lateHistory=null;return}
    const n=integrateHistory(rows,pending.dir,pending.remaining??HISTORY_BATCH);
    if(n){
      lateHistory=null;metrics.canvas.historyLateAdded+=n;metrics.canvas.historyAdded+=n;historyStalls[pending.dir]=0;
      const total=(pending.added||0)+n;
      historyStatus='+'+total+' '+pending.dir+' messages (including late arrival)';
      if(historyTrace){historyTrace.late={added:n,elapsed:Math.round(performance.now()-historyTrace.started),activity:lastTrustedActivity,range:dateRange(canvasRows)};if(historyTrace.batch)historyTrace.batch.totalWithLate=total;traceHistoryResources(historyTrace)}
      record('history-late',pending.dir+':'+n);scheduleCamera();
    }
  }
  function nativeStartMarker(scroller){
    const root=scroller||document.querySelector('[data-list-id="chat-messages"]');if(!root)return false;
    // The captured Discord welcome screen uses channelId-channelId, not a
    // message snowflake; its subtitle is outside the heading selector below.
    const channel=channelRoute()?.[2],marker=channel&&document.getElementById('chat-messages-'+channel+'-'+channel);
    if(marker&&marker.tagName!=='LI'&&marker.parentElement?.matches('[data-list-id="chat-messages"]')&&root.contains(marker)&&marker.getClientRects().length&&/This is the beginning of (?:this|the) (?:server|channel)\b/i.test(marker.textContent||''))return true;
    // Require actual native beginning-of-channel language outside message rows.
    // A zero scrollTop or an empty retrieval is not a terminal-history signal.
    for(const n of root.querySelectorAll('h1,h2,h3,[class*="beginning_"],[class*="channelStart_"],[class*="welcomeMessage_"],[class*="welcomeContainer_"],[class*="description_"]')){
      if(n.closest('li[id^="chat-messages-"]')||!n.getClientRects().length)continue;
      if(/(?:this is|you.re at) the (?:start|beginning) of (?:the |this |#)/i.test(n.textContent||''))return true;
    }
    return false;
  }
  function confirmBeginning(rows){
    if(!canvasOpen||canvasMode!=='messages'||!rows.length||!canvasRows.length)return false;
    if(historyEnds.older)return true;
    const native=nativeScroller();if(nativeHistoryState(native).busy||!nativeStartMarker(native))return false;
    const nativeFirst=chronological(rows)[0].source,canvasFirst=chronological(canvasRows)[0].source;
    if(nativeFirst.channel!==canvasFirst.channel||nativeFirst.message!==canvasFirst.message)return false;
    historyEnds.older=true;historyStalls.older=0;metrics.canvas.historyEndConfirmed++;record('history-end','older');scheduleCamera();return true;
  }
  // The DOM cannot expose hasMoreAfter directly. A settled native bottom,
  // matching latest message and no older-view bar jointly support an
  // observed present, not an irreversible assertion about future messages.
  function atObservedPresent(rows,native=nativeScroller()){
    if(!native||!rows.length||!canvasRows.length)return false;
    const state=nativeHistoryState(native);
    if(state.busy||state.olderView||Math.abs(native.scrollHeight-native.clientHeight-native.scrollTop)>2)return false;
    const last=chronological(rows).at(-1).source,frontier=canvasRows.at(-1).source;
    return last.channel===frontier.channel&&last.message===frontier.message;
  }
  async function loadHistory(dir,target=HISTORY_BATCH,trigger='gesture'){
    if(!canvasOpen||canvasMode!=='messages'||historyBusy||!canvasRows.length||(dir===lastHistoryDirection&&Date.now()-lastHistoryAt<600))return;
    if(historyEnds[dir]){historyStatus=dir==='older'?'Beginning of channel':'End of channel';scheduleCamera();return}
    if(canvasRows.length>=HISTORY_LIMIT){historyStatus='1200-message session limit';scheduleCamera();metrics.canvas.historyBlocked++;return}
    const scroller=nativeScroller();
    if(dir==='newer'&&atObservedPresent(visibleRows(true),scroller)){historyStatus='At latest observed message';interaction('action',historyStatus);scheduleCamera();return}
    if(lastHistoryDirection&&lastHistoryDirection!==dir)metrics.canvas.historyDirectionChanges++;
    lastHistoryDirection=dir;historyStalls[dir]=0;
    lateHistory=null;historyBusy=true;historyObserved=new Map();lastHistoryAt=Date.now();const gen=historyGeneration;metrics.canvas.historyAttempts++;
    historyStatus='Loading '+dir+' messages…';interaction('action',(trigger==='prefetch'?'Prefetch ':'Load ')+dir+' messages');scheduleCamera();record('history-request',dir);
    const route=channelRoute()?.slice(1,3).join('/');
    if(historyTrace){historyEvidence.push(summarizeHistoryTrace(historyTrace));if(historyEvidence.length>6)historyEvidence.shift()}
    historyTrace={channel:channelRoute()?.[2],started:performance.now(),direction:dir,scrollEvents:0,scrollSamples:[],driverSteps:[],scrollerCandidates:nativeScrollCandidates().map(scrollSnapshot),canvasBefore:dateRange(canvasRows),before:{top:scroller?Math.round(scroller.scrollTop):null,height:scroller?.clientHeight??null,scrollHeight:scroller?.scrollHeight??null,...historyRange(visibleRows(true)),...nativeHistoryState(scroller)},samples:[],activity:[],resources:[],lastActivity:lastTrustedActivity,visible:document.visibilityState,rearmed:false};
    const active=()=>gen===historyGeneration&&canvasOpen&&canvasMode==='messages'&&route===channelRoute()?.slice(1,3).join('/')&&!historyHandoff;
    const batch={target:Math.min(target,HISTORY_LIMIT-canvasRows.length),added:0,pages:[],stop:null,trigger,recoveryAttempts:0};
    historyTrace.batch=batch;
    const deadline=performance.now()+HISTORY_BATCH_MS;
    const remaining=()=>batch.target-batch.added;
    let rearmNext=false,recoveryInFlight=false,recoveredFrontier=null;
    const progress=(n,via)=>{
      if(!n)return false;
      if(recoveryInFlight){metrics.canvas.historyRecoveryProgress++;recoveryInFlight=false;}
      batch.added+=n;batch.pages.push({via,added:n,total:batch.added,elapsed:Math.round(performance.now()-historyTrace.started)});
      metrics.canvas.historyAdded+=n;metrics.canvas.historyBatchPages++;historyStalls[dir]=0;
      historyStatus='Loading '+dir+' · '+batch.added+'/'+batch.target+' messages';
      record('history-added',dir+':'+n);scheduleCamera();return true;
    };
    function finish(reason,suffix=''){
      batch.stop=reason;
      historyTrace.outcome=reason;interaction('action','History · +'+batch.added+' · '+reason);
      const count=batch.added?'+'+batch.added+' '+dir+' messages':'';
      historyStatus=[count,suffix].filter(Boolean).join(' · ');
      if(batch.added>=batch.target)metrics.canvas.historyBatchesCompleted++;
      else if(batch.added)metrics.canvas.historyBatchesPartial++;
      record('history-batch',batch.added+'/'+batch.target+' '+reason);
    }
    try{
      // One explicit gesture authorizes one bounded logical batch. Every
      // additional traversal follows observed progress, with one bounded
      // recovery from a native scroll that did not advance.
      const already=visibleRows(true);rememberWindow(already);
      progress(integrateHistory([...encountered.values()],dir,remaining()),'cache');
      if(dir==='older'&&confirmBeginning(already)){finish('channel-beginning','Beginning of channel');return}
      if(remaining()>0&&!scroller){finish('scroller-unavailable','Native history scroller not found');return}
      for(let cycle=0;cycle<HISTORY_BATCH_CYCLES&&remaining()>0;cycle++){
        if(!active())return;
        if(performance.now()>=deadline){finish('time-budget','drag for more');return}
        if(dir==='older'&&confirmBeginning(visibleRows(true))){finish('channel-beginning','Beginning of channel');return}
        historyStatus='Loading '+dir+' · '+batch.added+'/'+batch.target+' messages';scheduleCamera();
        const beforeFrontier=(dir==='older'?canvasRows[0]:canvasRows.at(-1))?.source.message;
        const driverResult=await driveNativeHistory(dir,active,historyTrace,deadline,rearmNext,beforeFrontier!==recoveredFrontier);
        rearmNext=false;
        if(!active())return;
        historyTrace.driverResult=driverResult;
        if(progress(integrateHistory([...historyObserved.values()],dir,remaining()),driverResult))continue;
        if(dir==='older'&&confirmBeginning(visibleRows(true))){finish('channel-beginning','Beginning of channel');return}
        if(driverResult==='traversing'){metrics.canvas.historyTraversals++;historyStatus='Moving through native history · '+dir;scheduleCamera();continue}
        if(driverResult==='time-budget'){finish(driverResult,'History observation budget reached');return;}
        if(['neutral-unavailable','neutral-rearm-unconfirmed'].includes(driverResult)){
          // Native loading may still have completed during the attempted move.
          const state=nativeHistoryState(nativeScroller());
          if(!state.busy&&dir==='older'&&confirmBeginning(visibleRows(true))){finish('channel-beginning','Beginning of channel');return}
        }
        // Examine immediately, then wake on relevant native DOM changes.
        // Keep the previous idle and loading observation budgets, including
        // a deadline sample for changes that do not emit a matching mutation.
        const waitStart=performance.now();let seenBusy=nativeHistoryState(nativeScroller()).busy,advanced=false,wake='initial';
        while(active()){
          if(!active())return;
          const current=visibleRows(true),native=nativeScroller();rememberWindow(current);
          const observed=[...historyObserved.values()],range=historyRange(current),startMarker=nativeStartMarker(native),state=nativeHistoryState(native);
          seenBusy=seenBusy||state.busy;traceHistoryResources(historyTrace);
          const n=integrateHistory(observed,dir,remaining());metrics.canvas.historyObserved+=observed.length;
          boundedPush(historyTrace.samples,{...range,observed:observed.length,added:n,top:native?Math.round(native.scrollTop):null,height:native?.clientHeight,scrollHeight:native?.scrollHeight,startMarker,...state,wake,elapsed:Math.round(performance.now()-historyTrace.started),visible:document.visibilityState},32);
          if(progress(n,'native-wait')){advanced=true;break}
          if(dir==='older'&&startMarker&&confirmBeginning(current)){finish('channel-beginning','Beginning of channel');return;}
          if(dir==='newer'&&atObservedPresent(current,native)){finish('observed-present','At latest observed message');return}
          if(state.busy){historyStatus='Discord loading '+dir+' · '+batch.added+'/'+batch.target;scheduleCamera()}
          const left=Math.min(deadline,waitStart+(seenBusy?12050:driverResult==='trigger-probe-idle'?500:3000))-performance.now();if(left<=0)break;
          wake=await waitForNativeChange(native,Math.min(3000,left));
          if(wake==='mutation')metrics.canvas.historyMutationWakes=(metrics.canvas.historyMutationWakes||0)+1;
        }
        if(!active())return;
        if(advanced)continue;
        // A native list can temporarily restore its scroll anchor during
        // a render. Wait above, then allow one re-drive, not a retry loop.
        const pending=nativeHistoryState(nativeScroller()).busy;
        const frontier=(dir==='older'?canvasRows[0]:canvasRows.at(-1))?.source.message;
        if(!pending&&nativeScroller()&&['trigger-probe-idle','scroll-not-moving','edge-reached','step-budget','native-loading','already-loading','loading-after-rearm'].includes(driverResult)&&frontier&&frontier!==recoveredFrontier&&deadline-performance.now()>2500){
          recoveredFrontier=frontier;batch.recoveryAttempts++;metrics.canvas.historyRecoveryAttempts++;rearmNext=true;recoveryInFlight=true;
          historyStatus='Repositioning history · '+batch.added+'/'+batch.target;interaction('action','Rearm native history');noteFallback('history loading',driverResult,'source-derived neutral-region rearm');record('history-recovery',dir);scheduleCamera();continue;
        }
        metrics.canvas.historyEmpty++;metrics.canvas.historyStalled++;historyStalls[dir]++;
        if(pending)metrics.canvas.historyPendingTimeouts++;
        lateHistory={generation:gen,route:routeKey(),dir,until:performance.now()+30000,remaining:remaining(),added:batch.added};
        finish(pending?'native-still-loading':driverResult==='scroll-not-moving'?'scroll-not-moving':historyTrace.scrollEvents===0?'no-native-scroll-event':seenBusy?'loading-ended-without-new-window':'native-scroll-without-new-window',pending?'Discord still loading · watching for messages':['neutral-unavailable','neutral-rearm-unconfirmed'].includes(driverResult)?'Native scroll pause · continue in Timeline':driverResult==='scroll-not-moving'?'Discord scroll stalled · use Timeline to continue natively':'No further '+dir+' messages observed · boundary unconfirmed');
        if(!pending)noteFallback('history loading',historyTrace.outcome,'continue in native Timeline');
        record('history-empty',dir);return;
      }
      finish(remaining()===0?'batch-target':'cycle-budget',remaining()===0?(canvasRows.length>=HISTORY_LIMIT?'1200-message session limit':''):'drag for more');
    }catch(e){if(active()){fail('history-load',e);finish('error','History load failed')}}
    finally{if(gen===historyGeneration){historyBusy=false;historyObserved=null;edgeDirection='';edgeTravel=0;historyTrace.canvasAfter=dateRange(canvasRows);prefetchIntent='';traceHistoryResources(historyTrace);const next=queuedHistoryDirection;queuedHistoryDirection='';if(historyHandoff){historyHandoff=false;historyTrace.outcome='direction-handoff';historyStatus='Switching history direction…'}scheduleCamera();if(next&&canvasOpen&&canvasMode==='messages')loadHistory(next)}}
  }
  // Route a gesture by target, direction and actual text overflow, never zoom.
  function canScrollCard(top,height,client,dy){
    return dy>0?top>1:dy<0?top+client<height-1:false;
  }
  function cardForGesture(target){
    if(canvasMode==='servers'||target?.closest?.('.canvas-markbar'))return null;
    const preview=target?.closest?.('.canvas-card')?.querySelector('.canvas-preview');
    return preview&&preview.scrollHeight>preview.clientHeight+1?preview:null;
  }
  function liveCardPreview(p){
    if(p.preview?.isConnected)return p.preview;
    if(!p.previewUrl)return null;
    const next=[...world.querySelectorAll('.canvas-preview')].find(n=>n.dataset.cardUrl===p.previewUrl);
    if(next){p.preview=next;metrics.canvas.cardScrollRebinds++}
    return next||null;
  }
  function chooseCardGesture(preview,dx,dy){
    return !!preview&&Math.abs(dy)>Math.abs(dx)*1.15&&canScrollCard(preview.scrollTop,preview.scrollHeight,preview.clientHeight,dy);
  }
  function scrollCard(preview,delta){
    const before=preview.scrollTop;preview.scrollTop+=delta;
    const moved=Math.abs(preview.scrollTop-before);
    if(moved){metrics.canvas.cardScrollDistance+=Math.round(moved);cardScrollOffsets.set(preview.dataset.cardUrl,preview.scrollTop)}
  }
  function midpoint(){const [a,b]=[...pointers.values()];if(!a||!b)return null;const r=canvasView.getBoundingClientRect();return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}}
  canvasView.addEventListener('touchmove',e=>{if(pointers.size&&e.cancelable)e.preventDefault()},{passive:false});
  canvasView.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    entryInteracted=true;if(!pointers.size)suppressUntil=0;stopInertia();lastMotion=performance.now();edgeDirection='';edgeTravel=0;prefetchIntent='';interaction('input',e.target?.closest?.('.forum-card')?'Press post':e.target?.closest?.('.canvas-card')?'Press card':'Press canvas');
    const preview=cardForGesture(e.target);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,preview,previewUrl:preview?.dataset.cardUrl||'',gesture:null});
    if(pointers.size===2){interaction('input','Pinch zoom');delete canvasView.dataset.cardScroll;for(const p of pointers.values())p.gesture='canvas';const m=midpoint();pinch={d:m.d,z:camera.z,wx:(m.x-camera.x)/camera.z,wy:(m.y-camera.y)/camera.z};dragged=true;metrics.canvas.pinches++}
  });
  window.addEventListener('pointermove',e=>{
    if(!canvasOpen)return;const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    const now=performance.now(),dt=Math.max(8,Math.min(70,now-lastMotion));lastMotion=now;
    if(Math.hypot(p.x-p.sx,p.y-p.sy)>6&&!p.moved){p.moved=true;if(!pinch&&chooseCardGesture(liveCardPreview(p),p.x-p.sx,p.y-p.sy)){p.gesture='card';interaction('input','Scroll inside card');metrics.canvas.cardScrolls++}else{p.gesture='canvas';interaction('input','Pan canvas');metrics.canvas.pans++;if(p.preview)metrics.canvas.cardEdgePans++}}
    if(pointers.size>=2&&pinch){const m=midpoint();camera.z=clampScale(pinch.z*Math.pow(m.d/pinch.d,PINCH_GAIN));camera.x=m.x-pinch.wx*camera.z;camera.y=m.y-pinch.wy*camera.z;dragged=true}
    else if(p.moved&&p.gesture==='card'){
      // Keep ownership until release, including reversals and boundaries.
      // A fresh outward swipe at the boundary can still pan the canvas.
      const preview=liveCardPreview(p);if(preview&&dy)scrollCard(preview,-dy/camera.z);
      dragged=true;canvasView.dataset.cardScroll='1';return;
    }
    else if(p.moved){trackHistoryEdge(dy*PAN_GAIN);camera.x+=dx*PAN_GAIN;camera.y+=dy*PAN_GAIN;dragged=true;const cap=v=>Math.max(-5,Math.min(5,v));velocity.x=.35*velocity.x+.65*cap(dx*PAN_GAIN/dt);velocity.y=.35*velocity.y+.65*cap(dy*PAN_GAIN/dt);metrics.canvas.peakVelocity=Math.max(metrics.canvas.peakVelocity,Math.round(Math.hypot(velocity.x,velocity.y)*100)/100)}
    else return;
    canvasView.classList.add('dragging');constrainCamera();scheduleCamera();
  });
  function endCanvasPointer(e){
    const p=pointers.get(e.pointerId);if(!p)return;const wasPinch=!!pinch;pointers.delete(e.pointerId);pinch=null;
    if(wasPinch){velocity={x:0,y:0};for(const other of pointers.values()){other.sx=other.x;other.sy=other.y;other.moved=false;other.gesture=null;other.preview=null;other.previewUrl=''}}
    if(dragged||p.moved)suppressUntil=Date.now()+300;
    if(!pointers.size){interaction('input',e.type==='pointercancel'?'Gesture cancelled':wasPinch?'Pinch released':p.moved?(p.gesture==='card'?'Card scroll released':'Pan released'):'Tap released');if(canvasMode==='posts'){forumTapUntil=Date.now()+350;clearTimeout(forumRenderTimer);forumRenderTimer=setTimeout(()=>{forumRenderTimer=0;if(canvasOpen&&canvasMode==='posts'&&!inlinePost)syncForumWindow()},360)}}
    if(e.type==='pointercancel'){metrics.canvas.cancels++;record('canvas-pointer-cancel',e.pointerType||'unknown')}
    if(pointers.size===0){dragged=false;delete canvasView.dataset.cardScroll;canvasView.classList.remove('dragging');if(p.gesture==='card'){stopInertia();return}if(e.type==='pointerup'&&!wasPinch&&consumeHistoryEdge()){stopInertia()}else if(e.type==='pointerup'&&!wasPinch&&p.moved&&performance.now()-lastMotion<90)startInertia();else stopInertia()}
  }
  window.addEventListener('pointerup',endCanvasPointer);window.addEventListener('pointercancel',endCanvasPointer);
  canvasView.addEventListener('click',e=>{if(Date.now()<suppressUntil){interaction('input','Click suppressed after drag');e.preventDefault();e.stopPropagation()}},true);
  canvasView.addEventListener('wheel',e=>{entryInteracted=true;interaction('input',e.ctrlKey||e.metaKey?'Wheel zoom':'Wheel scroll');e.preventDefault();const r=canvasView.getBoundingClientRect();if(e.ctrlKey||e.metaKey)zoomCanvas(camera.z*Math.exp(-Math.max(-110,Math.min(110,e.deltaY))*.015),e.clientX-r.left,e.clientY-r.top);else{const unit=e.deltaMode===1?16:e.deltaMode===2?canvasView.clientHeight:1;const preview=cardForGesture(e.target);if(preview&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&canScrollCard(preview.scrollTop,preview.scrollHeight,preview.clientHeight,-e.deltaY)){stopInertia();metrics.canvas.cardScrolls++;scrollCard(preview,e.deltaY*unit/camera.z);return}stopInertia();trackHistoryEdge(-e.deltaY*unit*1.65);camera.x-=e.deltaX*unit*1.65;camera.y-=e.deltaY*unit*1.65;constrainCamera();consumeHistoryEdge();metrics.canvas.pans++;scheduleCamera()}},{passive:false});
  window.addEventListener('resize',()=>{if(canvasOpen)positionCanvas()});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&canvasOpen){if(!noteEditor.hidden){closeNoteEditor()}else if(inlinePost)closeInlinePost().catch(err=>fail('inline-post-close',err));else if(!detail.hidden)detail.hidden=true;else if(canvasMode==='servers')restoreReading();else chooseReadingView('timeline').catch(err=>fail('reading-view',err))}});
  function stage(rows,origin='selection'){
    if(!rows.length||rows.length>100||rows.reduce((n,p)=>n+p.text.length,0)>60000)throw Error('Select up to 100 messages / 60,000 characters');
    packet=rows;packetOrigin=origin;picked=rows[0].source;sourceInput.value=picked.url;
    record('source-staged',String(rows.length));setOpen(true);status(rows.length+' messages selected. Save a label or copy for AI.');
  }
  function renderIndex(){
    const route=channelRoute(),q=filter.value.toLowerCase();
    index.replaceChildren();
    for(const [url,m] of Object.entries(data.marks).reverse()){
      const src=markSource(url);if(!src||scope.value!=='all'&&(!route||src.guild!==route[1]||src.channel&&src.channel!==route[2]))continue;
      if(![m.text,m.note].join(' ').toLowerCase().includes(q))continue;
      const item=el('div',undefined,index);item.className='entry saved-mark';
      const name=(m.favorite?'★ ':'')+(m.text||m.note||'Saved '+src.kind).slice(0,150);
      if(src.kind==='folder')btn(item,name,()=>{if(!canvasOpen||canvasMode!=='servers')openCanvas('servers');const target=[...world.querySelectorAll('[data-dw-mark-url]')].find(b=>b.dataset.dwMarkUrl===url)?.closest('.server-card');if(target){stopInertia();camera.x=canvasView.clientWidth/2-(target.offsetLeft+target.offsetWidth/2)*camera.z;camera.y=canvasView.clientHeight/2-(target.offsetTop+target.offsetHeight/2)*camera.z;constrainCamera();scheduleCamera()}});
      const a=src.kind==='folder'?null:el('a',name,item);if(a){a.href=url;if(src.kind!=='server')a.addEventListener('click',e=>{e.preventDefault();navigateDiscord(url)})}
      el('div',src.kind,item).className='muted';
      if(src.kind==='server')a.addEventListener('click',e=>{e.preventDefault();const match=readServers().find(x=>!x.folder&&x.id===src.guild);if(match){match.node.click()}else navigateDiscord(url)});
      if(m.note)el('div',m.note,item);
      const controls=el('div',undefined,item);controls.className='row';addMarkControls(controls,{source:src,text:m.text});
    }
    const regions=data.conversations.filter(r=>(scope.value==='all'||(route&&r.id.startsWith(route[1]+'/'+route[2]+'/')))&&[r.title,...r.topics,r.note].join(' ').toLowerCase().includes(q));
    regions.sort((a,b)=>{const x=BigInt(parseLink(a.messages[0]).message),y=BigInt(parseLink(b.messages[0]).message);return x>y?-1:x<y?1:0});
    for(const r of regions){
      const item=el('div',undefined,index);item.className='entry';
      const a=el('a',r.title,item);a.href=r.messages[0];a.addEventListener('click',e=>{e.preventDefault();navigateDiscord(a.href)});
      const day=new Date(Number(BigInt(parseLink(r.messages[0]).message)>>22n)+1420070400000);
      el('div',(Number.isFinite(day.getTime())?day.toISOString().slice(0,10):'Unknown date')+' · '+r.messages.length+' messages · '+r.topics.join(' / '),item).className='muted';
      if(r.note)el('div',r.note,item);
      if(!r.verified)el('div','AI label · not reviewed',item).className='muted';
      const controls=el('div',undefined,item);controls.className='row';
      btn(controls,'Edit',async()=>{const title=prompt('Conversation title',r.title);if(title===null)return;const tags=prompt('Topics (comma separated)',r.topics.join(', '));if(tags===null)return;const next=await latest();upsert(next,{...r,title,topics:tags.split(',').map(x=>x.trim()).filter(Boolean),verified:true});await save(next,'label-edited')});
      btn(controls,'Remove',async()=>{if(!confirm('Remove conversation label?'))return;const next=await latest();next.conversations=next.conversations.filter(x=>x.id!==r.id);await save(next,'label-removed')});
    }
    if(!index.children.length)el('div','Star a server, folder, channel or message to find it here later.',index).className='muted';
  }
  function lowSignal(text){
    return /^(?:lol+|lmao+|lmfao+|rofl|ha(?:ha)+|he(?:he)+|nice+|bruh+|xd)[.!\s]*$/i.test(text.trim());
  }
  function cleanName(raw){
    // Drop pictographic decorations and leading/trailing separators, retain meaningful words.
    const out=raw.replace(/\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uFE0F|\u200D|\u20E3/gu,'').replace(/^[\s|•·‣—–─│┃｜︱┆┊-]+|[\s|•·‣—–─│┃｜︱┆┊-]+$/g,'').trim();
    return out||raw;
  }
  let accountGeometry=null;
  function annotateAccount(){
    const panel=document.querySelector('[class*="panels_"]');if(!panel){accountGeometry=null;return}
    const profile=panel.querySelector('[class*="accountPopoutButtonWrapper_"]')||panel.querySelector('[class*="avatarWrapper_"],[class*="avatarWrapper__"],[aria-label*="User profile" i],[aria-label*="Set Status" i]');
    const mute=panel.querySelector('button[aria-label*="Mute" i],button[aria-label*="Unmute" i],[role="button"][aria-label*="Mute" i],[role="button"][aria-label*="Unmute" i]')||panel.querySelector('[class*="micButtonParent_"],[class*="audioButtonParent_"] button')||panel.querySelector('[aria-label*="microphone" i]');
    if(!profile||!mute){accountGeometry={profile:!!profile,mute:!!mute,matched:false};return}
    let row=profile.parentElement;while(row&&row!==panel&&!row.contains(mute))row=row.parentElement;
    if(!row||row===panel){accountGeometry={profile:true,mute:true,matched:false};return}
    const branch=n=>{while(n?.parentElement!==row&&n!==row)n=n?.parentElement;return n};
    const p=branch(profile),m=branch(mute);if(!p||!m||p===m){accountGeometry={profile:true,mute:true,matched:false};return}
    if(!row.hasAttribute('data-dw-account-row'))row.dataset.dwAccountRow='1';
    if(!p.hasAttribute('data-dw-account-profile'))p.dataset.dwAccountProfile='1';
    if(!m.hasAttribute('data-dw-account-controls'))m.dataset.dwAccountControls='1';
    const a=profile.getBoundingClientRect(),b=mute.getBoundingClientRect();
    const avatar=profile.querySelector('[class*="avatar_"],img')||profile,actual=avatar.getBoundingClientRect();
    accountGeometry={matched:true,profileWidth:Math.round(a.width),rowWidth:Math.round(row.getBoundingClientRect().width),controlsWidth:Math.round(m.getBoundingClientRect().width),gap:Math.round(b.left-actual.right),overlap:actual.left<b.right&&actual.right>b.left&&actual.top<b.bottom&&actual.bottom>b.top,profileBox:[Math.round(actual.left),Math.round(actual.top),Math.round(actual.width),Math.round(actual.height)],micBox:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]};
  }
  function annotateNavigation(){
    for(const a of document.querySelectorAll('#channels a[href^="/channels/"]')){
      const src=markSource(a.href),name=a.querySelector('[class*="name_"]');if(!src||src.kind!=='channel'||!name||!a.parentElement)continue;
      const row=a.parentElement;let controls=row.querySelector(':scope > .dw-channel-marks');if(controls?.dataset.source===src.url)continue;
      controls?.remove();row.dataset.dwChannelRow='1';controls=el('span',undefined,row);controls.className='dw-channel-marks';controls.dataset.source=src.url;addMarkControls(controls,{source:src,text:cleanName(name.textContent.trim())},true);
    }
    for(const node of document.querySelectorAll('#channels a[href^="/channels/"] [class*="name_"],#channels h3[class*="name_"],[aria-label="Channel header"] [class*="title_"]')){
      const raw=(node.textContent||'').trim();const clean=cleanName(raw);
      if(clean!==raw){if(node.dataset.dwCleanName!==clean)node.dataset.dwCleanName=clean}
      else if(node.hasAttribute('data-dw-clean-name'))delete node.dataset.dwCleanName;
    }
  }
  function annotateDOM(){
    const t=performance.now();metrics.scans++;
    reconcileAppearance('scan');updateRouteStyle();syncComposerGuard();annotateNavigation();annotateAccount();
    const labels=new Map(data.conversations.map(r=>[r.id,r.title]));
    const encounteredRows=[];
    for(const node of document.querySelectorAll('[id^="message-content-"]')){
      const source=sourceFor(node),row=node.closest('li[id^="chat-messages-"]');
      const p=row&&source?messagePacket(node,source):null;
      const text=(p?.text??(node.innerText||node.textContent||'')).trim();
      const protectedContent=node.querySelector('a,code,pre,img:not(.emoji),video')||row?.querySelector('[class*="attachment"],[class*="repliedMessage"],[class*="sticker"],[class*="embed"]');
      if(source&&!protectedContent&&(lowSignal(text)||(!text&&node.querySelector('img.emoji'))))node.dataset.dwLow='1';else delete node.dataset.dwLow;
      if(row&&source){
        encounteredRows.push(p);
        let marks=row.querySelector('.dw-native-marks');if(marks?.dataset.source!==source.url){marks?.remove();marks=el('span',undefined);marks.className='dw-native-marks';marks.dataset.source=source.url;node.insertAdjacentElement('afterend',marks);addMarkControls(marks,p,true)}
        const n=text.length;const level=n>=400?'3':n>=150?'2':n>=60?'1':'';
        const article=row.querySelector('[role="article"]');
        if(article){if(level)article.dataset.dwDensity=level;else delete article.dataset.dwDensity}
      }
      const label=source&&labels.get(keyOf(source));
      if(label)node.dataset.dwLabel=label;else delete node.dataset.dwLabel;
    }
    rememberWindow(encounteredRows);observeNativeWindow(encounteredRows);if(inlinePost&&canvasOpen&&canvasMode==='posts'){updateInlinePost(encounteredRows)}else if(nativeForumIndex()&&focus&&readingView==='canvas'&&(!canvasOpen||canvasMode==='messages'||canvasMode==='posts')){const posts=readForumPosts();if(posts.length){if(!canvasOpen||canvasMode!=='posts')openCanvas('posts');else syncForumWindow(posts)}else if(canvasOpen&&canvasMode!=='posts')closeCanvas()}else if(canvasOpen&&canvasMode==='posts'&&forumThreadRoute()){openCanvas('messages')}else if(canvasOpen&&canvasMode==='messages'&&!canvasRows.length)fillMessageCanvas();
    if(canvasOpen&&canvasMode==='messages'&&!entryInteracted&&entryRoute!==routeKey()&&canvasRows.length&&!historyBusy){const id=location.pathname.split('/')[4];if(id&&encounteredRows.some(p=>p.source.message===id)){if(!canvasRows.some(p=>p.source.message===id)){canvasRows=chronological(encounteredRows);canvasSlots=[...canvasRows];renderCanvas();fitReadingWidth()}landOnExploration(routeKey())}}
    if(lateHistory)collectLateHistory(encounteredRows);
    refreshCanvasMedia(encounteredRows);
    if(!historyBusy&&canvasOpen&&canvasMode==='messages'&&encounteredRows.length&&confirmBeginning(encounteredRows)&&lastHistoryDirection==='older'){historyStatus='Beginning of channel';scheduleCamera()}
    metrics.scanMs=Math.round((performance.now()-t)*10)/10;metrics.maxScanMs=Math.max(metrics.maxScanMs,metrics.scanMs);
  }
  function render(){
    renderIndex();annotateDOM();
    stats.textContent=Object.keys(data.marks).length+' saved items · '+data.conversations.length+' conversation labels';syncMarks();
    topics.replaceChildren();
    const names=[...new Set([topic,...Object.keys(data.topics)])].sort();
    for(const name of names){const option=el('option',name,topics);option.value=name}
    topics.value=topic;list.replaceChildren();
    for(const entry of (data.topics[topic] || []).slice().reverse()){
      const s=data.sources[entry.source];if(!s)continue;
      const item=el('div',undefined,list);item.className='entry';
      const a=el('a','Open source · '+s.message,item);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
      if(entry.note)el('div',entry.note,item);
      const r=el('div',undefined,item);r.className='row';
      btn(r,'Cherry-pick',async()=>{const raw=prompt('Copy to topic',topic);if(raw===null)return;const name=topicName(raw), next=await latest(), arr=next.topics[name] ||= [];
        if(!arr.some(e=>e.source===entry.source && e.note===entry.note))arr.push({...entry});
        await save(next,'cherry-pick');status('Added to '+name);
      });
      btn(r,'Remove',async()=>{if(!confirm('Remove this annotation from '+topic+'?'))return;const next=await latest();next.topics[topic]=next.topics[topic].filter(e=>!(e.source===entry.source&&e.note===entry.note));await save(next,'remove')});
    }
    if(!list.children.length)el('div','No sources in this topic yet.',list).className='muted';
    if(warning)status(warning);
  }
  async function refresh(){ if(warning||saveInFlight)return;const epoch=saveEpoch;try{const next=await latest();if(epoch!==saveEpoch||saveInFlight)return;data=next;render()}catch(e){status('Refresh failed: '+e.message);record('refresh-failed');fail('refresh',e)} }
  // Safari may open the software keyboard before a delayed blur can run.
  // Gate only Discord's main Slate composer, not search, notes or other editors.
  const COMPOSER='[class*="channelTextArea_"] [contenteditable="true"][role="textbox"][data-slate-editor="true"]';
  const guardedComposers=new Map();
  let composerGrant=null,tabGrant=null;
  function composerTarget(n){return n?.closest?.(COMPOSER)||null}
  function composerRoute(){return effectiveRoute()}
  function composerAllowed(editor){
    return !focus||(!canvasOpen&&composerGrant?.editor===editor&&composerGrant.route===composerRoute());
  }
  function restoreComposer(editor,original){
    if(original.mode===null){if(editor.hasAttribute('inputmode'))editor.removeAttribute('inputmode')}
    else if(editor.getAttribute('inputmode')!==original.mode)editor.setAttribute('inputmode',original.mode);
    if(editor.inert!==original.inert)editor.inert=original.inert;
  }
  function guardComposer(editor){
    if(!guardedComposers.has(editor))guardedComposers.set(editor,{mode:editor.getAttribute('inputmode'),inert:editor.inert===true});
    const original=guardedComposers.get(editor);
    if(composerAllowed(editor)){restoreComposer(editor,original);return}
    if(editor.getAttribute('inputmode')!=='none')editor.setAttribute('inputmode','none');
    // There is no reachable composer in canvas view. Inert prevents focus
    // altogether rather than trying to dismiss the keyboard after it opens.
    if(canvasOpen&&document.activeElement===editor)editor.blur();
    const inert=canvasOpen||original.inert;
    if(editor.inert!==inert)editor.inert=inert;
    if(document.activeElement===editor)editor.blur();
  }
  function syncComposerGuard(){
    for(const [editor,original] of guardedComposers){
      if(!focus){restoreComposer(editor,original);guardedComposers.delete(editor)}
      else if(!editor.isConnected){guardedComposers.delete(editor)}
    }
    if(!focus){composerGrant=null;tabGrant=null;metrics.composer.guardedEditors=0;metrics.composer.canvasInert=0;return}
    if(composerGrant&&(!composerGrant.editor.isConnected||composerGrant.route!==composerRoute()||canvasOpen))composerGrant=null;
    for(const editor of document.querySelectorAll(COMPOSER))guardComposer(editor);
    metrics.composer.guardedEditors=guardedComposers.size;
    metrics.composer.canvasInert=[...guardedComposers.keys()].filter(n=>n.inert).length;
  }
  function resetComposerIntent(reason){
    composerGrant=null;tabGrant=null;
    if(reason==='route'||reason==='navigation')metrics.composer.navigationResets++;
    if(focus){const editor=composerTarget(document.activeElement);if(editor)editor.blur()}
    syncComposerGuard();
  }
  function pointerComposerIntent(e){
    if(!focus||!e.isTrusted)return;
    const target=e.composedPath?.()[0]||e.target;
    const editor=composerTarget(target);
    if(editor&&!canvasOpen){
      if(composerGrant?.editor!==editor||composerGrant.route!==composerRoute())metrics.composer.explicitTaps++;
      composerGrant={editor,route:composerRoute()};tabGrant=null;guardComposer(editor);return;
    }
    if(target?.closest?.('#channels,nav[aria-label="Servers sidebar"],.server-card')){
      resetComposerIntent('navigation');return;
    }
    // A click outside an editor is not permission for Discord to redirect
    // focus into chat. Preserve native composer toolbar interactions.
    if(composerGrant&&!target?.closest?.('[class*="channelTextArea_"]'))resetComposerIntent('outside');
  }
  window.addEventListener('pointerdown',pointerComposerIntent,true);
  window.addEventListener('touchstart',pointerComposerIntent,{capture:true,passive:true});
  window.addEventListener('keydown',e=>{
    if(focus&&!canvasOpen&&e.isTrusted&&e.key==='Tab')tabGrant={route:composerRoute(),until:performance.now()+700};
  },true);
  function onComposerFocus(e){
    const target=e.composedPath?.()[0]||e.target,editor=composerTarget(target);
    if(!editor){
      metrics.composer.lastFocusKind=target?.closest?.('#dw-note-editor')?'note':target?.closest?.('[role="combobox"]')?'search':target?.matches?.('input,textarea,[contenteditable="true"]')?'other-editor':'other';
      if(composerGrant&&target!==composerGrant.editor&&!target?.closest?.('[class*="channelTextArea_"]')){composerGrant=null;syncComposerGuard()}
      return;
    }
    metrics.composer.lastFocusKind='composer';
    if(!focus)return;
    if(!canvasOpen&&tabGrant?.route===composerRoute()&&performance.now()<=tabGrant.until){composerGrant={editor,route:composerRoute()};metrics.composer.tabGrants++}
    tabGrant=null;
    if(composerAllowed(editor)){metrics.composer.allowedFocus++;guardComposer(editor);return}
    metrics.composer.blockedFocus++;metrics.composer.lastFocusKind='composer-blocked';record('composer-focus-blocked',canvasOpen?'canvas':'timeline');
    guardComposer(editor);editor.blur();
  }
  window.addEventListener('focus',onComposerFocus,true);
  window.addEventListener('focusout',e=>{
    const editor=composerTarget(e.target);
    if(editor&&composerGrant?.editor===editor){
      composerGrant=null;if(focus&&editor.isConnected)guardComposer(editor);
    }
  },true);
  let lastVisualHeight=window.visualViewport?.height||innerHeight;
  function reconcileAppearance(origin){
    const root=document.documentElement;
    if(root.classList.contains('dw-focus')!==focus){
      metrics.appearance.repairs++;record('appearance-repaired',origin);root.classList.toggle('dw-focus',focus);
    }
    if(root.classList.contains('dw-contents-open')!==opened)root.classList.toggle('dw-contents-open',opened);
    if(root.classList.contains('dw-server-channel')!==!!channelRoute())root.classList.toggle('dw-server-channel',!!channelRoute());
    if(root.classList.contains('dw-communities')!==communitiesOpen)root.classList.toggle('dw-communities',communitiesOpen);
    scheduleLayout();
    if(!focusStyle.isConnected)document.head.append(focusStyle);
    if(!notebookStyle.isConnected)document.head.append(notebookStyle);
  }
  new MutationObserver(()=>reconcileAppearance('root-class')).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  window.addEventListener('focus',()=>{metrics.appearance.focusEvents++;reconcileAppearance('window-focus');refresh()});
  window.addEventListener('blur',()=>{metrics.appearance.blurEvents++});
  document.addEventListener('focusin',()=>reconcileAppearance('focus-in'));
  document.addEventListener('focusout',()=>reconcileAppearance('focus-out'));
  window.visualViewport?.addEventListener('resize',()=>{metrics.appearance.viewportResizes++;const h=window.visualViewport.height;if(lastVisualHeight-h>100)metrics.composer.keyboardResizes++;lastVisualHeight=h;reconcileAppearance('viewport-resize');if(canvasOpen)positionCanvas()});
  function setOpen(v){opened=v;panel.hidden=!v;toggle.textContent=v?'Hide saved':'Contents';document.documentElement.classList.toggle('dw-contents-open',v);if(canvasOpen)positionCanvas();if(v)refresh()}
  toggle.addEventListener('click',()=>setOpen(!opened));
  function captureSelection(){
    const sel=window.getSelection();if(!sel||sel.isCollapsed||sel.rangeCount!==1)return;
    const element=n=>n?.nodeType===1?n:n?.parentElement;
    const a=element(sel.anchorNode)?.closest('[id^="message-content-"]');
    const b=element(sel.focusNode)?.closest('[id^="message-content-"]');
    if(!captureBox.open||!a||!b)return;metrics.selection.attempts++;
    if(!sourceFor(a)||!sourceFor(b)){metrics.selection.rejected++;record('selection-unresolved');return}
    const range=sel.getRangeAt(0), rows=[];
    for(const node of document.querySelectorAll('[id^="message-content-"]')){
      if(!range.intersectsNode(node))continue;
      const source=sourceFor(node);if(!source)continue;
      if(!rows.some(p=>keyOf(p.source)===keyOf(source)))rows.push(messagePacket(node,source));
    }
    if(!rows.length||rows.length>100||rows.reduce((n,p)=>n+p.text.length,0)>60000){
      picked=null;packet=[];packetOrigin='';sourceInput.value='';setOpen(true);status('Select a smaller group (up to 100 messages / 60,000 characters).');return;
    }
    metrics.selection.resolved++;stage(rows);captureBox.open=true;
  }
  document.addEventListener('mouseup',captureSelection);document.addEventListener('touchend',()=>setTimeout(captureSelection,250),{passive:true});
  let lastPath=location.pathname,queued=false;
  function scheduleScan(){if(queued)return;queued=true;setTimeout(async()=>{queued=false;try{
    if(lastPath!==location.pathname){const previous=lastPath;lastPath=location.pathname;if(inlinePost&&canvasOpen&&canvasMode==='posts'&&(inlineRouteMatches(lastPath)||inlineParentMatches(lastPath))){resetComposerIntent('route');if(inlineParentMatches(lastPath)&&!inlinePost.opening)finishInlinePost(inlinePost);record('forum-inline-route')}else if(effectiveRoute(previous)!==effectiveRoute(lastPath)){metrics.navigation.channelChanges++;resetComposerIntent('route');closeCanvas();canvasChannel='';lastHistoryDirection='';lastHistoryAt=0;exploration=null;explorationLoading='';entryRoute='';entryDecision='none';showPreviouslySeen=false;canvasRows=[];canvasSlots=[];cardScrollOffsets.clear();encountered.clear();encounteredChannel='';packet=[];packetOrigin='';picked=null;sourceInput.value='';labelInput.value='';note.value='';restoreReading();await refresh();record('channel-changed')}else{metrics.navigation.messageJumps++;if(location.pathname.split('/')[4]&&canvasOpen&&canvasMode==='messages'){closeCanvas();retainedCanvases.delete(routeKey());entryRoute='';canvasRows=[];canvasSlots=[];encountered.clear();restoreReading()}record('message-jump')}}
    annotateDOM();
  }catch(e){record('scan-failed');fail('scan',e)}},200)}
  // Native replacements can arrive anywhere under body, but unrelated
  // animation, menu and editor-text mutations do not invalidate our records.
  const SCAN_SURFACE='[data-list-id="chat-messages"],[data-list-id^="forum-channel-list-"],#channels,nav[aria-label="Servers sidebar"],[class*="panels_"],[class*="channelTextArea_"],[aria-label="Channel header"],[class*="messagesWrapper_"]';
  const OWN_MARKS='.dw-native-marks,.dw-channel-marks';
  new MutationObserver(records=>{
    if(lastPath!==location.pathname){scheduleScan();return}
    for(const record of records){
      const target=record.target.nodeType===1?record.target:record.target.parentElement;
      if(target?.closest(OWN_MARKS)||target?.closest(COMPOSER))continue;
      const changed=[...record.addedNodes,...record.removedNodes];
      if(changed.length&&changed.every(n=>n.nodeType===1&&n.matches(OWN_MARKS)))continue;
      if(target?.closest(SCAN_SURFACE)||changed.some(n=>n.nodeType===1&&(n.matches(SCAN_SURFACE)||n.querySelector(SCAN_SURFACE)))){scheduleScan();return}
    }
  }).observe(document.body,{childList:true,subtree:true,characterData:true});
  setInterval(()=>{if(lastPath!==location.pathname)scheduleScan()},1000);
  record('ready',storage);render();restoreReading();updateViewButtons();syncComposerGuard();
  if(storage==='session only')status('No userscript storage API available; export JSON before closing.');
  bootStep='ready';updateDiagnosticBadge();
  // Keep diagnostics independent during startup, then dock in the actual toolbar
  // so version/failure counters never overlap another control.
  diagnostic.style.cssText='position:relative;z-index:10;display:block;flex:none';launcher.append(diagnostic);
  } catch(e){bootStep='startup failed';fail('startup',e);boot.textContent='Wiki v'+VERSION+' · startup failed';showReport();console.error('[DW] startup failed',e);}
})();
