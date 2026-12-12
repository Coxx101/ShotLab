import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {analyze,compare,align,feedback,phase,span,angle} from '../dist/engine.mjs'
const ids=['court','jeremy','ray','edward','edward2']
const tests=ids.map((id,i)=>{
 const base='dist/media/'+id
 for(const ext of ['.mp4','.jpg','.json'])assert(existsSync(base+ext))
 const raw=JSON.parse(readFileSync(base+'.json','utf8'))
 const d=analyze(raw)
 assert.equal(d.n,[89,80,44,75,57][i])
 assert.equal(d.bounds[0],0)
 assert.equal(d.bounds[5],d.n)
 assert.equal(d.marks.length,5)
 assert.equal(phase(d,d.dip),1)
 assert.equal(phase(d,d.release),3)
 d.marks.forEach((m,j)=>assert.equal(phase(d,m),j))
 assert(Math.abs(d.duration-d.marks.reduce((a,b,j)=>a+span(d,j),0))<1e-6)
 assert.equal(compare(d,d).total,100)
 for(const a of d.angles)assert(a.every(t=>t===null||(t>=0&&t<=180)))
 console.log(id,d.n,d.bounds,d.coverage)
 return d
})
for(const a of tests)for(const b of tests){
 let prev=-1
 for(let i=0;i<a.n;i++){
  const j=align(a,b,i)
  assert(j>=prev&&j<b.n&&phase(a,i)===phase(b,j))
  prev=j
 }
 const r=compare(a,b)
 assert(r.scores.every(v=>v>=0&&v<=100))
 assert(feedback(a,b).every(t=>!t.desc.includes('NaN')))
}
assert.equal(angle([1,0],[0,0],[0,1],1280,720),90)
assert.equal(angle([1,0],[0,0],[-1,0],720,1280),180)
assert.equal(angle([0,0],[0,0],[0,1],720,1280),null)
const d=tests[0],test={width:d.width,height:d.height,fps:d.fps}
for(const frames of [Array(d.n).fill(null),Array(d.n).fill(d.frames[0]),d.frames.map((p,i)=>i%2?p:null)]){
 const invalid=analyze({...test,frames})
 assert(!invalid.bounds&&invalid.reason)
 assert.equal(compare(invalid,d),null)
}
assert.equal(compare(tests[0],tests[1]).total,83)
console.log('Verified all 25 pairings, angle geometry, missing and static frames.')
