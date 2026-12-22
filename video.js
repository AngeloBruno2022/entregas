// Gravação de vídeo em MP4 padrão (H.264 + som AAC), o formato que o WhatsApp e qualquer computador aceitam.
// O Chrome grava sozinho em MP4 "fatiado" com VP9, que o WhatsApp recusa; por isso aqui imagem e som são
// codificados (WebCodecs) e montados com o mp4-muxer. Se o celular não tiver isso, usa a gravação comum do
// navegador como reserva.
const Video={
 async iniciar(cv,W,H,fps=30,somTrack=null){
  let enc=null,aenc=null,mux=null,alvo=null,ok=false,n=0,ultimo=-1e9,leitor=null,somOk=false;const t0=performance.now();
  // som: AAC (padrão do WhatsApp); se o celular não codificar AAC, usa Opus
  let somConf=null;
  if(somTrack&&typeof AudioEncoder!=='undefined'&&typeof MediaStreamTrackProcessor!=='undefined'){
   const s=somTrack.getSettings?somTrack.getSettings():{},sr=s.sampleRate||48000,ch=s.channelCount||1;
   for(const [codec,nome] of [['mp4a.40.2','aac'],['opus','opus']]){
    const c={codec,sampleRate:sr,numberOfChannels:ch,bitrate:128000};
    try{if((await AudioEncoder.isConfigSupported(c)).supported){somConf={c,nome};break}}catch(e){}
   }
  }
  if(typeof VideoEncoder!=='undefined'&&window.Mp4Muxer){
   for(const codec of ['avc1.42E028','avc1.4D4028','avc1.42E01F']){
    const conf={codec,width:W,height:H,bitrate:3000000,framerate:fps,avc:{format:'avc'}};
    try{
     if(!(await VideoEncoder.isConfigSupported(conf)).supported)continue;
     alvo=new Mp4Muxer.ArrayBufferTarget();
     mux=new Mp4Muxer.Muxer({target:alvo,video:{codec:'avc',width:W,height:H},
      audio:somConf?{codec:somConf.nome,numberOfChannels:somConf.c.numberOfChannels,sampleRate:somConf.c.sampleRate}:undefined,
      fastStart:'in-memory',firstTimestampBehavior:'offset'});
     enc=new VideoEncoder({output:(c,m)=>{try{mux.addVideoChunk(c,m)}catch(e){ok=false}},error:()=>{ok=false}});
     enc.configure(conf);ok=true;break;
    }catch(e){ok=false}
   }
  }
  if(ok&&somConf){
   try{
    aenc=new AudioEncoder({output:(c,m)=>{try{mux.addAudioChunk(c,m)}catch(e){somOk=false}},error:()=>{somOk=false}});
    aenc.configure(somConf.c);somOk=true;
    leitor=new MediaStreamTrackProcessor({track:somTrack}).readable.getReader();
    (async()=>{while(leitor){const r=await leitor.read().catch(()=>({done:true}));if(r.done)break;
     try{if(somOk&&aenc.state==='configured')aenc.encode(r.value)}catch(e){somOk=false}finally{r.value.close()}}})();
   }catch(e){somOk=false}
  }
  // reserva: gravação comum do navegador, sempre ligada junto (com som, se houver)
  const faixas=[...cv.captureStream(fps).getVideoTracks(),...(somTrack?[somTrack]:[])];
  const mt=['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  const mr=new MediaRecorder(new MediaStream(faixas),mt?{mimeType:mt,videoBitsPerSecond:3000000,audioBitsPerSecond:128000}:{}),pedacos=[];
  mr.ondataavailable=e=>e.data.size&&pedacos.push(e.data);mr.start();
  const fecharSom=async()=>{const l=leitor;leitor=null;try{l&&await l.cancel()}catch(e){}};
  return{
   padrao:ok,som:somConf&&somConf.nome,
   quadro(){   // chamado a cada desenho do canvas
    if(!ok)return;const t=performance.now();
    if(t-ultimo<1000/fps-3||enc.encodeQueueSize>4)return;
    ultimo=t;const f=new VideoFrame(cv,{timestamp:Math.round((t-t0)*1000),duration:Math.round(1e6/fps)});
    try{enc.encode(f,{keyFrame:n%fps===0});n++}catch(e){ok=false}finally{f.close()}
   },
   async parar(){
    const reserva=await new Promise(r=>{mr.onstop=()=>r(new Blob(pedacos,{type:mr.mimeType||'video/webm'}));mr.stop()});
    await fecharSom();
    // se o som falhar no meio, a reserva (que tem som) é melhor que um MP4 mudo
    if(ok&&n>0&&(!somConf||somOk))try{
     await enc.flush();if(aenc)await aenc.flush();mux.finalize();enc.close();aenc&&aenc.close();
     return new Blob([alvo.buffer],{type:'video/mp4'});
    }catch(e){}
    try{enc&&enc.close()}catch(e){}try{aenc&&aenc.close()}catch(e){}
    return reserva;
   },
   cancelar(){fecharSom();try{mr.onstop=null;mr.stop()}catch(e){}try{enc&&enc.close()}catch(e){}try{aenc&&aenc.close()}catch(e){}}
  };
 }
};
