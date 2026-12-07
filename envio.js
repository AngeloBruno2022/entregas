// Armazenamento no celular + envio da fila para o servidor.
// Usado pelo app (index.html) e pelo envio em segundo plano (sw.js), para os dois fazerem exatamente o mesmo.

/* ---------- armazenamento no celular (IndexedDB): rascunho + ocorrências ---------- */
const DB=(()=>{let p=null;
 const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('aviso-entrega',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('occ',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const run=(store,mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)}));
 return{get:k=>run('kv','readonly',s=>s.get(k)),set:(k,v)=>run('kv','readwrite',s=>s.put(v,k)),put:o=>run('occ','readwrite',s=>s.put(o)),one:id=>run('occ','readonly',s=>s.get(id)),all:()=>run('occ','readonly',s=>s.getAll()),del:id=>run('occ','readwrite',s=>s.delete(id))};
})();

/* ---------- envio da fila: um por vez, na ordem em que foram salvos ---------- */
const paraB64=async b=>{const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
let filaEmAndamento=null;   // evita dois envios ao mesmo tempo (app e segundo plano)
function enviarFila(srv,chave,aoAvancar){
 return filaEmAndamento||(filaEmAndamento=(async()=>{
  const L=(await DB.all()||[]).filter(o=>!o.enviadoServidor).sort((a,b)=>a.salvoEm-b.salvoEm);
  for(let i=0;i<L.length;i++){
   const o=L[i];if(aoAvancar)aoAvancar(i+1,L.length);
   const arquivos=[];
   for(let k=0;k<3;k++)if(o.fotos&&o.fotos[k])arquivos.push({tipo:['etiqueta','pacote','local'][k],mime:'image/jpeg',b64:await paraB64(o.fotos[k])});
   if(o.video)arquivos.push({tipo:'video',mime:o.video.type||'video/mp4',b64:await paraB64(o.video)});
   const {fotos,video,...occ}=o;
   const r=await fetch(srv,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({chave,occ,arquivos})});
   const j=await r.json().catch(()=>({ok:false,erro:'resposta inválida'}));
   if(!j.ok)throw new Error(j.erro==='chave'?'chave do servidor incorreta':'o servidor recusou ('+(j.erro||'erro')+')');
   const atual=await DB.one(o.id)||occ;   // mantém o que mudou no celular durante o envio (ex.: aviso reenviado)
   await DB.put({...atual,fotos:null,video:null,nFotos:arquivos.filter(a=>a.tipo!=='video').length,temVideo:!!video,enviadoServidor:true,enviadoEm:Date.now(),pasta:j.pasta||''});
  }
  return L.length;
 })().finally(()=>{filaEmAndamento=null}));
}
