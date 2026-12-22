// Gravação de vídeo em MP4 padrão (H.264), o formato que o WhatsApp e qualquer computador aceitam.
// O Chrome grava sozinho em MP4 "fatiado" com VP9, que o WhatsApp recusa; por isso aqui o vídeo é
// codificado quadro a quadro (WebCodecs) e montado com o mp4-muxer. Se o celular não tiver isso,
// usa a gravação comum do navegador como reserva.
const Video={
 async iniciar(cv,W,H,fps=30){
  let enc=null,mux=null,alvo=null,ok=false,n=0,ultimo=-1e9;const t0=performance.now();
  if(typeof VideoEncoder!=='undefined'&&window.Mp4Muxer){
   for(const codec of ['avc1.42E028','avc1.4D4028','avc1.42E01F']){
    const conf={codec,width:W,height:H,bitrate:3000000,framerate:fps,avc:{format:'avc'}};
    try{
     if(!(await VideoEncoder.isConfigSupported(conf)).supported)continue;
     alvo=new Mp4Muxer.ArrayBufferTarget();
     mux=new Mp4Muxer.Muxer({target:alvo,video:{codec:'avc',width:W,height:H},fastStart:'in-memory',firstTimestampBehavior:'offset'});
     enc=new VideoEncoder({output:(c,m)=>{try{mux.addVideoChunk(c,m)}catch(e){ok=false}},error:()=>{ok=false}});
     enc.configure(conf);ok=true;break;
    }catch(e){ok=false}
   }
  }
  // reserva: gravação comum do navegador, sempre ligada junto
  const mt=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  const mr=new MediaRecorder(cv.captureStream(fps),mt?{mimeType:mt,videoBitsPerSecond:3000000}:{}),ch=[];
  mr.ondataavailable=e=>e.data.size&&ch.push(e.data);mr.start();
  return{
   padrao:ok,
   quadro(){   // chamado a cada desenho do canvas
    if(!ok)return;const t=performance.now();
    if(t-ultimo<1000/fps-3||enc.encodeQueueSize>4)return;
    ultimo=t;const f=new VideoFrame(cv,{timestamp:Math.round((t-t0)*1000),duration:Math.round(1e6/fps)});
    try{enc.encode(f,{keyFrame:n%fps===0});n++}catch(e){ok=false}finally{f.close()}
   },
   async parar(){
    const reserva=await new Promise(r=>{mr.onstop=()=>r(new Blob(ch,{type:mr.mimeType||'video/webm'}));mr.stop()});
    if(ok&&n>0)try{await enc.flush();mux.finalize();enc.close();return new Blob([alvo.buffer],{type:'video/mp4'})}catch(e){}
    try{enc&&enc.close()}catch(e){}
    return reserva;
   },
   cancelar(){try{mr.onstop=null;mr.stop()}catch(e){}try{enc&&enc.close()}catch(e){}}
  };
 }
};
