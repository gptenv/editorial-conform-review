import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,toFrame,toTimecode,parseEdl,pack} from './core.mjs';
import worker from './worker.mjs';
const before='001 AX V C 00:00:00:00 00:00:05:00 01:00:00:00 01:00:05:00';
const after='001 AX V C 00:00:00:00 00:00:03:00 01:00:00:00 01:00:03:00\n002 BX V C 00:00:00:00 00:00:02:00 01:00:03:00 01:00:05:00';
const input={before,after,fps:'24'};
test('compares source mapping by record frames',()=>{
 const r=compare(input);assert.equal(r.unchangedFrames,72);assert.equal(r.changes.length,1);assert.equal(r.changes[0].type,'replace');assert.equal(r.changes[0].frames,48);
});
test('drop frame boundaries round trip and invalid labels reject',()=>{
 assert.equal(toFrame('00:01:00;02','29.97df'),1800);
 assert.equal(toFrame('00:10:00;00','29.97df'),17982);
 for(const n of [0,1799,1800,17981,17982,107892,2589407])assert.equal(toFrame(toTimecode(n,'29.97df'),'29.97df'),n);
 assert.throws(()=>toFrame('00:01:00;00','29.97df'));
 assert.throws(()=>toFrame('00:00:00:00','__proto__'));
});
test('unsupported transitions and retimes reject',()=>{
 assert.throws(()=>parseEdl(before.replace(' V C ',' V D '),'24'));
 assert.throws(()=>parseEdl(before.replace('00:00:05:00','00:00:04:00'),'24'));
});
test('verified capsule and free preview',async()=>{
 const r=await pack(input,true);assert.ok(r.capsule.verified);
 const response=await worker.fetch(new Request('https://example.com/v1/preview',{method:'POST',body:JSON.stringify(input)}));assert.equal(response.status,200);
});
