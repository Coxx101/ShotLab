import {colors,clamp,joints,labels,align,phase,grades} from './engine.mjs'
export const deg=x=>x==null?'—':Math.round(x)+'°'
export const sec=x=>x.toFixed(2)+'s'
export const time=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+(x%60).toFixed(2).padStart(5,'0')
export function scoreBlock({scores,total}){
 let ticks=''
 for(let i=0;i<=54;i++)ticks+='<path d="M90 1v'+(i%3===0?6:3)+'" stroke="'+(i/54<=total/100?'#ed803e':'#44444b')+'" stroke-width="1.3" transform="rotate('+(i*5-135)+' 90 90)"/>'
 return '<div class="gauge"><svg viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="orange" x1="0" x2=".45" y1="0" y2="1"><stop stop-color="#ffad5c"/><stop offset="1" stop-color="#ff6026"/></linearGradient></defs>'+ticks+'<g fill="none" stroke-width="12" stroke-linecap="round" transform="rotate(135 90 90)"><circle cx="90" cy="90" r="72" pathLength="400" stroke="#34363d" stroke-dasharray="300 400"/><circle cx="90" cy="90" r="72" pathLength="400" stroke="url(#orange)" stroke-dasharray="'+(total*3)+' 400"/></g></svg><div><b>'+total+'</b><span>满分 100</span></div><strong>'+(total>=90?'高度相似':total>=75?'较为相似':total>=60?'部分相似':'差异较大')+'</strong></div><div class="bars">'+scores.map((v,i)=>'<div class="metric">'+grades[i]+'<b>'+v+'</b><div class="meter"><i style="width:'+v+'%"></i></div></div>').join('')+'</div>'
}
export function tipIcon(j){
 const p=[[[5,8],[15,17],[18,4]],[[7,3],[7,13],[20,17]],[[6,5],[18,10],[10,21]]][j]
 return '<span class="tipIcon" style="--tone:'+colors[j]+'"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><polyline points="'+p.join(' ')+'"/>'+p.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="1.65" fill="#212327"/>').join('')+['<path d="M11 13q1-2.5 5-2"/>','<path d="M7 8q5 0 5 6"/>','<path d="M13 8q-2 1-1 6"/>'][j]+'</svg></span>'
}
function canvas(el){
 const w=el.clientWidth,h=el.clientHeight,ratio=Math.min(2,devicePixelRatio||1)
 if(!w||!h)return {}
 if(el.width!==Math.round(w*ratio)||el.height!==Math.round(h*ratio)){
   el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)
 }
 const c=el.getContext('2d')
 c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h)
 return {c,w,h}
}
function path(c,pts,color,line=1,dash=[]){
 c.beginPath();c.setLineDash(dash);c.lineWidth=line;c.strokeStyle=color
 pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();c.setLineDash([])
}
function dot(c,x,y,r,color,stroke,lw=1){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()
 if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
}
function box(c,x,y,w,h,r,bg,stroke){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=bg;c.fill()
 if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke()}
}
export function drawPose(canvasEl,d,idx,show,angles,fit){
 const {c,w,h}=canvas(canvasEl)
 if(!c||!d)return
 const el=canvasEl.previousElementSibling
 const fill=fit&&w/h<2.18&&w/h>=1.76
 el.style.objectFit=fill?'cover':'contain'
 el.style.objectPosition=fill?'50% 80%':'50% 50%'
 const p=d.frames?.[idx]
 if(!p||(!show&&!angles))return
 const s=(fill?Math.max:Math.min)(w/d.width,h/d.height)
 const W=d.width*s,H=d.height*s,X=(w-W)/2,Y=(h-H)*(fill?.8:.5)
 const xy=p.map(([x,y])=>[X+x*W,Y+y*H])
 const side=d.side,scale=clamp(w/745,.72,1.28)
 const ok=i=>p[i][2]>=(d.threshold??.45)&&p[i][0]>=0&&p[i][0]<=1&&p[i][1]>=0&&p[i][1]<=1
 c.lineJoin='round';c.lineCap='round'
 if(show){
   c.shadowColor='#16110499';c.shadowBlur=3
   for(const k of [1-side,side]){
    const primary=k===side
    const col=primary?'#ff803b':'#fff9e9cc'
    const links=[[11,13],[13,15],[11,23],[23,25],[25,27],[27,31],[27,29],[29,31]]
    for(const [a,b] of links)if(ok(a+k)&&ok(b+k))path(c,[xy[a+k],xy[b+k]],col,(primary?3.2:2)*scale)
    if(!primary)for(const a of [11,23])if(ok(a)&&ok(a+1))path(c,[xy[a],xy[a+1]],col,2*scale)
    for(const a of [11,13,15,23,25,27,31])if(ok(a+k))dot(c,...xy[a+k],(primary?4.3:3.1)*scale,'#fff',primary?'#ff7432':'#eae6de',primary?1.85*scale:1)
   }
   c.shadowBlur=0
 }
 if(!angles)return
 const small=w<485
 const items=[[11,13,15],[11,23,25],[23,25,27]].map((arr,j)=>{
   const [a,b,r]=arr.map(x=>xy[x+side])
   if(d.angles[j][idx]==null)return
   const [x,y]=b,rad=16*scale,u=Math.atan2(a[1]-y,a[0]-x),v=Math.atan2(r[1]-y,r[0]-x)
   c.beginPath();c.arc(x,y,rad,u,v,Math.sin(v-u)<0);c.strokeStyle=colors[j];c.lineWidth=2*scale;c.stroke()
   const direction=(j===1?-1:1)*(xy[13+side][0]<xy[11+side][0]?-1:1)
   return {x,y,j,direction}
 }).filter(Boolean)
 const used=[]
 for(const {x,y,j,direction} of items){
   const wide=small?47:65,tall=small?22:29
   let dir=direction,ox=x+dir*(small?52:106)*scale
   if(ox<wide/2+3||ox>w-wide/2-3){dir*=-1;ox=x+dir*(small?52:106)*scale}
   ox=clamp(ox,wide/2+4,w-wide/2-4)
   let oy=clamp(y+[-19,-14,13][j]*scale,tall/2+3,h-tall/2-6)
   for(const [bx,by] of used)if(Math.abs(ox-bx)<wide&&Math.abs(oy-by)<tall+4)oy=clamp(by+tall+5,tall/2,h-tall/2)
   used.push([ox,oy])
   path(c,[[x,y],[x+dir*Math.abs(oy-y),oy],[ox,oy]],'#ffffffe5',1.25)
   dot(c,x,y,3.65*scale,colors[j],'white',1.45)
   box(c,ox-wide/2,oy-tall/2,wide,tall,6,'#101318e8','#ffffff2b')
   c.font='600 '+(small?12:15)+'px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.fillStyle=colors[j];c.fillText((small?'':joints[j]+' ')+deg(d.angles[j][idx]),ox,oy+.8)
 }
}
export function chartArea(width){return [width>550?45:33,width-17]}
export function drawChart(el,d,ref,idx,visible,ghost,hover){
 const {c,w,h}=canvas(el)
 if(!c||!d?.angles)return
 const [x0,x1]=chartArea(w),top=30,bt=h-32,scale=(x1-x0)/d.duration
 const X=i=>x0+i/d.fps*scale,Y=v=>bt-v*(bt-top)/180
 c.font='12px Arial, sans-serif';c.textBaseline='middle'
 for(const val of [0,45,90,135,180]){
   const y=Y(val)
   path(c,[[x0,y],[x1,y]],'#353840',1,[3,4]);c.textAlign='right';c.fillStyle='#969ba6';c.fillText(val+'°',x0-10,y)
 }
 let stride=[.1,.2,.25,.5,1,2,4,5,10].find(step=>d.duration/step<(x1-x0)/67)||20
 c.textAlign='center';c.fillStyle='#9a9faa'
 for(let v=0;v<d.duration-52/scale;v+=stride){
   const x=x0+v*scale;c.fillText(+v.toFixed(2)+'s',x,bt+19)
   path(c,[[x,top],[x,bt]],'#ffffff0c')
 }
 c.textAlign='right';c.fillText(sec(d.duration),x1+7,bt+19)
 if(d.bounds){
   const ph=phase(d,idx)
   for(let j=1;j<=4;j++){
    const x=X(d.bounds[j])
    path(c,[[x,top],[x,bt]],'#ffffff1a',1,[3,5])
   }
   c.fillStyle='#ff77270a';c.fillRect(X(d.bounds[ph]),top,X(d.bounds[ph+1])-X(d.bounds[ph]),bt-top)
 }
 function curve(values,j,dash){
   c.lineJoin='round';c.lineCap='round';c.strokeStyle=colors[j];c.globalAlpha=dash?.52:1
   c.lineWidth=dash?1.65:2.35;c.setLineDash(dash?[5,5]:[])
   let live=false;c.beginPath()
   values.forEach((v,i)=>{
     if(v==null){live=false;return}
     if(live)c.lineTo(X(i),Y(v));else c.moveTo(X(i),Y(v))
     live=true
   })
   if(live)c.lineTo(x1,Y(values.at(-1)))
   c.stroke();c.setLineDash([]);c.globalAlpha=1
 }
 if(ghost&&ref?.bounds&&d.bounds)visible.forEach((v,j)=>v&&curve(d.frames.map((_,i)=>ref.angles[j][align(d,ref,i)]),j,true))
 visible.forEach((v,j)=>v&&curve(d.angles[j],j,false))
 const x=X(idx),bx=clamp(x-28,x0-8,x1-48)
 path(c,[[x,top-4],[x,bt]],'#d5d8dfcc',1.2,[4,4])
 box(c,bx,0,56,22,5,'#eeeeef');c.textAlign='center';c.fillStyle='#101216';c.font='bold 12px Arial';c.fillText(sec(idx/d.fps),bx+28,12)
 visible.forEach((v,j)=>{const val=d.angles[j][idx];if(v&&val!=null)dot(c,x,Y(val),4.5,colors[j],'#f8faff',1.7)})
 if(hover!=null)path(c,[[X(hover),top],[X(hover),bt]],'#ffffff77',1)
}
