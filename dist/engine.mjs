// The 2-D angle definition and quadratic Savitzky–Golay filter follow
// Ed-Zh/Basketball-Analytics, AnalyzerModule.angle_between (media/LICENSE.txt).
// Phase detection, alignment, similarity and feedback are local heuristics.
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const range=(start,end)=>Array.from({length:Math.max(0,end-start+1)},(_,i)=>start+i)
export const labels=['准备','屈膝蓄力','蹬伸起跳','投篮出手','随挥落地']
export const joints=['肘','髋','膝']
export const colors=['#ff813c','#42dec5','#71aaff']
export const grades=['肘部角度','髋部角度','膝部角度','动作节奏']
const triads=[[11,13,15],[11,23,25],[23,25,27]]
const ids=[11,13,15,23,25,27]
export function angle(a,b,c,W,H){
 const x=(a[0]-b[0])*W,y=(a[1]-b[1])*H,m=(c[0]-b[0])*W,n=(c[1]-b[1])*H
 const d=Math.hypot(x,y)*Math.hypot(m,n)
 return d<1?null:Math.acos(clamp((x*m+y*n)/d,-1,1))*180/Math.PI
}
function smooth(v){
 // Seven-point quadratic Savitzky–Golay coefficients. Leave gaps intact.
 return v.map((x,i)=>{
   if(x===null||i<3||i>v.length-4)return x
   const piece=v.slice(i-3,i+4)
   return piece.includes(null)?x:clamp([-2,3,6,7,6,3,-2].reduce((a,b,k)=>a+b*piece[k],0)/21,0,180)
 })
}
const quality=(p,k)=>p?mean(ids.map(i=>p[i+k][2])):0
const validPoint=(p,threshold)=>p&&p[2]>=threshold&&p[0]>=0&&p[0]<=1&&p[1]>=0&&p[1]<=1
export function analyze(data,side='auto'){
 const {frames:pts,width:w,height:h,fps}=data,n=pts.length
 const k=side==='auto'?+(mean(pts.map(f=>quality(f,1)))>=mean(pts.map(f=>quality(f,0)))):+side
 const angles=triads.map(t=>smooth(pts.map(p=>{
   const v=t.map(i=>p?.[i+k])
   return v.every(x=>validPoint(x,data.threshold??.45))?angle(...v,w,h):null
 })))
 const known=i=>angles.every(a=>a[i]!=null)
 const valid=range(0,n-1).filter(known)
 const result={...data,n,side:k,angles,coverage:valid.length/n,duration:data.duration||n/fps}
 const fail=msg=>({...result,reason:msg})
 if(n<12||valid.length<.65*n)return fail('可见关节不足，请确保肩、肘、腕、髋、膝、踝都在画面内。')
 const [elbow,hip,knee]=angles
 const height=i=>pts[i][11+k][1]-pts[i][15+k][1]
 const body=i=>Math.max(.03,Math.abs(pts[i][23+k][1]-pts[i][11+k][1]))
 const best=(a,fun)=>a.reduce((u,v)=>fun(u)>=fun(v)?u:v)
 const up=valid.filter(i=>height(i)>body(i)*.48&&elbow[i]>116&&i>=5&&i<n-1)
 if(!up.length)return fail('没有识别到完整的举臂和伸肘过程。')
 const high=best(up,i=>height(i)/body(i)*.7+elbow[i]/180+knee[i]/180)
 const near=up.filter(i=>Math.abs(i-high)<=fps*.38)
 const peak=best(near,i=>elbow[i]+.24*knee[i])
 const release=near.find(i=>elbow[i]>=elbow[peak]-9&&height(i)>body(i)*.50&&knee[i]>=knee[peak]-18)??peak
 const pre=valid.filter(i=>i>=2&&i<release-2&&release-i<fps*1.15)
 if(!pre.length)return fail('蓄力片段过短，请保留投篮前的准备动作。')
 const dip=best(pre,i=>-knee[i]-.15*hip[i]+(i-release)*.13)
 if(knee[release]-knee[dip]<13||elbow[release]-Math.min(...pre.map(i=>elbow[i]))<24||height(dip)>body(dip)*1.35||release>=n-2)return fail('未检测到连贯的屈膝、举臂和伸展。请选择包含一次完整投篮的片段。')
 const load=valid.filter(i=>i<dip&&dip-i<=.68*fps)
 if(!load.length)return fail('准备阶段的有效帧不足。')
 const base=best(load,i=>knee[i]+hip[i])
 const start=clamp(load.find(i=>i>=base&&knee[i]+hip[i]<knee[base]+hip[base]-9)??base,1,dip-1)
 const ext=valid.filter(i=>i>=dip&&i<=release)
 const low=best(ext,i=>-elbow[i])
 const push=clamp(ext.find(i=>i>low&&elbow[i]>=elbow[low]+(elbow[release]-elbow[low])*.23)??release-1,dip+2,release-1)
 const bounds=[0,start,dip+1,push,release+1,n]
 const portion=range(start,release)
 if(portion.filter(known).length/portion.length<.85 ||bounds.some((x,i)=>i>0&&x<=bounds[i-1]))return fail('关键动作被遮挡，无法可靠地分段。')
 return {...result,dip,release,bounds,marks:[0,dip,Math.floor((dip+1+push)/2),release,Math.floor((release+n)/2)]}
}
export function phase(d,idx){
 return d.bounds?clamp(d.bounds.findIndex(x=>x>Math.min(idx,d.n-1))-1,0,4):-1
}
export function align(a,b,i){
 const j=phase(a,i)
 if(j<0||!b.bounds)return 0
 const f=(i-a.bounds[j])/Math.max(1,a.bounds[j+1]-a.bounds[j]-1)
 return clamp(Math.round(b.bounds[j]+f*(b.bounds[j+1]-b.bounds[j]-1)),0,b.n-1)
}
export const span=(d,j)=>Math.min(d.bounds[j+1]/d.fps,d.duration)-d.bounds[j]/d.fps
export function compare(a,b){
 if(!(a?.bounds&&b?.bounds))return null
 const scores=[],diffs=[]
 for(let j=0;j<3;j++){
   const dif=[1,2,3].map(s=>{
     const frames=range(a.bounds[s],a.bounds[s+1]-1)
     const vals=frames.map(i=>[a.angles[j][i],b.angles[j][align(a,b,i)]]).filter(([x,y])=>x!=null&&y!=null).map(([x,y])=>Math.abs(x-y))
     return vals.length?mean(vals):null
   })
   if(dif.includes(null))return null
   diffs.push(mean(dif))
   scores.push(Math.round(clamp(100-mean(dif)*100/90,0,100)))
 }
 const timing=mean([1,2,3].map(j=>Math.min(span(a,j),span(b,j))/Math.max(span(a,j),span(b,j))))
 scores.push(Math.round(timing*100))
 return {scores,total:Math.round(mean(scores)),diffs}
}
export function feedback(a,b){
 const angleTip=(j,idx,ri,watch,lower,higher)=>{
  const v=Math.round(a.angles[j][idx]),r=Math.round(b.angles[j][ri]),delta=v-r
  const [title,tip]=Math.abs(delta)<6?[({0:'保持伸肘幅度',1:'保持屈髋幅度',2:'保持屈膝幅度'})[j],'两段动作的角度接近。可慢放观察相邻帧，检查过渡是否连贯。']:delta<0?lower:higher
  return {title,desc:watch+'关节角 '+v+'°，'+(delta===0?'与参考一致':('比参考'+(delta>0?'大':'小')+Math.abs(delta)+'°'))+'。',tip,idx,ri,j,v:v+'°',r:r+'°',watch}
 }
 const tips=[
  angleTip(2,a.dip,b.dip,'蓄力时膝',['减小下蹲幅度','试着把蓄力最低点稍微抬高，观察起跳与举球能否更连贯。'],['适当增加屈膝','试着在举球前多屈膝一些，再连贯地蹬伸，对比动作节奏。']),
  angleTip(0,a.release,b.release,'出手时肘',['延续出手伸展','出手时让前臂顺着投篮方向继续伸展，再自然完成随挥。'],['检查伸肘时机','慢放观察前臂伸展是否早于举球，试着让两者更连贯。']),
  angleTip(1,a.dip,b.dip,'蓄力时髋',['减少躯干前倾','试着在屈膝时略微抬起上身，比较髋部与膝部展开的顺序。'],['调整屈髋幅度','蓄力时尝试让髋部稍向后移，观察下肢伸展与举球的衔接。'])
 ]
 return tips
}
