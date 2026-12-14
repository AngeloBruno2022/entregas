// DIÁRIO DE ROTA — aba separada das entregas. Fica todo neste arquivo para não mexer no que já funciona.
// Versão de teste: salva no celular; a subida para a planilha/Drive entra na próxima etapa.
(()=>{
const $=s=>document.querySelector(s);
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p))a in e?e[a]=v:e.setAttribute(a,v);e.append(...k.filter(x=>x!=null));return e};
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:null};
const fmt=(n,c=1)=>n==null||!isFinite(n)?'—':n.toLocaleString('pt-BR',{minimumFractionDigits:c,maximumFractionDigits:c});
const brl=n=>n==null?'—':'R$ '+fmt(n,2);
const pad=n=>String(n).padStart(2,'0');
const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const agora=()=>{const d=new Date();return`${pad(d.getHours())}:${pad(d.getMinutes())}`};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LSg=(k,d)=>{try{const v=localStorage.getItem('ae_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSs=(k,v)=>{try{localStorage.setItem('ae_'+k,JSON.stringify(v))}catch(e){}};

/* ---------- ajustes do diário (bases, estado, manutenção) ---------- */
const MANUT_PADRAO=[['Óleo do motor',5000],['Filtro de óleo',10000],['Filtro de ar',10000],['Filtro de combustível',20000],['Aditivo (arrefecimento)',40000],['Correia dentada',50000],['Rodízio dos pneus',10000],['Troca dos pneus',40000]];
let cfg=Object.assign({fixos:{},bases:[{nome:'Mercado Livre',lat:null,lng:null}],manut:MANUT_PADRAO.map(([tipo,int])=>({tipo,int,ult:null}))},LSg('diacfg',{}));
const salvarCfg=()=>LSs('diacfg',cfg);
const geoCache=LSg('geocache3',{});   // cache novo a cada mudança na busca

/* ---------- estado do dia ---------- */
const novoDia=()=>({id:Math.random().toString(36).slice(2,12),data:hoje(),horaSaida:agora(),partida:null,kmIni:'',fotoIni:null,cidades:[],prints:[],rota:null,
 abast:[],ped:[],manut:[],kmFim:'',fotoFim:null,horaCheg:'',paradas:'',pacotes:'',obs:''});
let D=novoDia(),tSalvar=null,fechados=[];
const salvar=()=>{clearTimeout(tSalvar);tSalvar=setTimeout(()=>DB.set('diario_atual',D).catch(()=>{}),300)};

/* ---------- tela ---------- */
const css=`
#dia{max-width:560px;margin:0 auto;padding:0 14px 150px}
#dia .row{display:flex;gap:8px}#dia .row>*{flex:1}
#dia .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
#dia .chips button{min-height:44px;font-size:14px;font-weight:700;background:var(--bg)}
#dia .chips button[aria-pressed=true]{background:var(--ac);border-color:var(--ac);color:#fff}
#dia .it{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--ln)}
#dia .it input,#dia .it select{min-height:44px;padding:8px}
#dia .mini{flex:0 0 auto;min-height:44px;padding:0 10px;font-size:13px}
#dia .th{width:48px;height:48px;border-radius:8px;object-fit:cover;flex:none;border:1.5px solid var(--ink)}
#dia .add{width:100%;margin-top:8px;border-style:dashed}
#dia .res{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;background:var(--pn);border-radius:12px;padding:12px 14px;margin-top:10px;font-variant-numeric:tabular-nums}
#dia .res b{text-align:right;white-space:nowrap}
#dia .prints{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:4px}
#dia .pr{position:relative;aspect-ratio:9/16;max-height:150px;border:2px dashed var(--ln);border-radius:10px;background:var(--pn);display:flex;align-items:center;justify-content:center;color:var(--mu);font-weight:700;cursor:pointer;overflow:hidden}
#dia .pr img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#dia .pr.has{border-style:solid;border-color:var(--ink)}
#dia .pr button{position:absolute;top:4px;right:4px;z-index:1;min-height:34px;width:34px;padding:0;border-radius:50%;background:var(--bg)}
#dMapa{height:260px;border-radius:12px;margin-top:10px;border:1.5px solid var(--ln)}
#dia .ok{color:var(--ok)}#dia .er{color:var(--er)}
#dia details{margin-top:22px}#dia summary{font-weight:800;cursor:pointer;padding:10px 0}
#dia .leg{font-size:14px;margin:8px 0 0;padding:0;list-style:none}#dia .leg li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px dashed var(--ln)}
#diaFoot{position:fixed;left:0;right:0;bottom:0;z-index:5;background:var(--bg);border-top:1.5px solid var(--ln);padding:10px 0 calc(10px + env(safe-area-inset-bottom))}
#diaFoot .wrap{max-width:560px;margin:0 auto;padding:0 14px}
#dFechar{width:100%;min-height:56px;border-radius:12px;background:var(--ink);color:var(--bg);font-weight:800;font-size:18px;border:0}
body:not(.dia) #dia,body:not(.dia) #diaFoot{display:none}`;
document.head.append(el('style',{},css));

const sec=(titulo,...k)=>el('section',{},el('h2',{},titulo),...k);
const campo=(rot,inp)=>el('div',{},el('label',{className:'f'},rot),inp);
const inpNum=(id,ph='')=>el('input',{id,type:'number',inputMode:'decimal',step:'any',placeholder:ph});
const btnFoto=(id)=>el('button',{type:'button',className:'mini',id},'📷 Foto');

const raiz=el('div',{id:'dia'},
 sec('Saída',
  el('div',{className:'row'},campo('Data',el('input',{id:'dData',type:'date'})),campo('Hora de saída',el('input',{id:'dHoraS',type:'time'}))),
  el('label',{className:'f'},'Ponto de partida'),el('div',{className:'chips',id:'dPartida'}),el('p',{className:'hint',id:'dPartMsg'}),
  el('label',{className:'f'},'Km inicial (painel)'),el('div',{className:'row'},inpNum('dKmIni','ex.: 85230'),btnFoto('dFotoIniB')),el('div',{id:'dFotoIni'})),
 sec('Rota do dia',
  el('label',{className:'f'},'📎 Prints da rota (até 6)'),el('div',{className:'prints',id:'dPrints'}),
  el('label',{className:'f'},'Cidades ou distritos, na ordem'),
  el('div',{className:'row'},el('input',{id:'dCid',placeholder:'ex.: Álvares Machado',autocomplete:'off'}),el('button',{type:'button',className:'mini',id:'dCidAdd'},'+ Adicionar')),
  el('p',{className:'hint'},'Dicas: o app procura primeiro perto da cidade anterior. Distrito: "Progresso, Centenário do Sul". Estado: "Cidade - PR". Se mesmo assim errar, toque em 📍 quando estiver no lugar.'),
  el('div',{id:'dCids'}),
  el('button',{type:'button',className:'add',id:'dCalc'},'🗺️ Calcular rota (ida e volta)'),
  el('p',{className:'hint',id:'dRotaMsg'},'O cálculo precisa de internet. A volta é sempre para o ponto de partida.'),
  el('div',{id:'dRota'})),
 sec('Durante o dia',
  el('label',{className:'f'},'⛽ Abastecimentos'),el('div',{id:'dAbast'}),el('button',{type:'button',className:'add',id:'dAbastAdd'},'+ Abastecimento'),
  el('label',{className:'f'},'🛣️ Pedágios'),el('div',{id:'dPed'}),el('button',{type:'button',className:'add',id:'dPedAdd'},'+ Pedágio'),
  el('label',{className:'f'},'🔧 Manutenções feitas hoje'),el('div',{id:'dManut'}),el('button',{type:'button',className:'add',id:'dManutAdd'},'+ Manutenção')),
 sec('Chegada',
  el('div',{className:'row'},campo('Km final (painel)',inpNum('dKmFim','ex.: 85410')),campo('Hora de chegada',el('input',{id:'dHoraC',type:'time'}))),
  el('div',{className:'row'},btnFoto('dFotoFimB'),el('div',{id:'dFotoFim'})),
  el('div',{className:'row'},campo('Paradas',el('input',{id:'dParadas',type:'number',inputMode:'numeric'})),campo('Pacotes',el('input',{id:'dPacotes',type:'number',inputMode:'numeric'}))),
  campo('Observação',el('textarea',{id:'dObs',rows:2}))),
 sec('Resumo do dia',el('div',{className:'res',id:'dRes'})),
 sec('Manutenção do carro',el('div',{id:'dLemb'})),
 el('details',{id:'dAjustes'},el('summary',{},'⚙️ Ajustes do diário'),el('div',{id:'dAjCorpo'})),
 sec('Dias fechados',el('div',{id:'dLista'}),el('p',{className:'hint'},'Cada dia fechado sobe sozinho para a planilha (aba "Diário de rota") e o Drive (pasta "Diário de rota"), quando houver internet. Nunca é apagado.')));
const pe=$('footer');pe.after(raiz);
raiz.after(el('div',{id:'diaFoot'},el('div',{className:'wrap'},el('p',{id:'dFechSt',style:'font-size:13px;text-align:center;margin:0 0 6px;color:var(--mu)'}),el('button',{type:'button',id:'dFechar'},'Fechar o dia'))));

/* ---------- campos simples ---------- */
const LIGA=[['dData','data'],['dHoraS','horaSaida'],['dKmIni','kmIni'],['dKmFim','kmFim'],['dHoraC','horaCheg'],['dParadas','paradas'],['dPacotes','pacotes'],['dObs','obs']];
function preencher(){LIGA.forEach(([id,k])=>$('#'+id).value=D[k]??'')}
LIGA.forEach(([id,k])=>$('#'+id).addEventListener('input',e=>{D[k]=e.target.value;if(k==='kmFim'&&D.kmFim&&!D.horaCheg){D.horaCheg=agora();$('#dHoraC').value=D.horaCheg}salvar();resumo()}));

/* ---------- fotos (usa a câmera do app) ---------- */
const foto=(titulo,cb)=>window.App&&App.capturarFoto?App.capturarFoto(titulo,cb):null;
function thumb(b,aoRemover){if(!b)return null;const u=URL.createObjectURL(b);return el('span',{style:'position:relative;display:inline-flex'},el('img',{className:'th',src:u,alt:'foto'}),
 el('button',{type:'button',className:'mini',style:'min-height:32px;margin-left:4px',onclick:aoRemover},'✕'))}
function fotosPainel(){$('#dFotoIni').replaceChildren(thumb(D.fotoIni,()=>{D.fotoIni=null;salvar();fotosPainel()})||'');
 $('#dFotoFim').replaceChildren(thumb(D.fotoFim,()=>{D.fotoFim=null;salvar();fotosPainel()})||'')}
$('#dFotoIniB').onclick=()=>foto('Painel · km inicial',b=>{D.fotoIni=b;salvar();fotosPainel()});
$('#dFotoFimB').onclick=()=>foto('Painel · km final',b=>{D.fotoFim=b;salvar();fotosPainel()});

/* ---------- prints da rota (escolhidos da galeria) ---------- */
const MAXP=6;
function prints(){
 if(!D.prints)D.prints=[];
 const box=$('#dPrints');box.innerHTML='';
 for(let i=0;i<MAXP;i++){
  const b=D.prints[i];
  const q=el('div',{className:'pr'+(b?' has':''),role:'button',tabIndex:0});
  if(b){q.append(el('img',{src:URL.createObjectURL(b),alt:'print '+(i+1)}),el('button',{type:'button','aria-label':'Remover print',onclick:e=>{e.stopPropagation();D.prints.splice(i,1);salvar();prints()}},'✕'));
   q.onclick=()=>window.open(URL.createObjectURL(b),'_blank')}
  else{q.textContent='+ '+(i+1);q.onclick=escolherPrints}
  box.append(q);
 }
}
function escolherPrints(){
 const x=el('input',{type:'file',accept:'image/*',multiple:true});
 x.onchange=async()=>{
  for(const f of [...x.files].slice(0,MAXP-D.prints.length))D.prints.push(window.App&&App.compress?await App.compress(f,2000,.8):f);
  salvar();prints();
 };
 x.click();
}

/* ---------- ponto de partida ---------- */
function partida(){
 const box=$('#dPartida');box.innerHTML='';
 cfg.bases.forEach(bs=>box.append(el('button',{type:'button','aria-pressed':D.partida?.tipo==='base'&&D.partida.nome===bs.nome,onclick:()=>{
  if(bs.lat==null){$('#dPartMsg').textContent=`A base "${bs.nome}" ainda não tem localização: salve em ⚙️ Ajustes do diário, estando lá.`;return}
  D.partida={tipo:'base',nome:bs.nome,lat:bs.lat,lng:bs.lng};D.rota=null;$('#dPartMsg').textContent='';salvar();partida();rotaTela()}},bs.nome)));
 box.append(el('button',{type:'button','aria-pressed':D.partida?.tipo==='gps',onclick:()=>{
  $('#dPartMsg').textContent='Buscando sua posição…';
  navigator.geolocation.getCurrentPosition(p=>{D.partida={tipo:'gps',nome:'Onde estou',lat:p.coords.latitude,lng:p.coords.longitude};D.rota=null;
   $('#dPartMsg').textContent=`📍 ${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)} (±${Math.round(p.coords.accuracy)} m)`;salvar();partida();rotaTela()},
   ()=>{$('#dPartMsg').textContent='Não consegui a localização. Verifique a permissão e o GPS.'},{enableHighAccuracy:true,timeout:20000})}},'📍 Onde estou'));
}

/* ---------- rota ---------- */
function cidades(){
 const box=$('#dCids');box.innerHTML='';
 D.cidades.forEach((c,i)=>box.append(el('div',{className:'it'},el('b',{style:'flex:none;width:24px'},String(i+1)),el('span',{style:'flex:1'},c),
  el('button',{type:'button',className:'mini','aria-label':'Fixar este lugar na minha posição atual',style:cfg.fixos&&cfg.fixos[chaveNome(c)]?'border-color:var(--ok)':'',onclick:()=>fixar(c)},cfg.fixos&&cfg.fixos[chaveNome(c)]?'📌':'📍'),
  el('button',{type:'button',className:'mini',disabled:i===0,onclick:()=>{[D.cidades[i-1],D.cidades[i]]=[D.cidades[i],D.cidades[i-1]];D.rota=null;salvar();cidades();rotaTela()}},'↑'),
  el('button',{type:'button',className:'mini',onclick:()=>{D.cidades.splice(i,1);D.rota=null;salvar();cidades();rotaTela()}},'✕'))));
}
// grava a posição atual do GPS para este nome: vale para todas as próximas rotas
function fixar(nome){
 const m=$('#dRotaMsg');m.textContent='Buscando sua posição…';
 navigator.geolocation.getCurrentPosition(p=>{
  cfg.fixos=cfg.fixos||{};cfg.fixos[chaveNome(nome)]={lat:p.coords.latitude,lng:p.coords.longitude,nome:nome.trim(),uf:'',cidade:'📌 fixado'};
  salvarCfg();D.rota=null;salvar();cidades();rotaTela();ajustes();
  m.textContent=`📌 "${nome}" fixado na sua posição atual (±${Math.round(p.coords.accuracy)} m). Vale para as próximas rotas.`;
 },()=>{m.textContent='Não consegui a localização. Verifique a permissão e o GPS.'},{enableHighAccuracy:true,timeout:20000});
}
function addCidade(){const v=$('#dCid').value.trim();if(!v)return;D.cidades.push(v);$('#dCid').value='';D.rota=null;salvar();cidades();rotaTela();$('#dCid').focus()}
$('#dCidAdd').onclick=addCidade;$('#dCid').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addCidade()}});

// Busca de lugares:
// 1) lugar fixado por você (📍) vale sempre;  2) "Nome - PR" limita ao estado;  3) "Distrito, Cidade" procura em volta da cidade;
// 4) sem isso, procura primeiro perto do ponto anterior da rota (aceita distrito, bairro e localidade) e só depois no país todo.
const dist=(a,b)=>Math.hypot(a.lat-b.lat,(a.lng-b.lng)*Math.cos(a.lat*Math.PI/180));
const chaveNome=t=>t.trim().toLowerCase();
async function geocode(texto,perto){
 const fixo=cfg.fixos&&cfg.fixos[chaveNome(texto)];if(fixo)return fixo;
 const m=texto.trim().match(/^(.*?)\s*(?:-|,|\/)\s*(.+)$/);
 let nome=texto.trim(),uf='',ref=null,raio=1.2;
 if(m&&/^[A-Za-z]{2}$/.test(m[2].trim())){nome=m[1].trim();uf=m[2].trim().toUpperCase()}
 else if(m&&m[2].trim().length>2){nome=m[1].trim();ref=await geocode(m[2],perto);perto=ref;raio=0.4}
 const chave=`${nome.toLowerCase()}|${uf}|${perto.lat.toFixed(2)},${perto.lng.toFixed(2)}|${raio}`;
 if(geoCache[chave])return geoCache[chave];
 const buscar=async extra=>{const r=await(await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&countrycodes=br&addressdetails=1&accept-language=pt-BR&q=${encodeURIComponent(nome)}${extra}`)).json();await sleep(1100);return r};   // o serviço gratuito pede 1 busca por segundo
 const ufDe=x=>((x.address||{})['ISO3166-2-lvl4']||'').replace('BR-','');
 const lugar=x=>['place','boundary'].includes(x.category||x.class);
 const caixa=`&viewbox=${perto.lng-raio},${perto.lat+raio},${perto.lng+raio},${perto.lat-raio}&bounded=1`;
 let r=(await buscar(caixa)).filter(lugar);                                  // perto: cidade, distrito, bairro, localidade
 if(uf)r=r.filter(x=>ufDe(x)===uf);
 if(!r.length&&!ref){r=(await buscar('&featureType=settlement')).filter(lugar);if(uf)r=r.filter(x=>ufDe(x)===uf)}   // país todo
 if(!r.length)throw new Error(`Não encontrei "${texto}". Tente "${nome}, Cidade próxima", ou toque em 📍 na lista quando estiver lá.`);
 const pts=r.map(x=>{const a=x.address||{};return{lat:+x.lat,lng:+x.lon,uf:ufDe(x),nome:x.name||a.village||a.suburb||a.town||a.city||nome,cidade:a.city||a.town||a.municipality||''}});
 const melhor=pts.sort((a,b)=>dist(a,perto)-dist(b,perto))[0];
 geoCache[chave]=melhor;LSs('geocache3',geoCache);
 return melhor;
}
$('#dCalc').onclick=async()=>{
 const m=$('#dRotaMsg');
 if(!D.partida)return m.textContent='⚠ Escolha o ponto de partida primeiro.';
 if(!D.cidades.length)return m.textContent='⚠ Adicione pelo menos uma cidade.';
 if(!navigator.onLine)return m.textContent='⚠ Sem internet: o cálculo da rota precisa de conexão.';
 try{
  m.textContent='Procurando as cidades…';
  const pts=[{nome:D.partida.nome,lat:D.partida.lat,lng:D.partida.lng}];
  for(const c of D.cidades){const g=await geocode(c,pts[pts.length-1]);pts.push({nome:g.nome,uf:g.uf,cidade:g.cidade,lat:g.lat,lng:g.lng})}   // procura perto do ponto anterior
  m.textContent='Calculando o trajeto…';
  await tracar(pts);m.textContent='✔ Rota calculada.';
 }catch(e){m.textContent='⚠ '+(e instanceof TypeError?'Sem resposta do serviço de mapas. Confira a internet.':e.message)}
};
// traça o caminho partida → pontos → volta à partida
async function tracar(pts){
 const ida=[...pts,pts[0]];
 const j=await(await fetch(`https://router.project-osrm.org/route/v1/driving/${ida.map(p=>`${p.lng},${p.lat}`).join(';')}?overview=full&geometries=geojson`)).json();
 if(j.code!=='Ok'||!j.routes?.[0])throw new Error('O serviço de rotas não respondeu. Tente de novo em instantes.');
 const R=j.routes[0];
 D.rota={km:R.distance/1000,min:R.duration/60,trechos:R.legs.map((l,i)=>({de:ida[i].nome,para:ida[i+1].nome,km:l.distance/1000})),
  geo:R.geometry.coordinates.map(([x,y])=>[y,x]),pontos:pts};
 salvar();rotaTela();
}
// ponto arrastado no mapa: guarda como lugar fixado e refaz o trajeto
async function moverPonto(i,ll){
 const m=$('#dRotaMsg'),nome=D.cidades[i-1];if(!nome)return;
 cfg.fixos=cfg.fixos||{};cfg.fixos[chaveNome(nome)]={lat:ll.lat,lng:ll.lng,nome:nome.trim(),uf:'',cidade:'📌 ajustado no mapa'};salvarCfg();
 const pts=D.rota.pontos.map(p=>({...p}));pts[i]={...pts[i],lat:ll.lat,lng:ll.lng,cidade:'📌 ajustado no mapa'};
 m.textContent=`Recalculando com o novo ponto de "${nome}"…`;
 try{await tracar(pts);cidades();ajustes();m.textContent=`📌 "${nome}" ajustado no mapa e guardado. As próximas rotas já usam este ponto.`}
 catch(e){m.textContent='⚠ '+(e instanceof TypeError?'Sem internet para recalcular. O ponto ficou guardado: toque em Calcular rota depois.':e.message)}
}
let mapa=null;
const leaflet=()=>window.L?Promise.resolve():new Promise((ok,er)=>{
 document.head.append(el('link',{rel:'stylesheet',href:'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'}));
 document.head.append(el('script',{src:'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',onload:ok,onerror:er}));});
async function rotaTela(){
 const box=$('#dRota');box.innerHTML='';if(mapa){mapa.remove();mapa=null}
 const r=D.rota;if(!r){resumo();return}
 const gm='https://www.google.com/maps/dir/'+[...r.pontos,r.pontos[0]].map(p=>`${p.lat},${p.lng}`).join('/');
 box.append(el('p',{style:'font-size:22px;font-weight:800;margin:10px 0 0'},`${fmt(r.km)} km ida e volta`),
  el('p',{className:'hint'},`~${Math.floor(r.min/60)} h ${Math.round(r.min%60)} min dirigindo · `,el('a',{href:gm,target:'_blank',rel:'noopener'},'Abrir no Google Maps')),
  el('ul',{className:'leg'},...r.trechos.map(t=>el('li',{},el('span',{},`${t.de} → ${t.para}`),el('b',{},`${fmt(t.km)} km`)))),
  el('p',{className:'hint'},'Encontradas: '+r.pontos.slice(1).map(p=>[p.nome,p.cidade&&p.cidade!==p.nome?p.cidade:'',p.uf].filter(Boolean).join(' · ')).join(' → ')),
  el('div',{id:'dMapa'}),
  el('p',{className:'hint'},'Ponto no lugar errado? Segure o número e arraste até o lugar certo: a rota é refeita e o ponto fica guardado.'));
 resumo();
 try{await leaflet();if(!document.getElementById('dMapa'))return;
  mapa=L.map('dMapa',{zoomControl:true,attributionControl:true});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(mapa);
  const linha=L.polyline(r.geo,{color:'#d9480f',weight:5}).addTo(mapa);
  r.pontos.forEach((p,i)=>{
   if(!i)return L.circleMarker([p.lat,p.lng],{radius:8,color:'#14202b',fillColor:'#d9480f',fillOpacity:1,weight:3}).addTo(mapa).bindTooltip(p.nome,{permanent:true,direction:'top',offset:[0,-8]});
   const ic=L.divIcon({className:'',iconSize:[30,30],iconAnchor:[15,15],html:`<div style="width:30px;height:30px;border-radius:50%;background:#fff;border:3px solid #14202b;display:flex;align-items:center;justify-content:center;font:800 13px system-ui;color:#14202b;box-shadow:0 2px 6px rgba(0,0,0,.35)">${i}</div>`});
   L.marker([p.lat,p.lng],{draggable:true,icon:ic,autoPan:true}).addTo(mapa).bindTooltip(p.nome,{permanent:true,direction:'top',offset:[0,-16]})
    .on('dragend',e=>moverPonto(i,e.target.getLatLng()));
  });
  mapa.fitBounds(linha.getBounds(),{padding:[24,24]});
 }catch(e){const m=document.getElementById('dMapa');if(m)m.replaceChildren(el('p',{className:'hint',style:'padding:12px'},'Mapa indisponível agora (sem internet). Os km acima continuam valendo.'))}
}

/* ---------- listas: abastecimento, pedágio, manutenção ---------- */
function lista(boxId,arr,campos,tituloFoto){
 const box=$('#'+boxId);box.innerHTML='';
 arr.forEach((it,i)=>{
  const linha=el('div',{className:'it'});
  campos.forEach(c=>{
   const inp=c.opcoes?el('select',{},...c.opcoes().map(o=>el('option',{value:o,selected:it[c.k]===o},o))):el('input',{type:'number',inputMode:'decimal',step:'any',placeholder:c.ph,value:it[c.k]??''});
   inp.style.flex=c.flex||'1';inp.setAttribute('aria-label',c.ph||c.k);
   inp.addEventListener(c.opcoes?'change':'input',()=>{it[c.k]=inp.value;if(boxId==='dManut')atualizaUltima(it);salvar();resumo()});
   linha.append(inp);
  });
  linha.append(it.foto?thumb(it.foto,()=>{it.foto=null;salvar();lista(boxId,arr,campos,tituloFoto)}):el('button',{type:'button',className:'mini',onclick:()=>foto(tituloFoto,b=>{it.foto=b;salvar();lista(boxId,arr,campos,tituloFoto)})},'📷'),
   el('button',{type:'button',className:'mini',onclick:()=>{arr.splice(i,1);salvar();lista(boxId,arr,campos,tituloFoto);resumo()}},'🗑'));
  box.append(linha);
 });
}
const C_ABAST=[{k:'litros',ph:'Litros'},{k:'valor',ph:'R$'}],C_PED=[{k:'valor',ph:'R$ do pedágio'}],
 C_MANUT=[{k:'tipo',opcoes:()=>[...cfg.manut.map(m=>m.tipo),'Outro'],flex:'2'},{k:'km',ph:'Km'},{k:'valor',ph:'R$'}];
const listas=()=>{lista('dAbast',D.abast,C_ABAST,'Cupom do abastecimento');lista('dPed',D.ped,C_PED,'Comprovante do pedágio');lista('dManut',D.manut,C_MANUT,'Nota da manutenção')};
$('#dAbastAdd').onclick=()=>{D.abast.push({litros:'',valor:'',foto:null});salvar();listas()};
$('#dPedAdd').onclick=()=>{D.ped.push({valor:'',foto:null});salvar();listas()};
$('#dManutAdd').onclick=()=>{D.manut.push({tipo:cfg.manut[0]?.tipo||'Outro',km:D.kmFim||D.kmIni||'',valor:'',foto:null});salvar();listas();D.manut.forEach(atualizaUltima)};
// registrar a manutenção zera o lembrete daquele item
function atualizaUltima(it){const m=cfg.manut.find(x=>x.tipo===it.tipo),k=num(it.km);if(m&&k!=null&&(m.ult==null||k>m.ult)){m.ult=k;salvarCfg();lembretes()}}

/* ---------- cálculos ---------- */
const soma=(a,k)=>a.reduce((s,x)=>s+(num(x[k])||0),0);
function odometro(){return Math.max(0,...[D.kmFim,D.kmIni].map(num).filter(x=>x!=null),...fechados.map(f=>num(f.kmFim)||0),...D.manut.map(m=>num(m.km)||0))||null}
async function resumo(){
 const ini=num(D.kmIni),fim=num(D.kmFim),rod=ini!=null&&fim!=null&&fim>=ini?fim-ini:null;
 const lit=soma(D.abast,'litros'),comb=soma(D.abast,'valor'),ped=soma(D.ped,'valor'),man=soma(D.manut,'valor');
 let avisos=0;try{avisos=(await DB.all()||[]).filter(o=>{const d=new Date(o.criado);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`===D.data}).length}catch(e){}
 const linhas=[['Km rodados (painel)',rod==null?'informe km inicial e final':`${fmt(rod)} km`],
  ['Km da rota planejada',D.rota?`${fmt(D.rota.km)} km`:'calcule a rota'],
  ['Diferença (painel − rota)',rod!=null&&D.rota?`${rod-D.rota.km>=0?'+':''}${fmt(rod-D.rota.km)} km`:'—'],
  ['Combustível',lit?`${fmt(lit,2)} L · ${brl(comb)}`:'—'],['Pedágios',ped?brl(ped):'—'],['Manutenções',man?brl(man):'—'],
  ['Total gasto',brl(comb+ped+man)],['Custo por km (combustível + pedágio)',rod?brl((comb+ped)/rod):'—'],
  ['Km por litro (aprox.)',rod&&lit?fmt(rod/lit):'—'],['Paradas · pacotes',`${D.paradas||'—'} · ${D.pacotes||'—'}`],['Avisos de cliente ausente neste dia',String(avisos)]];
 $('#dRes').replaceChildren(...linhas.flatMap(([a,b])=>[el('span',{},a),el('b',{},b)]));
 lembretes();
}
function lembretes(){
 const odo=odometro(),box=$('#dLemb');box.innerHTML='';
 box.append(el('p',{className:'hint'},odo?`Hodômetro mais recente: ${fmt(odo,0)} km`:'Informe o km do painel para calcular os lembretes.'));
 cfg.manut.forEach(m=>{
  let txt,cls='';
  if(m.ult==null)txt='informe o km da última troca em ⚙️ Ajustes';
  else if(odo==null)txt=`próxima aos ${fmt(m.ult+m.int,0)} km`;
  else{const f=m.ult+m.int-odo;txt=f<0?`⚠ vencida há ${fmt(-f,0)} km`:`faltam ${fmt(f,0)} km`;cls=f<0?'er':f<=500?'er':'ok'}
  box.append(el('div',{className:'it'},el('span',{style:'flex:1'},m.tipo),el('b',{className:cls},txt)));
 });
}

/* ---------- ajustes do diário ---------- */
function ajustes(){
 const c=$('#dAjCorpo');c.innerHTML='';
 c.append(el('label',{className:'f'},'Bases (ponto de partida salvo)'));
 cfg.bases.forEach((b,i)=>c.append(el('div',{className:'it'},
  el('input',{value:b.nome,style:'flex:1',oninput:e=>{b.nome=e.target.value;salvarCfg();partida()}}),
  el('button',{type:'button',className:'mini',onclick:()=>{navigator.geolocation.getCurrentPosition(p=>{b.lat=p.coords.latitude;b.lng=p.coords.longitude;salvarCfg();ajustes();partida()},()=>alertar('Não consegui a localização.'),{enableHighAccuracy:true,timeout:20000})}},b.lat==null?'📍 Salvar aqui':'📍 Atualizar'),
  el('button',{type:'button',className:'mini',onclick:()=>{cfg.bases.splice(i,1);salvarCfg();ajustes();partida()}},'🗑'))),
  el('p',{className:'hint'},'Para salvar a localização de uma base, toque em "📍 Salvar aqui" estando nela.'));
 c.append(el('button',{type:'button',className:'add',onclick:()=>{cfg.bases.push({nome:'Nova base',lat:null,lng:null});salvarCfg();ajustes();partida()}},'+ Base'),
  el('label',{className:'f'},'📌 Lugares fixados por você'),
  ...(Object.keys(cfg.fixos||{}).length?Object.entries(cfg.fixos).map(([k,f])=>el('div',{className:'it'},el('span',{style:'flex:1'},`${f.nome} · ${f.lat.toFixed(4)}, ${f.lng.toFixed(4)}`),
   el('button',{type:'button',className:'mini',onclick:()=>{delete cfg.fixos[k];salvarCfg();ajustes();cidades()}},'🗑'))):[el('p',{className:'hint'},'Nenhum. Use 📍 ao lado de uma cidade da rota, estando no lugar.')]),
  el('label',{className:'f'},'Manutenção: a cada quantos km · km da última troca'));
 cfg.manut.forEach((m,i)=>c.append(el('div',{className:'it'},
  el('input',{value:m.tipo,style:'flex:2',oninput:e=>{m.tipo=e.target.value;salvarCfg();lembretes()}}),
  el('input',{type:'number',inputMode:'numeric',value:m.int,style:'flex:1','aria-label':'a cada km',oninput:e=>{m.int=num(e.target.value)||0;salvarCfg();lembretes()}}),
  el('input',{type:'number',inputMode:'numeric',value:m.ult??'',placeholder:'última',style:'flex:1','aria-label':'km da última troca',oninput:e=>{m.ult=num(e.target.value);salvarCfg();lembretes()}}),
  el('button',{type:'button',className:'mini',onclick:()=>{cfg.manut.splice(i,1);salvarCfg();ajustes();lembretes()}},'🗑'))));
 c.append(el('button',{type:'button',className:'add',onclick:()=>{cfg.manut.push({tipo:'Novo item',int:10000,ult:null});salvarCfg();ajustes();lembretes()}},'+ Item de manutenção'),
  el('p',{className:'hint'},'Intervalos sugeridos: ajuste pelo manual do seu carro.'));
}
const alertar=t=>{$('#dFechSt').textContent=t};

/* ---------- fechar o dia ---------- */
function listaFechados(){
 const box=$('#dLista');box.innerHTML='';
 if(!fechados.length){box.append(el('p',{className:'hint'},'Nenhum dia fechado ainda.'));return}
 fechados.slice().reverse().slice(0,30).forEach(f=>{
  const ini=num(f.kmIni),fim=num(f.kmFim),rod=ini!=null&&fim!=null?fim-ini:null,g=soma(f.abast,'valor')+soma(f.ped,'valor')+soma(f.manut,'valor');
  const [a,mes,d]=f.data.split('-');
  box.append(el('div',{className:'it'},el('div',{style:'flex:1'},el('b',{},`${d}/${mes}/${a} · ${f.horaSaida||''}–${f.horaCheg||''}`),
   el('small',{style:'display:block;color:var(--mu)'},[rod!=null?`${fmt(rod)} km rodados`:null,f.rota?`rota ${fmt(f.rota.km)} km`:null,f.prints&&f.prints.length?`${f.prints.length} print${f.prints.length>1?'s':''}`:null,`gastos ${brl(g)}`,f.cidades.join(' → ')].filter(Boolean).join(' · '))),
   f.pasta?el('a',{href:f.pasta,target:'_blank',rel:'noopener',style:'color:var(--ac);font-weight:700;font-size:14px;text-decoration:none;margin-right:6px'},'📁'):null,
   el('span',{className:'pill'},f.enviado?'✔ Drive':'⏳ fila')));
 });
}
let confirmar=false;
$('#dFechar').onclick=async()=>{
 if(!confirmar){confirmar=true;alertar(!D.kmFim?'⚠ Falta o km final. Toque de novo para fechar mesmo assim.':'Toque de novo para confirmar o fechamento do dia.');setTimeout(()=>{confirmar=false},5000);return}
 confirmar=false;fechados.push(D);
 try{await DB.set('diarios',fechados)}catch(e){}
 const data=D.data;D=novoDia();await DB.set('diario_atual',D).catch(()=>{});
 tudo();alertar(`✔ Dia ${data.split('-').reverse().join('/')} fechado. Ele sobe para a planilha quando houver internet. Para uma nova saída hoje, é só preencher de novo.`);scrollTo({top:0});
 enviarDiarios();
};

/* ---------- envio dos dias fechados para a planilha (aba "Diário de rota") e o Drive ---------- */
function dadosDia(f){
 const ini=num(f.kmIni),fim=num(f.kmFim),rod=ini!=null&&fim!=null&&fim>=ini?fim-ini:null;
 const lit=soma(f.abast,'litros'),comb=soma(f.abast,'valor'),ped=soma(f.ped,'valor'),man=soma(f.manut,'valor'),r2=x=>x==null?'':Math.round(x*100)/100;
 const pts=f.rota?[...f.rota.pontos,f.rota.pontos[0]]:[];
 return{id:f.id,data:f.data,horaSaida:f.horaSaida,horaCheg:f.horaCheg,partida:f.partida?.nome||'',cidades:f.cidades.join(' → '),
  kmIni:ini??'',kmFim:fim??'',kmRod:r2(rod),kmRota:f.rota?r2(f.rota.km):'',dif:rod!=null&&f.rota?r2(rod-f.rota.km):'',
  litros:lit?r2(lit):'',comb:comb?r2(comb):'',ped:ped?r2(ped):'',
  manutTexto:f.manut.map(m=>[m.tipo,m.km&&`${m.km} km`,num(m.valor)!=null&&brl(num(m.valor))].filter(Boolean).join(' ')).join('; '),manutR:man?r2(man):'',
  total:r2(comb+ped+man),rsKm:rod?r2((comb+ped)/rod):'',kmL:rod&&lit?r2(rod/lit):'',paradas:f.paradas||'',pacotes:f.pacotes||'',obs:f.obs||'',
  rotaLink:pts.length?'https://www.google.com/maps/dir/'+pts.map(p=>`${p.lat},${p.lng}`).join('/'):''};
}
let enviandoD=false;
async function enviarDiarios(){
 const srv=(typeof SERVIDOR==='string'?SERVIDOR:'').trim(),chave=(LSg('cfg',{})||{}).chave;
 if(enviandoD||!srv||!chave||!navigator.onLine||!fechados.some(f=>!f.enviado))return;
 enviandoD=true;
 try{
  for(const f of fechados.filter(f=>!f.enviado)){
   const arq=[];const add=async(nome,b)=>{if(b)arq.push({nome,mime:'image/jpeg',b64:await paraB64(b)})};
   await add('painel_inicial',f.fotoIni);await add('painel_final',f.fotoFim);
   for(const [i,b] of (f.prints||[]).entries())await add(`print_${i+1}`,b);
   for(const [i,x] of f.abast.entries())await add(`cupom_${i+1}`,x.foto);
   for(const [i,x] of f.ped.entries())await add(`pedagio_${i+1}`,x.foto);
   for(const [i,x] of f.manut.entries())await add(`manutencao_${i+1}`,x.foto);
   const j=await(await fetch(srv,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({chave,tipo:'diario',dia:dadosDia(f),arquivos:arq})})).json().catch(()=>({ok:false}));
   if(!j.ok)throw new Error(j.erro==='chave'?'chave do servidor incorreta':'o servidor não aceitou ('+(j.erro||'atualize o servidor')+')');
   // libera as fotos do celular: o Drive já tem tudo
   Object.assign(f,{enviado:true,pasta:j.pasta||'',fotoIni:null,fotoFim:null,prints:[],abast:f.abast.map(x=>({...x,foto:null})),ped:f.ped.map(x=>({...x,foto:null})),manut:f.manut.map(x=>({...x,foto:null}))});
   await DB.set('diarios',fechados);listaFechados();
  }
  alertar('✔ Dias fechados enviados para a planilha (aba "Diário de rota").');
 }catch(e){alertar('⚠ Envio do diário pausado: '+(e instanceof TypeError?'sem conexão':e.message)+'. Tento de novo sozinho.')}
 finally{enviandoD=false}
}
addEventListener('online',enviarDiarios);setInterval(enviarDiarios,60000);

function tudo(){preencher();partida();prints();cidades();fotosPainel();listas();rotaTela();ajustes();listaFechados();resumo()}
(async()=>{
 try{fechados=await DB.get('diarios')||[];const a=await DB.get('diario_atual');if(a)D=a}catch(e){}
 tudo();enviarDiarios();
})();
})();
