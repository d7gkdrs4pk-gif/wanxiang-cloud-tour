// Synthetic renderer input boundary only. This never edits a running game.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {createRelicRenderer}from'/workspace/wanxiang-cloud-tour/forest-sample/relic-render.js';
const r=createRelicRenderer(),calls=[];
const g=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,args]),set:()=>true});
const e=Object.freeze({id:91,type:'relic-shield',x:800,y:1120,t:.35,duration:.5,gain:12,shield:12});
assert.equal(r.drawEffect(g,e,{front:true,player:{x:812,y:1135},shieldCurrent:0}),true);assert.equal(calls.length,0);assert.equal(r.snapshot().suppressedShieldGainFrames,1);assert.equal(r.snapshot().lastGainSuppressed.eventId,91);
r.drawEffect(g,e,{front:true,player:{x:812,y:1135},shieldCurrent:12});assert(calls.some(([name])=>name==='ellipse'));const translated=calls.find(([name])=>name==='translate');assert.deepEqual(translated[1],[812,1135]);
const report={scope:'Synthetic renderer-only boundary, not native gameplay or a physical device',passed:true,checks:['zero real shield cancels an unexpired gain shell without drawing','positive shield still draws gain','gain follows current player foot rather than old event foot','original immutable event untouched'],zeroDrawCalls:0,sourceEvent:e};fs.writeFileSync('/workspace/qa-forest/shield-f2-8/gain-cancel-contract.json',JSON.stringify(report,null,2)+'\n');console.log('gain cancellation renderer boundary passed');
