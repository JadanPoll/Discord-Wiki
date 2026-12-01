// ==UserScript==
// @name         Discord Wiki — Native Batch 100
// @namespace    https://github.com/JadanPoll/Discord-Wiki
// @version      0.2.0
// @description  Increase the selected channel's native history batch to 100. No extra requests or credentials; selected-channel store snapshots for Wiki.
// @match        https://discord.com/channels/*
// @run-at       document-end
// @inject-into  page
// @grant        none
// @noframes
// ==/UserScript==
(function(){
  'use strict';
  if(window.top!==window.self)return;
  const TARGET=100,MODULE=138399,ATTR='data-dw-native-batch';
  const state={version:'0.2.0',status:'waiting',target:TARGET,matched:0,changed:0,skipped:0,last:null};
  function publish(){document.documentElement?.setAttribute(ATTR,JSON.stringify(state))}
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
  let storeRuntime=null;
  function readStore(){
    const route=/^\/channels\/(\d{15,22})\/(\d{15,22})(?:\/|$)/.exec(location.pathname);
    if(!route||document.documentElement.getAttribute('data-dw-batch-mode')==='off')return {status:'inactive',rows:[]};
    const req=storeRuntime;
    if(!req)return {status:'runtime-unavailable',rows:[]};
    const factory=req.m?.[STORE];
    if(typeof factory!=='function'||!['MessageStore','getMessages','hasMoreBefore','hasMoreAfter'].every(k=>Function.prototype.toString.call(factory).includes(k)))return {status:'unrecognized-store',rows:[]};
    const store=(req.c?.[STORE]?.exports||req(STORE))?.A;
    if(typeof store?.getMessages!=='function')return {status:'store-unavailable',rows:[]};
    const collection=store.getMessages(route[2]);
    const items=Array.isArray(collection)?collection:typeof collection?.toArray==='function'?collection.toArray():Array.isArray(collection?._array)?collection._array:Array.isArray(collection?.messages)?collection.messages:null;
    if(!Array.isArray(items))return {status:'unknown-collection',rows:[]};
    const rows=[];let chars=0;
    for(const m of items){
      if(!m||!/^\d{15,22}$/.test(m.id)||String(m.channel_id??m.channelId)!==route[2]||![0,19].includes(m.type)||m.blocked||m.deleted||m.state==='SENDING'||m.state==='SEND_FAILED')continue;
      const raw=typeof m.content==='string'?m.content:'';
      // Native rendering remains the authority for spoilers, media and other
      // rich accessories. Never expose unrevealed spoiler text through Wiki.
      const content=raw.replace(/\|\|[\s\S]*?(?:\|\||$)/g,'[spoiler]');
      if(!content.trim())continue;
      if(rows.length>=1200||chars+content.length>1000000)break;
      chars+=content.length;
      rows.push({id:m.id,text:content,author:m.author?.globalName??m.author?.global_name??m.author?.username??null,attachments:Array.isArray(m.attachments)?m.attachments.length:0});
    }
    return {status:'ok',channel:route[2],count:items.length,hasMoreBefore:typeof collection?.hasMoreBefore==='boolean'?collection.hasMoreBefore:null,hasMoreAfter:typeof collection?.hasMoreAfter==='boolean'?collection.hasMoreAfter:null,rows};
  }
  document.documentElement.addEventListener(READ,()=>{
    let result;
    try{result=readStore()}catch(e){result={status:'store-read-error',error:e?.name||'Error',rows:[]}}
    document.documentElement.setAttribute(PAYLOAD,JSON.stringify(result));
  });
  function install(req){
    if(typeof req!=='function'||!req.m)return false;
    storeRuntime=req;
    const factory=req.m[MODULE];
    if(typeof factory!=='function'||!Function.prototype.toString.call(factory).includes('LOAD_MESSAGES_SUCCESS_CACHED')){
      state.status='unrecognized-build';publish();return true;
    }
    const owner=req(MODULE)?.A;
    if(owner?.fetchMessages?.__dwBatch100){state.status='already-installed';publish();return true}
    const original=owner?.fetchMessages;
    if(!knownController(original)){state.status='unrecognized-controller';publish();return true}
    const replacement=wrap(owner,original);
    Object.defineProperty(replacement,'__dwBatch100',{value:true});
    owner.fetchMessages=replacement;
    if(owner.fetchMessages!==replacement){state.status='controller-not-writable';publish();return true}
    state.status='active';publish();return true;
  }
  // Use only the identified controller in the captured Webpack build.
  // No token access, request interception, source evaluation or network calls.
  let attempts=0,done=false;
  function start(){
    if(done)return;
    attempts++;
    try{
      const chunk=window.webpackChunkdiscord_app;
      if(Array.isArray(chunk)&&chunk.push!==Array.prototype.push){
        chunk.push([['dw-batch-100-'+Date.now()+'-'+attempts],{},req=>{if(!done)done=install(req)}]);
      }
    }catch{state.status='installation-error';publish();done=true}
    if(!done&&attempts<6)setTimeout(start,300*attempts);
    else if(!done){state.status='runtime-unavailable';publish()}
  }
  publish();start();
})();
