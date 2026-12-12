import {analyze,compare,feedback,align,phase,labels,joints,colors,clamp,span,grades} from './engine.mjs'
import {drawPose,drawChart,chartArea,deg,sec,time,scoreBlock,tipIcon} from './render.mjs'
import {icon,figure} from './art.mjs'
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
all('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
const clips=[
 ['court','户外跳投','Ketut · 室外球场',25,89,57],
 ['jeremy','室内跳投','Jeremy · 室内球场',30,80,40],
 ['ray','侧面跳投','Ray · 室外球场',30,44,18],
 ['edward','原地投篮','Edward 01 · 近景',30,75,37],
 ['edward2','深蹲跳投','Edward 02 · 远景',30,57,26]
].map(([id,name,sub,fps,n,start])=>({id,name,sub,fps,n,start,url:'./media/'+id+'.mp4',poster:'./media/'+id+'.jpg',sample:true}))
const v=$('#video'),rv=$('#reference'),modal=$('#dialog'),seek=$('#seek'),chart=$('#chart'),canvas=chart.querySelector('canvas')
let cur=clips[0],ref=clips[1],mode='home',frame=0,sideBySide=false,showPose=true,showAngles=true,ghost=false,visible=[true,true,true],hover=null,rating,tips=[],pending,op=0,toastID,busy=false,played=false,wasPlaying=false
const fmtSide=d=>d.side?'右侧':'左侧'
const kind=d=>d.sample?'样例实测':d.bounds?'本地实测':d.angles?.some(s=>s.some(v=>v!=null))?'部分实测':'仅回放'
const toIndex=(d,t)=>clamp(Math.floor(t*d.fps+0.0001),0,d.n-1)
function message(t){
 const m=$('#toast');m.textContent=t;m.hidden=false
 clearTimeout(toastID);toastID=setTimeout(()=>m.hidden=true,3000)
}
async function load(d){
 if(d.loaded)return d
 const r=await fetch('./media/'+d.id+'.json')
 if(!r.ok)throw Error('样例数据加载失败，请重试。')
 Object.assign(d,analyze(await r.json()),{loaded:true})
 return d
}
function nav(){
 all('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.action===mode);b.setAttribute('aria-current',b.dataset.action===mode?'page':'false')})
 $('#library').hidden=mode!=='library';$('#work').hidden=mode==='library'
 $('#title').textContent=sideBySide?'投篮动作对比':'投篮动作分析'
 $('#insights').hidden=sideBySide;$('#comparison').hidden=!sideBySide
 $('#screen').classList.toggle('dual',sideBySide)
 $('#second').hidden=!sideBySide
}
function media(el,d){
 el.parentElement.style.setProperty('--image',d.poster?'url("'+d.poster+'")':'none')
 el.poster=d.poster||''
 if(el.getAttribute('src')!==d.url){el.src=d.url;el.load()}
}
async function select(d,reference=ref,view='home',reset=true){
 const ticket=++op;v.pause();busy=true;closeDialog()
 $('#loading').hidden=false;$('#loading').textContent='正在读取视频…'
 if(reference===d)reference=clips.find(x=>x!==d&&x.sample&&x.id==='jeremy')||clips.find(x=>x!==d&&x.sample)
 try{
  await Promise.all([load(d),load(reference)])
  if(ticket!==op)return
  cur=d;ref=reference;rating=compare(cur,ref)
  tips=rating?feedback(cur,ref):[]
  mode=view==='compare'&&rating?'compare':'home'
  sideBySide=mode==='compare';nav();if(reset){played=false;visible=[true,true,true];frame=d.start||0;ghost=false}
  $('#clipName').textContent=d.name;$('#sourceBadge').textContent=kind(d)
  $('#feedName').textContent='当前 · '+d.name;$('#refName').textContent='参考 · '+ref.name
  seek.max=d.duration;$('#duration').textContent=time(d.duration)
  media(v,d)
  if(sideBySide)media(rv,ref)
  sections();busy=false
  if(v.readyState>0)go(frame)
  else update(frame)
  if(v.readyState>=1)$('#loading').hidden=true
  if(view==='compare'&&!rating)message('当前片段缺少完整的分段数据，无法进行对比。')
 }catch(e){
  busy=false;$('#loading').textContent='读取失败，请从视频库重新选择';message(e.message)
 }
}
v.addEventListener('loadedmetadata',()=>{if(cur.loaded&&!busy)go(frame)})
v.addEventListener('loadeddata',()=>{$('#loading').hidden=true;update(frame)})
v.addEventListener('error',()=>{$('#loading').hidden=false;$('#loading').textContent='视频无法解码，请切换片段或使用兼容的浏览器。'})
rv.addEventListener('loadedmetadata',()=>update(frame))
function sections(){
 $('#stages').innerHTML=cur.bounds?labels.map((l,j)=>'<button data-action="stage" data-n="'+j+'" title="'+l+' · '+sec(cur.bounds[j]/cur.fps)+' – '+sec(Math.min(cur.duration,cur.bounds[j+1]/cur.fps))+'">'+figure(j)+'<span><b>'+l+'</b><small>'+sec(cur.marks[j]/cur.fps)+'</small></span></button>').join(''):'<div class="notice">未识别到完整的投篮阶段</div>'
 $('#scores').innerHTML=rating?scoreBlock(rating):'<p class="notice">'+esc(cur.reason||'有效关节数据不足，暂不评分。')+'</p>'
 $('#tips').innerHTML=rating?tips.map((t,i)=>'<button class="tip" data-action="tip" data-n="'+i+'">'+tipIcon(t.j)+'<span><b>'+esc(t.title)+'</b><small>'+esc(t.desc)+'</small></span>'+icon('right')+'</button>').join(''):'<p class="notice">没有足够依据生成建议。请使用单人侧面、全身入镜的投篮片段。</p><button class="outlined" data-action="retry">重新分析</button>'
 $('#trend').hidden=!cur.angles||!cur.angles.some(s=>s.some(x=>x!==null))
 $('#ghost').disabled=!rating
 $('#legend').innerHTML=joints.map((l,j)=>'<button style="--c:'+colors[j]+'" data-action="legend" data-n="'+j+'" aria-pressed="'+visible[j]+'"><i></i>'+l+'关节 <b></b></button>').join('')
 $('#meta').textContent=cur.frames?(cur.sample?'MediaPipe':'MoveNet')+' · '+fmtSide(cur)+'关节 · '+cur.fps+' 帧/秒采样 · 有效帧 '+Math.round(100*cur.coverage)+'%':''
 $('#chartRef').hidden=!rating;$('#chartRef').innerHTML='<span class="ellipsis">参考 · '+esc(ref.name)+'</span>'+icon('down')
 if(sideBySide){
  $('#comparison').innerHTML='<div class="blockTitle"><h2>'+icon('compare')+'参考动作</h2></div><button class="currentRef" data-action="reference"><strong>'+esc(ref.name)+'</strong>'+icon('down')+'</button><div class="refTable"><div><span>当前帧</span><span>当前</span><span>参考</span><span>角度差</span></div>'+joints.map((l,j)=>'<div style="--c:'+colors[j]+'"><span>'+l+'关节</span><b></b><b></b><b></b></div>').join('')+'</div><div class="pairInfo"><div>阶段时长 <span id="phaseName"></span></div><div id="actTimes"></div></div><div class="pairInfo">综合相似度 <b>'+rating.total+' / 100</b></div><p class="sub">参考视频按同一阶段的相对进度同步。图中实线为当前动作，虚线为参考动作。</p>'
 }
 chartToggle()
}
function chartToggle(){
 $('#ghost').setAttribute('aria-pressed',(sideBySide||ghost)&&!!rating);$('#ghost').disabled=sideBySide||!rating
 $('#ghost').firstChild.textContent=sideBySide?'已对齐参考':'参考曲线'
}
function update(i,exact){
 if(!cur.loaded||busy)return
 frame=clamp(i,0,cur.n-1)
 const t=exact??frame/cur.fps,j=phase(cur,frame)
 seek.value=t;seek.style.setProperty('--p',100*t/cur.duration+'%')
 $('#clock').textContent=time(t)
 $('#stageTag span').textContent=labels[j]||'动作回放'
 all('#stages button').forEach((b,n)=>{b.classList.toggle('active',n===j);b.setAttribute('aria-pressed',n===j)})
 drawPose($('#pose'),cur,frame,showPose,showAngles,cur.id==='court'&&!sideBySide)
 if(sideBySide&&rating){
  const r=align(cur,ref,frame)
  if(rv.readyState>=1&&Math.abs(rv.currentTime-r/ref.fps)>.45/ref.fps)rv.currentTime=(r+.08)/ref.fps
  drawPose($('#poseRef'),ref,r,showPose,showAngles,false)
  all('.refTable div').slice(1).forEach((row,l)=>{
    const a=cur.angles[l][frame],b=ref.angles[l][r]
    const vals=[deg(a),deg(b),a==null||b==null?'—':deg(Math.abs(Math.round(a)-Math.round(b)))]
    row.querySelectorAll('b').forEach((el,k)=>el.textContent=vals[k])
  })
  $('#phaseName').textContent=labels[j];$('#actTimes').textContent='当前 '+sec(span(cur,j))+'　 /　参考 '+sec(span(ref,j))
 }
 all('#legend b').forEach((b,k)=>b.textContent=deg(cur.angles?.[k]?.[frame]))
 paint()
}
function paint(){
 if(!cur.loaded||$('#trend').hidden)return
 chart.setAttribute('aria-valuenow',Math.round(frame/cur.n*100))
 chart.setAttribute('aria-valuetext',sec(frame/cur.fps)+' '+(labels[phase(cur,frame)]||''))
 drawChart(canvas,cur,ref,frame,visible,!!rating&&(ghost||sideBySide),hover)
}
function go(i){
 if(!cur.loaded||busy)return
 frame=clamp(i,0,cur.n-1)
 if(v.readyState>=1)v.currentTime=Math.min((frame+.035)/cur.fps,cur.duration-.0001)
 update(frame)
}
function step(i){v.pause();go(i);played=true}
let raf=0
function tick(){
 if(v.paused||busy)return
 if(!v.seeking)update(toIndex(cur,v.currentTime),Math.min(cur.duration,v.currentTime))
 raf=requestAnimationFrame(tick)
}
function setPlay(playing){
 $('#play').innerHTML=icon(playing?'pause':v.ended?'replay':'play');$('#play').setAttribute('aria-label',playing?'暂停':'播放')
}
v.onplay=()=>{cancelAnimationFrame(raf);setPlay(true);played=true;tick()}
v.onpause=()=>{cancelAnimationFrame(raf);setPlay(false)}
v.onended=()=>{setPlay(false);update(cur.n-1,cur.duration)}
v.onseeked=()=>{if(!busy&&v.readyState>=2)$('#loading').hidden=true;if(v.paused&&!busy&&!v.ended){update(toIndex(cur,v.currentTime));setPlay(false)}}
function play(){
 if(!cur.loaded||busy)return
 if(!v.paused){v.pause();return}
 if(v.ended||frame>=cur.n-1||!played)go(0)
 v.play().catch(e=>{if(e.name!=='AbortError')message('暂时无法播放该视频，请重新选择。')})
}
seek.oninput=()=>step(toIndex(cur,+seek.value))
seek.onpointerdown=()=>{wasPlaying=!v.paused;v.pause()}
seek.onchange=()=>{if(wasPlaying){wasPlaying=false;play()}}
$('#screen').onclick=e=>{if(!e.target.closest('button,.layers'))play()}
function pointer(e){
 const r=chart.getBoundingClientRect(),x=e.clientX-r.left,[a,b]=chartArea(r.width)
 hover=toIndex(cur,(x-a)/(b-a)*cur.duration)
 if(e.buttons===1||e.type==='pointerdown')step(hover)
 const el=$('#tooltip')
 el.hidden=false;el.style.top='25px';el.style.left=clamp(x+(x>r.width/2?-162:14),0,Math.max(0,r.width-158))+'px'
 const refIdx=align(cur,ref,hover)
 el.innerHTML=sec(hover/cur.fps)+' · '+(labels[phase(cur,hover)]||'当前帧')+joints.map((s,j)=>visible[j]?'<div style="color:'+colors[j]+'">'+s+'关节　'+deg(cur.angles[j][hover])+(rating&&(ghost||sideBySide)?' / '+deg(ref.angles[j][refIdx]):'')+'</div>':'').join('')
 paint()
}
chart.onpointermove=pointer
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);pointer(e)}
chart.onpointerleave=()=>{hover=null;$('#tooltip').hidden=true;paint()}
chart.onpointerup=e=>{if(e.pointerType==='touch')chart.onpointerleave()}
new ResizeObserver(()=>{if(mode!=='library')update(frame)}).observe($('#screen'))
new ResizeObserver(paint).observe(chart)
function full(){
 const p=$('#player')
 if(document.fullscreenElement)return document.exitFullscreen()
 if(p.classList.contains('expanded'))return p.classList.remove('expanded')
 if(p.requestFullscreen)p.requestFullscreen().catch(()=>p.classList.add('expanded'))
 else p.classList.add('expanded')
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){$('#rateMenu').hidden=true;$('#player').classList.remove('expanded')}
 if(modal.open||mode==='library'||e.ctrlKey||e.metaKey||e.altKey||!cur.loaded)return
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();step(frame+(e.key==='ArrowRight'?1:-1))
 }
})
function closeDialog(){if(modal.open)modal.close()}
function openDialog(title,body,wide=false){
 v.pause();$('#rateMenu').hidden=true
 modal.className=wide?'wide':''
 $('#modal').innerHTML='<div class="modHead"><h2 id="modalTitle">'+title+'</h2><button data-action="close" aria-label="关闭">'+icon('close')+'</button></div>'+body
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.addEventListener('click',e=>{if(e.target===modal)closeDialog()})
modal.addEventListener('close',()=>{if(pending&&!modal.open){pending.abort();pending=null}})
function videoCards(list=clips,purpose='select'){
 return list.map(d=>'<article class="videoCard"><button data-action="choose" data-for="'+purpose+'" data-id="'+d.id+'"><div class="thumb" style="--image:'+(d.poster?'url('+d.poster+')':'none')+'">'+(d.poster?'<img src="'+d.poster+'" alt="">':icon('film'))+'<span>'+sec(d.duration||d.n/d.fps)+'</span></div><div class="cardLabel"><b class="ellipsis">'+esc(d.name)+'</b><span class="smallTag">'+kind(d)+'</span></div><p class="sub ellipsis">'+esc(d.sub)+'</p></button>'+(mode==='library'&&!modal.open?'<button data-action="rerun" data-id="'+d.id+'">'+icon('replay')+'本地重新分析</button>':'')+'</article>').join('')
}
function library(){
 v.pause();mode='library';nav()
 $('#library').innerHTML='<div class="heading"><h1>视频库</h1><span class="sourceBadge">'+clips.length+' 个视频</span></div><p class="sub">示例包含预先提取的真实关键点。导入视频只在当前页面保留，刷新后需重新导入。</p><div class="clipList">'+videoCards()+'</div>'
}
function pick(isRef){
 openDialog(isRef?'选择参考动作':'选择分析视频','<p class="sub">'+(isRef?'切换参考动作会重新计算相似度和建议。':'样例已逐帧提取人体关键点，也可以导入自己的视频。')+'</p><div class="clipList">'+videoCards(isRef?clips.filter(d=>d!==cur&&(d.sample||d.bounds)):clips,isRef?'ref':'select')+'</div>'+(isRef?'':'<div class="rowActions"><button class="primary" data-action="import">'+icon('upload')+'导入视频</button></div>'),true)
}
function method(){
 openDialog('分析方法与数据来源',`<div class="prose"><h3>数据从哪里来</h3>
 <p>户外跳投来自 <a href="https://www.pexels.com/video/man-shooting-the-ball-to-the-basketball-ring-4742296/" target="_blank" rel="noopener">Ketut Subiyanto / Pexels</a>，选取前 3.56 秒。其余四段来自 <a href="https://github.com/Ed-Zh/Basketball-Analytics/tree/main/Videos" target="_blank" rel="noopener">Ed-Zh / Basketball-Analytics</a> 中的 Jeremy_full、Ray、Edward 1 和 Edward 2，经过剪辑、转码。视频均已静音。</p>
 <p>“样例实测”使用 MediaPipe Pose Landmarker Full 预先提取的逐帧坐标。“本地实测”由浏览器在本机运行 MoveNet SinglePose Lightning，不依赖 WebGL。不同模型与采样率会产生差异。两者都用同一套角度、分段和评分代码。模型预测并非人工标注或三维测量。没有合成曲线或随机评分。</p>
 <h3>角度与分段</h3><p>沿用原项目的向量夹角与 7 点二阶 Savitzky–Golay 平滑方法。根据可见性选取一侧的肩、肘、腕、髋、膝、踝，计算图像平面内肘、髋、膝的夹角。骨架显示原始坐标，角度标签显示平滑后的角度。MediaPipe 可见性低于 0.45、MoveNet 置信度低于 0.20 或出画的测点不参与角度计算。</p>
 <p>根据屈膝、躯干折叠、手腕抬高与肘部伸展估计五个阶段。“出手”是依据举臂后伸肘接近峰值所估计的时间段，未追踪篮球离手或实际离地时刻。非投篮动作也可能产生类似信号。</p>
 <h3>评分适用范围</h3><p>综合评分衡量与所选参考动作的相似程度。镜头角度、遮挡、同侧选择、采样率和慢放都会影响结果。参考片段仅作对照，不代表标准姿势。分数不反映命中率、运动能力或实际肌肉发力。</p>
 <p><a href="./media/LICENSE.txt" target="_blank">原项目 MIT 许可</a>　<a href="./model/LICENSE.txt" target="_blank">模型与运行库许可</a>　<a href="./fonts/LICENSE-barlow.txt" target="_blank">Barlow 字体许可</a></p></div><div class="rowActions"><button class="outlined" data-action="score">评分计算</button><button class="primary" data-action="close">知道了</button></div>`)
}
function scoring(){
 openDialog('综合评分依据','<div class="prose"><p>本课程项目将原项目的评分改为动作相似度。当前参考为 <b>'+esc(ref.name)+'</b>，更换参考后会重新计算。</p><h3>角度分</h3><p>把屈膝蓄力、蹬伸起跳和投篮出手三个阶段分别按相对进度对齐。每个关节先对各阶段计算有效帧的平均绝对角度差，再取三阶段均值 D。每项得分为 100 × (1 − D / 90°)，最低为 0。</p><h3>节奏分</h3><p>每阶段用较短时长除以较长时长，三阶段平均后乘 100。综合分为肘、髋、膝和节奏四项整数分的算术平均，四舍五入。90、75、60 分为界面分档，未做专业标定。</p>'+(rating?'<div class="detail">'+grades.map((s,j)=>'<div><span>'+s+'</span><span>'+(j<3?'平均差 '+rating.diffs[j].toFixed(1)+'°':'时长比')+'</span><b>'+rating.scores[j]+' 分</b></div>').join('')+'</div>':'')+'<p>姿态差异仅用于复盘，不能用来预测投篮命中率。</p></div><div class="rowActions"><button class="outlined" data-action="method">数据来源</button><button class="primary" data-action="reference">切换参考动作</button></div>')
}
function help(){
 openDialog('使用说明',`<div class="prose"><h3>回看一次投篮</h3><p>首次播放从片头开始。拖动进度条、点击阶段会跳到下方时间标记的代表帧，点击曲线可跳到对应帧。用空格播放或暂停，左右方向键逐帧查看。点击右上角的骨架、角度可分别隐藏标注。</p><h3>对齐两次投篮</h3><p>进入“动作对比”切换参考视频。实线代表当前动作，虚线是按阶段对齐的参考动作。点击图例可单独隐藏或恢复曲线。点击建议可定位关键帧。</p><h3>分析自己的视频</h3><p>建议使用固定侧面机位，完整拍摄一次投篮，保证全身可见。请选择 0.5–30 秒的视频，优先使用 H.264 MP4。本机最多采样 375 帧。刷新页面后本地片段会清空，可提前导出报告。</p></div><div class="rowActions"><button class="outlined" data-action="method">分析方法</button><button class="primary" data-action="close">知道了</button></div>`)
}
function tip(i){
 const t=tips[i];step(t.idx)
 openDialog(t.title,'<div class="prose"><p>'+t.desc+'以下练习仅在希望接近该参考动作时适用。</p><div class="detail"><div><span>当前 · '+sec(t.idx/cur.fps)+'</span><b>'+t.v+'</b></div><div><span>参考 · '+esc(ref.name)+' · '+sec(t.ri/ref.fps)+'</span><b>'+t.r+'</b></div></div><p>'+t.tip+' 拍摄角度不同也会产生差异。</p></div><div class="rowActions"><button class="outlined" data-action="close">查看当前帧</button><button class="primary" data-action="compare">同步对比</button></div>')
}
let chosen
function uploader(file){
 chosen=file||null
 openDialog('导入投篮视频','<button class="drop" id="drop" data-action="file">'+icon(file?'film':'upload')+'<strong>'+esc(file?file.name:'点击选择或拖放视频')+'</strong><span>'+(file?(file.size/1048576).toFixed(1)+' MB · 点击更换文件':'MP4、WebM、MOV · 建议 0.5–30 秒')+'</span></button><label class="field">分析侧别<select id="side"><option value="auto">自动选择可见侧</option><option value="1">右侧</option><option value="0">左侧</option></select></label><p class="sub">请选单人、全身可见、包含一次完整投篮的侧拍片段。视频只在本机处理，不会上传或保存到服务器。</p><div class="rowActions"><button class="outlined" data-action="close">取消</button><button class="primary" data-action="analyze" '+(file?'':'disabled')+'>开始分析</button></div>')
 const zone=$('#drop')
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('drag')}
 zone.ondragleave=()=>zone.classList.remove('drag')
 zone.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])uploader(e.dataTransfer.files[0])}
}
$('#file').onchange=e=>{const f=e.target.files[0];if(f)uploader(f);e.target.value=''}
async function analyzeFile(f,side='auto',sample){
 if(!f&&!sample)return
 const ctrl=new AbortController();pending=ctrl;const sig=ctrl.signal
 let url
 openDialog('本地视频分析','<div class="progress"><p id="status">正在读取视频…</p><progress max="1" value="0"></progress><p class="sub">首次使用会加载姿态模型。视频保留在本机。</p></div><div class="rowActions"><button class="outlined" data-action="close">取消分析</button></div>')
 try{
   if(sample){
    const r=await fetch(sample.url,{signal:sig})
    if(!r.ok)throw Error('暂时无法读取视频，请重试。')
    f=new File([await r.blob()],sample.name+'.mp4',{type:'video/mp4'})
   }
   url=URL.createObjectURL(f)
   const {extract}=await import('./local.mjs')
   sig.throwIfAborted()
   const d=await extract(url,side,(n,s)=>{if(sig.aborted)return;$('#status').textContent=s;$('progress').value=n},sig)
   sig.throwIfAborted()
   const local={...d,loaded:true,id:'user-'+Date.now(),url,name:f.name.replace(/\.[^.]+$/,'')||f.name,sub:'本地视频 · '+(d.bounds?fmtSide(d):'分析不完整'),start:d.bounds?d.bounds[3]:0,n:d.n||Math.ceil(d.duration*d.fps),poster:sample?.poster}
   clips.push(local);pending=null;chosen=null;url=null
   await select(local,ref)
   if(local.reason)openDialog(kind(local)==='部分实测'?'未能完整分段':'仅支持视频回放','<div class="prose"><p>'+esc(local.reason)+'</p><p>未生成评分或建议，也没有套用其他视频的结果。</p></div><div class="rowActions"><button class="outlined" data-action="close">查看视频</button><button class="primary" data-action="import">更换视频</button></div>')
   else message('本地分析完成 · '+d.n+' 帧 · '+fmtSide(d)+'关节')
 }catch(e){
   if(url)URL.revokeObjectURL(url)
   if(sig.aborted)return
   pending=null;openDialog('无法完成分析','<p class="notice">'+esc(e.message)+'</p><div class="rowActions"><button class="outlined" data-action="close">关闭</button><button class="primary" data-action="import">重新选择</button></div>')
 }
}
function report(){
 openDialog('导出分析报告','<div class="prose"><p>当前视频为“'+esc(cur.name)+'”，'+kind(cur)+'。报告包含数据来源和分析限制，保留本次参考设置。</p></div><div class="rowActions"><button class="outlined" data-action="csv" '+(!cur.angles?'disabled':'')+'>逐帧角度 CSV</button><button class="primary" data-action="report">'+icon('download')+'下载 HTML 报告</button></div>')
}
function download(csv){
 let str='',ext=csv?'csv':'html'
 const rows=cur.angles?cur.frames.map((_,i)=>[i+1,(i/cur.fps).toFixed(3),labels[phase(cur,i)]||'未分段',...cur.angles.map(s=>s[i]?.toFixed(2)??''),...(rating?[align(cur,ref,i)+1,...ref.angles.map(s=>s[align(cur,ref,i)]?.toFixed(2)??'')]:[])]):[]
 if(csv)str='\uFEFF'+[['帧','时间(s)','阶段','肘角(°)','髋角(°)','膝角(°)',...(rating?['对齐参考帧','参考肘角(°)','参考髋角(°)','参考膝角(°)']:[])],...rows].map(a=>a.join(',')).join('\r\n')
 else{
 const table=(heads,vals)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+vals.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 let graph=''
 if(!$('#trend').hidden){
   const c=document.createElement('canvas');c.style.cssText='position:absolute;left:-2000px;width:900px;height:260px';document.body.append(c)
   drawChart(c,cur,ref,frame,[true,true,true],false,null)
   graph='<h2>关节角度变化</h2><p>橙色为肘关节，绿色为髋关节，蓝色为膝关节。横轴为视频秒数。</p><img width="100%" style="background:#191b20;border-radius:12px" src="'+c.toDataURL()+'">';c.remove()
 }
 str='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ShotLab 投篮分析报告</title><style>body{font:16px/1.7 system-ui;max-width:900px;margin:3em auto;color:#222;padding:0 5%}b{color:#cc4b15}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}h2{margin-top:30px}img{print-color-adjust:exact}</style><b>SHOTLAB　/　BASKETBALL ANALYTICS</b><h1>投篮动作分析报告</h1><p>'+esc(cur.name)+' · '+kind(cur)+' · '+sec(cur.duration)+(cur.angles?' · '+fmtSide(cur)+' · '+cur.fps+' 帧/秒采样 · 有效帧 '+Math.round(cur.coverage*100)+'%':'')+'</p>'+
 (rating?'<h2>综合相似度 '+rating.total+' / 100</h2><p>参考动作　'+esc(ref.name)+'（'+kind(ref)+'）</p>'+table(grades,[rating.scores])+'<h2>投篮阶段</h2>'+table(['阶段','开始时间','当前时长','参考时长'],labels.map((l,i)=>[l,sec(cur.bounds[i]/cur.fps),sec(span(cur,i)),sec(span(ref,i))]))+'<h2>复盘建议</h2>'+tips.map(t=>'<p><b>'+t.title+'</b>　'+t.desc+t.tip+'</p>').join(''):'<p>暂未评分。'+esc(cur.reason||'')+'</p>')+graph+
 '<h2>分析方法与限制</h2><p>'+(cur.sample?'MediaPipe':'MoveNet')+' 关键点的二维角度经 7 点二阶平滑，出手为姿态估计。三个动作阶段对齐后，用阶段平均角度差 D 计算各关节分数 max(0, 100 − 100 × D / 90°)。节奏分为三阶段较短与较长时长比的均值乘 100。四项取整后等权平均。只衡量动作相似度，不能预测命中率或肌肉发力。视角与遮挡会造成误差。</p><p>样例来源　Ketut Subiyanto / Pexels 4742296、Ed-Zh/Basketball-Analytics（MIT）。本地实测数据由浏览器提取。</p></html>'
 }
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([str],{type:csv?'text/csv;charset=utf-8':'text/html;charset=utf-8'}))
 link.download='ShotLab-'+cur.name.replace(/[^a-z0-9_\u4e00-\u9fff-]/gi,'_')+'.'+ext
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);closeDialog()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]'),act=b?.dataset.action,n=Number(b?.dataset.n),d=clips.find(x=>x.id===b?.dataset.id)
 if(act!=='speed')$('#rateMenu').hidden=true
 if(!b||b.disabled)return
 switch(act){
 case 'close':closeDialog();break
 case 'home':select(cur,ref,'home',false);break
 case 'compare':
  if(!rating){message('请先选择可完整分段的投篮视频。');break}
  select(cur,ref,'compare',false);break
 case 'library':library();break
 case 'select':pick(false);break
 case 'reference':pick(true);break
 case 'choose':b.dataset.for==='ref'?select(cur,d,mode,false):select(d,ref,mode==='library'?'home':mode);break
 case 'rerun':analyzeFile(null,'auto',d);break
 case 'retry':analyzeFile(null,'auto',cur);break
 case 'help':help();break
 case 'method':method();break
 case 'score':scoring();break
 case 'tip':tip(n);break
 case 'import':uploader();break
 case 'file':$('#file').click();break
 case 'analyze':analyzeFile(chosen,$('#side').value);break
 case 'export':report();break
 case 'csv':download(true);break
 case 'report':download(false);break
 case 'skeleton':showPose=!showPose;b.setAttribute('aria-pressed',showPose);update(frame);break
 case 'angles':showAngles=!showAngles;b.setAttribute('aria-pressed',showAngles);update(frame);break
 case 'stage':step(cur.marks[n]);break
 case 'legend':
  if(visible[n]&&visible.filter(Boolean).length===1){message('至少保留一条关节曲线');return}
  visible[n]=!visible[n];b.setAttribute('aria-pressed',visible[n]);paint();break
 case 'ghost':ghost=!ghost;chartToggle();paint();break
 case 'play':play();break
 case 'next':step(frame+1);break
 case 'prev':step(frame-1);break
 case 'full':full();break
 case 'repeat':v.loop=!v.loop;b.setAttribute('aria-pressed',v.loop);break
 case 'speed':
  $('#rateMenu').innerHTML=[.25,.5,.75,1,1.5,2].map(r=>'<button data-action="rate" data-n="'+r+'" class="'+(v.playbackRate===r?'on':'')+'">'+r+'×</button>').join('')
  $('#rateMenu').hidden=!$('#rateMenu').hidden;break
 case 'rate':v.defaultPlaybackRate=v.playbackRate=n;$('#speed').textContent=(n===1?'1.0':n)+'×';break
 }
})
select(cur,ref)
