import {zipSync,strToU8} from 'fflate';
import {buildVerifiedMediaCapsule} from './media-capsule.mjs';
import {bytesToBase64,decodeLoafText,decodeLoafVisualShards} from './binary-formats.mjs';
const rates={'24':{n:24},'25':{n:25},'30':{n:30},'29.97df':{n:30,drop:true}};
function rate(fps){const r=Object.hasOwn(rates,String(fps))?rates[String(fps)]:null;if(!r)throw Error('Use 24, 25, 30 or 29.97df');return r}
export function toFrame(tc,fps){
 const r=rate(fps),m=/^(\d\d):(\d\d):(\d\d)([:;])(\d\d)$/.exec(tc);
 if(!m)throw Error('Invalid timecode '+tc);
 const [h,min,s,f]=[+m[1],+m[2],+m[3],+m[5]];
 if(h>23||min>59||s>59||f>=r.n||m[4]!== (r.drop?';':':')||r.drop&&min%10!==0&&s===0&&f<2)throw Error('Invalid timecode '+tc);
 const minutes=h*60+min;
 return ((h*3600+min*60+s)*r.n+f)-(r.drop?2*(minutes-Math.floor(minutes/10)):0);
}
export function toTimecode(frame,fps){
 const r=rate(fps),day=r.n*86400-(r.drop?2592:0);
 if(!Number.isInteger(frame)||frame<0||frame>=day)throw Error('Frame outside timecode day');
 let n=frame;
 if(r.drop){const blocks=Math.floor(n/17982),rem=n%17982;n+=18*blocks+2*Math.max(0,Math.floor((rem-2)/1798))}
 const f=n%r.n,s=Math.floor(n/r.n)%60,m=Math.floor(n/r.n/60)%60,h=Math.floor(n/r.n/3600);
 return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':')+(r.drop?';':':')+String(f).padStart(2,'0');
}
export function parseEdl(text,fps){
 const r=rate(fps);if(typeof text!=='string'||text.length>131072)throw Error('EDL exceeds limit');
 const events=[],ids=new Set();
 for(const [i,raw] of text.split(/\r?\n/).entries()){
  const line=raw.trim();if(!line||line.startsWith('*')||/^TITLE:/i.test(line))continue;
  if(/^FCM:/i.test(line)){if(r.drop?!/^FCM:\s*DROP FRAME$/i.test(line):!/^FCM:\s*NON-DROP FRAME$/i.test(line))throw Error('FCM conflicts with selected rate');continue}
  const m=/^(\d{1,6})\s+(\S+)\s+V\s+C\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)$/.exec(line);
  if(!m)throw Error('Unsupported EDL line '+(i+1)+' (only video cuts are supported)');
  const [,id,reel,si,so,ri,ro]=m;if(ids.has(id))throw Error('Duplicate event number');ids.add(id);
  const sourceIn=toFrame(si,fps),sourceOut=toFrame(so,fps),recordIn=toFrame(ri,fps),recordOut=toFrame(ro,fps);
  if(sourceOut<=sourceIn||recordOut<=recordIn||sourceOut-sourceIn!==recordOut-recordIn)throw Error('Invalid or retimed event '+id);
  events.push({id,reel,sourceIn,sourceOut,recordIn,recordOut});if(events.length>500)throw Error('EDL exceeds 500 events');
 }
 if(!events.length)throw Error('No video cuts found');
 events.sort((a,b)=>a.recordIn-b.recordIn);
 for(let i=1;i<events.length;i++)if(events[i].recordIn<events[i-1].recordOut)throw Error('Overlapping record events');
 return events;
}
export function compare(input){
 const fps=input?.fps??'24',a=parseEdl(input?.before,fps),b=parseEdl(input?.after,fps);
 const cuts=[...new Set([...a,...b].flatMap(e=>[e.recordIn,e.recordOut]))].sort((x,y)=>x-y),changes=[];
 let ai=0,bi=0,unchanged=0;
 const at=(events,index,start)=>{while(index<events.length&&events[index].recordOut<=start)index++;return [index,events[index]?.recordIn<=start?events[index]:null]};
 const segment=(e,start)=>e?{reel:e.reel,sourceIn:toTimecode(e.sourceIn+start-e.recordIn,fps)}:null;
 for(let i=0;i<cuts.length-1;i++){
  const start=cuts[i],end=cuts[i+1];let x,y;[ai,x]=at(a,ai,start);[bi,y]=at(b,bi,start);
  if(!x&&!y)continue;
  const old=segment(x,start),current=segment(y,start);
  const same=old&&current&&old.reel===current.reel&&old.sourceIn===current.sourceIn;
  if(same){unchanged+=end-start;continue}
  changes.push({type:!x?'insert':!y?'remove':'replace',recordIn:toTimecode(start,fps),recordOut:toTimecode(end,fps),frames:end-start,before:old,after:current});
 }
 return {schema:'editorial-conform-review-v1',fps,unchangedFrames:unchanged,changes,limitations:['Compares source reel and timecode mapping at record positions. A move may appear as a removal and insertion.','Only straight video cuts at a single declared rate are supported. Transitions, audio tracks, retimes and midnight rollover require manual review.']};
}
export async function pack(input,carrier=true){
 const report=compare(input),json=JSON.stringify(report,null,2);
 const cell=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const csv=[['type','record_in','record_out','frames','before_reel','before_source_in','after_reel','after_source_in'],...report.changes.map(c=>[c.type,c.recordIn,c.recordOut,c.frames,c.before?.reel,c.before?.sourceIn,c.after?.reel,c.after?.sourceIn])].map(r=>r.map(cell).join(',')).join('\r\n');
 const files={'conform-report.json':strToU8(json),'change-list.csv':strToU8(csv)};let capsule=null;
 if(carrier){
  const format=input.format??'pngspeak';
  const r=await buildVerifiedMediaCapsule({format,title:'Editorial conform review',files:[{path:'conform/report.json',dataBase64:bytesToBase64(strToU8(json))},{path:'conform/changes.csv',dataBase64:bytesToBase64(strToU8(csv))}]});
  files['conform.loaf']=strToU8(r.loaf.text);
  for(const s of r.carrier.shards)files['carrier-'+s.index+(format==='pngspeak'?'.png':'.gif')]=Uint8Array.from(atob(s.dataBase64),c=>c.charCodeAt(0));
  capsule={verified:r.verified,format,shards:r.carrier.totalShards};
 }
 return {report,capsule,zipBase64:bytesToBase64(zipSync(files))};
}
export async function verifyCarrier(input){
 if(input?.format==='loaf')return decodeLoafText(input.text);
 if(!['pngspeak','gptgif'].includes(input?.format)||!Array.isArray(input.shards)||input.shards.length>8)throw Error('Invalid carrier');
 return decodeLoafVisualShards(input.shards.map(dataBase64=>({dataBase64})),input.format);
}
