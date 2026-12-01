// ==UserScript==
// @name         Discord Wiki — Native Batch 100
// @namespace    https://github.com/JadanPoll/Discord-Wiki
// @version      0.3.1
// @description  Increase the selected channel's native history batch to 100. Native selected-channel history and store snapshots for Wiki; no credential access.
// @match        https://discord.com/*
// @run-at       document-end
// @inject-into  page
// @grant        none
// @noframes
// ==/UserScript==
(function(){
  'use strict';
  if(window.top!==window.self)return;
  const TARGET=100,MODULE=138399,ATTR='data-dw-native-batch';
  const state={version:'0.3.1',status:'waiting',attempts:0,webpackPresent:false,target:TARGET,matched:0,changed:0,skipped:0,last:null};
  function publish(){document.documentElement?.setAttribute(ATTR,JSON.stringify(state))}
  const publishBatch=publish;
  function eligible(o,path,enabled){
    if(!enabled||!o||typeof o!=='object')return false;
    const route=/^\/channels\/\d{15,22}\/(\d{15,22})(?:\/|$)/.exec(path);
    if(!route||o.channelId!==route[1]||!Number.isInteger(o.limit)||o.limit<10||o.limit>30)return false;
    // Preserve focused/around-message jumps, preloads, experiments and special fetches.
    if(o.focus||o.jump?.messageId!=null||o.jump?.returnMessageId!=null||o.isPreload||o.nitroPrefetchKey!=null||o.feature!=null||o.forICYMI||o.before!=null&&o.after!=null)return false;
    return true;
  }
  function knownController(fn){
    if(typeof fn!=='function')return false;
    const src=Function.prototype.toString.call(fn);
    return ['LOAD_MESSAGES_SUCCESS','hasMoreBefore','hasMoreAfter','fetchLocalMessages','limit:'].every(x=>src.includes(x));
  }
  function wrap(owner,original){
    return function(opts,...rest){
      if(!eligible(opts,location.pathname,document.documentElement?.getAttribute('data-dw-batch-mode')!=='off')){
        state.skipped++;publish();return original.call(this,opts,...rest);
      }
      state.matched++;state.changed++;
      state.last={from:opts.limit,to:TARGET,direction:opts.before!=null?'older':opts.after!=null?'newer':'initial'};
      publish();
      // Pass a single coherent limit through native cache, HTTP and reducer logic.
      // The original method owns every request and all of its auth/rate handling.
      return original.call(this,{...opts,limit:TARGET},...rest);
    };
  }
  // Read only the selected channel's already-loaded messages. The isolated
  // Wiki script requests a synchronous, bounded snapshot through a temporary
  // DOM attribute; no network request, token access or durable page payload.
  const STORE=596344,READ='dw-native-store-read',PAYLOAD='data-dw-native-store-result';
  let storeRuntime=null,controller=null,nativeFetch=null,storeModule=null,loading=false;
  function getStore(){
    if(storeModule)return storeModule;
    const req=storeRuntime,factory=req?.m?.[STORE];
    if(typeof factory!=='function')return null;
    const source=Function.prototype.toString.call(factory);
    if(!['MessageStore','getMessages','hasMoreBefore','hasMoreAfter'].every(k=>source.includes(k)))return null;
    const store=(req.c?.[STORE]?.exports||req(STORE))?.A;
    if(typeof store?.getMessages!=='function'||typeof store?.isLoadingMessages!=='function')return null;
    return storeModule=store;
  }
  function readStore(){
    const route=/^\/channels\/(\d{15,22})\/(\d{15,22})(?:\/|$)/.exec(location.pathname);
    if(!route||document.documentElement.getAttribute('data-dw-batch-mode')==='off')return {status:'inactive',rows:[]};
    const store=getStore();
    if(!store)return {status:'store-unavailable',rows:[]};
    const collection=store.getMessages(route[2]);
    if(!collection.ready||collection.cached)return {status:'store-not-current',rows:[]};
    const items=collection.toArray();
    if(!Array.isArray(items))return {status:'unknown-collection',rows:[]};
    const rows=[];let chars=0;
    for(const m of items){
      if(!m||!/^\d{15,22}$/.test(m.id)||String(m.channel_id??m.channelId)!==route[2]||![0,19].includes(m.type)||m.blocked||m.ignored||m.deleted||m.state==='SENDING'||m.state==='SEND_FAILED')continue;
      const raw=typeof m.content==='string'?m.content:'';
      // Native rendering remains the authority for spoilers, media and other
      // rich accessories. Never expose unrevealed spoiler text through Wiki.
      const content=raw.replace(/\|\|[\s\S]*?(?:\|\||$)/g,'[spoiler]');
      const attachments=(Array.isArray(m.attachments)?m.attachments.length:0)+(Array.isArray(m.embeds)?m.embeds.length:0);
      if(!content.trim()&&!attachments)continue;
      if(rows.length>=1200||chars+content.length>1000000)break;
      chars+=content.length;
      rows.push({id:m.id,text:content,author:m.author?.globalName??m.author?.global_name??m.author?.username??null,attachments});
    }
    return {status:'ok',channel:route[2],count:items.length,first:collection.first()?.id??null,last:collection.last()?.id??null,loading:store.isLoadingMessages(route[2]),hasMoreBefore:typeof collection?.hasMoreBefore==='boolean'?collection.hasMoreBefore:null,hasMoreAfter:typeof collection?.hasMoreAfter==='boolean'?collection.hasMoreAfter:null,rows};
  }
  document.documentElement.addEventListener(READ,()=>{
    let result;
    try{result=readStore()}catch(e){result={status:'store-read-error',error:e?.name||'Error',rows:[]}}
    document.documentElement.setAttribute(PAYLOAD,JSON.stringify(result));
  });
  // Explicit Wiki edge requests use the same native controller and current
  // collection frontier. No separate HTTP client or credential handling.
  const LOAD='dw-native-history-load',REQUEST='data-dw-native-load-request',RESULT='data-dw-native-load-result',DONE='dw-native-history-done';
  document.documentElement.addEventListener(LOAD,()=>{
    const node=document.documentElement;
    let q;try{q=JSON.parse(node.getAttribute(REQUEST)||'null')}catch{return}
    const publish=(status,extra={})=>node.setAttribute(RESULT,JSON.stringify({id:q?.id,status,...extra}));
    const route=/^\/channels\/\d{15,22}\/(\d{15,22})(?:\/|$)/.exec(location.pathname);
    if(!q||!route||route[1]!==q.channel||node.getAttribute('data-dw-batch-mode')!=='on'||!['older','newer'].includes(q.dir)||!/^\d{15,22}$/.test(q.cursor)||!Number.isInteger(q.limit)||q.limit<1||q.limit>TARGET){publish('unsupported');return}
    let store,collection;
    try{store=getStore();collection=store?.getMessages(q.channel)}catch{publish('unsupported');return}
    if(!controller||!nativeFetch||!collection?.ready||collection.cached){publish('unsupported');return}
    if(loading||store.isLoadingMessages(q.channel)){publish('busy');return}
    const older=q.dir==='older',frontier=older?collection.first()?.id:collection.last()?.id;
    if(frontier!==q.cursor){publish('frontier-mismatch');return}
    if((older?collection.hasMoreBefore:collection.hasMoreAfter)===false){publish('boundary');return}
    loading=true;publish('accepted');
    const finish=(status)=>{loading=false;publish(status);node.dispatchEvent(new Event(DONE))};
    try{
      state.direct=(state.direct||0)+1;state.lastDirect={direction:q.dir,limit:q.limit};publishBatch();
      const result=nativeFetch.call(controller,{channelId:q.channel,[older?'before':'after']:q.cursor,limit:q.limit,avoidInitialScroll:true});
      Promise.resolve(result).then(v=>finish(v===false?'failed':'complete'),()=>finish('failed'));
    }catch{finish('failed')}
  });
  function install(req){
    if(typeof req!=='function'||!req.m)return false;
    storeRuntime=req;
    const factory=req.m[MODULE];
    if(typeof factory!=='function'||!Function.prototype.toString.call(factory).includes('LOAD_MESSAGES_SUCCESS_CACHED')){
      state.status='unrecognized-build';publish();return true;
    }
    const owner=req(MODULE)?.A;
    if(owner?.fetchMessages?.__dwBatch100){controller=owner;state.status='already-installed';publish();return true}
    const original=owner?.fetchMessages;
    if(!knownController(original)){state.status='unrecognized-controller';publish();return true}
    const replacement=wrap(owner,original);
    Object.defineProperty(replacement,'__dwBatch100',{value:true});
    owner.fetchMessages=replacement;
    if(owner.fetchMessages!==replacement){state.status='controller-not-writable';publish();return true}
    controller=owner;nativeFetch=original;state.status='active';publish();return true;
  }
  // Use only the identified controller in the captured Webpack build.
  // No token access, raw request interception or source evaluation.
  let attempts=0,done=false;
  function start(){
    if(done)return;
    attempts++;state.attempts=attempts;
    try{
      const chunk=window.webpackChunkdiscord_app;state.webpackPresent=Array.isArray(chunk);publish();
      if(Array.isArray(chunk)&&chunk.push!==Array.prototype.push){
        chunk.push([['dw-batch-100-'+Date.now()+'-'+attempts],{},req=>{if(!done)done=install(req)}]);
      }
    }catch{state.status='installation-error';publish();done=true}
    if(!done&&attempts<6)setTimeout(start,300*attempts);
    else if(!done){state.status='runtime-unavailable';publish()}
  }
  publish();start();
})();
