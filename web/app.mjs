import {pack,compare} from '../core.mjs';
const $=id=>document.getElementById(id);
function act(f){return async()=>{try{await f()}catch(e){$('status').textContent=e.message}}}
function read(){return {before:$('before').value,after:$('after').value,fps:$('fps').value,format:'pngspeak'}}
function save(s){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([b],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download='conform-evidence.zip';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('sample').onclick=()=>{$('fps').value='24';$('before').value='TITLE: Before\nFCM: NON-DROP FRAME\n001 AX V C 00:00:00:00 00:00:05:00 01:00:00:00 01:00:05:00';$('after').value='TITLE: After\nFCM: NON-DROP FRAME\n001 AX V C 00:00:00:00 00:00:03:00 01:00:00:00 01:00:03:00\n002 BX V C 00:00:00:00 00:00:02:00 01:00:03:00 01:00:05:00'};
for(const id of ['before','after'])$(id+'File').onchange=act(async()=>{const f=$(id+'File').files[0];if(!f||f.size>131072)throw Error('EDL exceeds limit');$(id).value=await f.text()});
$('local').onclick=act(async()=>{const v=read(),r=await pack(v,false);$('status').textContent=JSON.stringify(r.report,null,2);save(r.zipBase64)});
async function post(path,session){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...(session?{'stripe-checkout-session':session}:{})},body:JSON.stringify(read())});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
$('checkout').onclick=act(async()=>{compare(read());const r=await post('/v1/checkout');$('pay').href=r.checkoutUrl;$('pay').hidden=false;$('session').value=r.sessionId});
$('verify').onclick=act(async()=>{const r=await post('/v1/stripe-report',$('session').value);save(r.zipBase64)});
$('sample').click();
