import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { parseChatActionRangePaste, bindChatActionRangePaste } from '../modules/src/session-floor.js';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../modules/src/session-floor.js',import.meta.url),'utf8');
const dom=new JSDOM('<!doctype html><html><body></body></html>');
const notifications=[],startInput=dom.window.document.createElement('input'),endInput=dom.window.document.createElement('input');
let startEvents=0,endEvents=0;startInput.addEventListener('input',()=>startEvents++);endInput.addEventListener('input',()=>endEvents++);
function assertRange(value,start,end){const parsed=parseChatActionRangePaste(value);assert.equal(parsed?.start,String(start));assert.equal(parsed?.end,String(end));assert.equal(parsed?.error,undefined);}
assertRange('20 - 35',20,35);assertRange('20–35',20,35);assertRange('20—35',20,35);assertRange('20－35',20,35);assertRange('20−35',20,35);assertRange('00020 – 00035',20,35);assertRange('90',90,90);assertRange('0',0,0);
assert.match(parseChatActionRangePaste('35–20')?.error||'',/起始楼层不能大于结束楼层/);assert.match(parseChatActionRangePaste('9007199254740992')?.error||'',/超出有效范围/);assert.match(parseChatActionRangePaste('20–25，30–35')?.error||'',/多个不连续范围/);assert.match(parseChatActionRangePaste('20, 25, 30')?.error||'',/多个不连续范围/);assert.equal(parseChatActionRangePaste('not a range'),null);assert.equal(parseChatActionRangePaste(''),null);
const notify=(kind,message)=>notifications.push({kind,message});bindChatActionRangePaste(startInput,startInput,endInput,notify,dom.window.Event);bindChatActionRangePaste(endInput,startInput,endInput,notify,dom.window.Event);
function paste(target,text){const event=new dom.window.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(event,'clipboardData',{value:{getData:type=>type==='text/plain'?text:''}});target.dispatchEvent(event);return event;}
let event=paste(startInput,'20 – 35');assert.equal(event.defaultPrevented,true);assert.equal(startInput.value,'20');assert.equal(endInput.value,'35');assert.equal(startEvents,1);assert.equal(endEvents,1);
event=paste(endInput,'90');assert.equal(event.defaultPrevented,true);assert.equal(startInput.value,'90');assert.equal(endInput.value,'90');assert.equal(startEvents,2);assert.equal(endEvents,2);
startInput.value='4';endInput.value='8';event=paste(endInput,'20–25，30–35');assert.equal(event.defaultPrevented,true);assert.equal(startInput.value,'4');assert.equal(endInput.value,'8');assert.match(notifications.at(-1)?.message||'',/多个不连续范围/);
event=paste(startInput,'35-20');assert.equal(event.defaultPrevented,true);assert.equal(startInput.value,'4');assert.equal(endInput.value,'8');assert.match(notifications.at(-1)?.message||'',/起始楼层不能大于结束楼层/);
event=paste(startInput,'plain text');assert.equal(event.defaultPrevented,false);
assert.match(source,/bindChatActionRangePaste\(start\.input,\s*start\.input,\s*end\.input/);assert.match(source,/bindChatActionRangePaste\(end\.input,\s*start\.input,\s*end\.input/);assert.match(source,/复制的单段范围可粘贴到任一框自动拆分/);
dom.window.close();console.log('Session Floor range paste passed: either input accepts one range; single floors mirror to both fields; multi-range and invalid values are safely rejected.');
