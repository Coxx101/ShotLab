// Videos and every decoded frame stay in this browser. No inference server.
import {analyze} from './engine.mjs'
const base=new URL('./model/',import.meta.url).href
function script(file){
 return new Promise((ok,fail)=>{
  const tag=document.createElement('script')
  tag.src=base+file;tag.onload=ok;tag.onerror=()=>fail(Error('无法载入本地分析模块。'))
  document.head.appendChild(tag)
 })
}
let backend
async function init(){
 if(!window.tf)await script('tf.min.js')
 try{
  if(!tf.wasm)await script('tf-backend-wasm.min.js')
  tf.wasm.setWasmPaths(base)
  if(!await tf.setBackend('wasm'))throw Error('WebAssembly unavailable')
 }catch{await tf.setBackend('cpu')}
 await tf.ready()
 if(!window.poseDetection)await script('pose-detection.min.js')
}
async function model(){
 if(!backend)backend=init().catch(e=>{backend=null;throw e})
 await backend
 return poseDetection.createDetector(poseDetection.SupportedModels.MoveNet,{
    modelUrl:base+'model.json', modelType:poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
    enableSmoothing:true,minPoseScore:.25
 })
}
// Map the MoveNet COCO joints to the same shoulder/elbow/wrist and
// hip/knee/ankle indices as the sample landmark arrays. Leave missing
// toe/heel landmarks invisible instead of extrapolating positions.
function normalize(row,w,h){
 if(!row)return null
 const f=Array.from({length:33},()=>[0,0,0])
 for(let i=5;i<=16;i++){
  const p=row[i]
  f[i+(i<=10?6:12)]=[p.x/w,p.y/h,p.score??0]
 }
 return f
}
function at(el,event,signal){
 return new Promise((resolve,reject)=>{
   const off=()=>{clearTimeout(timer);el.removeEventListener(event,handled);el.removeEventListener('error',bad);signal.removeEventListener('abort',bad)}
   const handled=()=>{off();resolve()}
   const bad=()=>{off();reject(new Error('视频解码失败，请改用 H.264 编码的 MP4 视频。'))}
   const timer=setTimeout(bad,10000)
   el.addEventListener(event,handled);el.addEventListener('error',bad);signal.addEventListener('abort',bad,{once:true})
 })
}
export async function extract(url,side,progress,signal){
 const v=document.createElement('video')
 v.preload='auto';v.muted=true;v.playsInline=true
 const ready=at(v,'loadeddata',signal);v.src=url;await ready
 const {duration,videoWidth:width,videoHeight:height}=v
 if(!Number.isFinite(duration)||duration<=0)throw new Error('无法读取视频时长，请使用完整的 MP4 文件。')
 const meta={duration,width,height,fps:Math.min(25,Math.max(6,Math.floor(375/duration)))}
 if(duration>30||duration<.5)return {...meta,reason:'本地分析适用于 0.5 至 30 秒的片段。请裁剪成一次完整的投篮。'}
 progress(0,'正在加载本地姿态模型…')
 let landmarker
 try{
   signal.throwIfAborted()
   landmarker=await model()
   const n=Math.ceil(duration*meta.fps-1e-6),frames=[]
   const cn=document.createElement('canvas'),size=Math.min(1,720/Math.max(width,height))
   cn.width=Math.round(width*size);cn.height=Math.round(height*size)
   const ctx=cn.getContext('2d',{willReadFrequently:true})
   for(let i=0;i<n;i++){
    signal.throwIfAborted()
    if(i>0){const seek=at(v,'seeked',signal);v.currentTime=i/meta.fps;await seek}
    ctx.drawImage(v,0,0,cn.width,cn.height)
    const [row]=await landmarker.estimatePoses(cn,{},Math.round(1000*i/meta.fps))
    frames.push(normalize(row?.keypoints,cn.width,cn.height))
    progress((i+1)/n,'正在识别关键点 · '+(i+1)+' / '+n+' 帧')
   }
   return analyze({...meta,frames,threshold:.2},side)
 }catch(err){
    signal.throwIfAborted()
    console.warn('Local analysis unavailable',err)
    return {...meta,reason:landmarker?'视频抽帧或姿态推理中断。请重试或更换片段。':'未能启用本地模型。请检查网络或在新版浏览器重试。'}
 }finally{
   landmarker?.dispose();v.removeAttribute('src');v.load()
 }
}
