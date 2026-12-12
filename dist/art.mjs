const paths={
 pulse:'<path d="M2 12h5l3-9 4 18 3-9h5"/>',
 compare:'<path d="M12 3v18M8.5 5.5h-5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h5zM15.5 5.5h5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-5z"/>',
 folder:'<path d="M3 6a2 2 0 0 1 2-2h5l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18"/>',
 info:'<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5m0-9v.25"/>',
 help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.5 9.5a2.6 2.6 0 1 1 4 2.2c-1.3.7-1.5 1.2-1.5 2m0 3h.01"/>',
 upload:'<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 15V3m-5 5 5-5 5 5"/>',
 download:'<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 3v12m-5-5 5 5 5-5"/>',
 video:'<rect x="2" y="5" width="14" height="14" rx="2.5"/><path d="m16 10 5.5-3v10L16 14z"/>',
 down:'<path d="m6 9 6 6 6-6"/>', right:'<path d="m9 6 6 6-6 6"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
 pose:'<path d="M5 8l7 2 6-5m-6 5-.5 5M6 20l5.5-5 6.5 5"/><circle cx="12" cy="5" r="2"/><g fill="currentColor" stroke="none"><circle cx="4" cy="8" r="1.8"/><circle cx="19" cy="4" r="1.8"/><circle cx="6" cy="20" r="1.8"/><circle cx="18" cy="20" r="1.8"/></g>',
 angle:'<path d="M21 19H3L17 4M11 19a8 8 0 0 0-2.6-5.8"/><circle cx="18" cy="12" r="2"/>',
 play:'<path fill="currentColor" stroke-width="2.5" d="M6 4.1 19.2 12 6 19.9z"/>',pause:'<path stroke-width="4.4" d="M7.5 5v14m9-14v14"/>',
 prev:'<path d="M5 5v14M18 5 8 12l10 7z" fill="currentColor"/>',next:'<path d="M19 5v14M6 5l10 7-10 7z" fill="currentColor"/>',
 repeat:'<path d="m15 2 4 4-4 4M5 12v-2a4 4 0 0 1 4-4h9m-9 16-4-4 4-4m10-2v2a4 4 0 0 1-4 4H6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 bulb:'<path d="M8.7 15.8C8.6 13 5.5 13 5.5 8.6a6.5 6.5 0 1 1 13 0c0 4.4-3.1 4.4-3.2 7.2zM9.5 19h5M11 22h2"/>',
 chart:'<path d="M3 4v16h18M6 15l4-5 4 3 7-8"/>',
 check:'<path d="m4 12 5 5L20 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 replay:'<path d="M3 11a9 9 0 1 1 3 8M3 5v6h6"/>',
 film:'<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/>'}
export const icon=(name)=>'<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'
// Side-view pictograms. Each is specified by head, shoulder, hip, knees,
// ankles, elbows, wrists and the ball. They mark phases, never observations.
export function figure(i){
 const d=[
 [[20,10],[18,16],[15,27],[22,33],[18,42],[14,34],[10,42],[20,23],[28,21],[23,22],[28,23],[31,19]],
 [[23,15],[20,19],[12,30],[23,32],[18,42],[18,33],[9,42],[21,27],[29,24],[25,26],[31,23],[32,21]],
 [[21,9],[19,15],[15,26],[20,32],[17,40],[13,33],[8,39],[26,18],[27,10],[24,16],[28,9],[30,7]],
 [[19,12],[18,17],[17,27],[18,34],[16,40],[14,34],[11,39],[25,13],[28,6],[23,10],[27,5],[32,4]],
 [[19,10],[18,15],[17,26],[18,34],[16,43],[15,34],[12,42],[25,11],[30,4],[23,20],[30,20],null]][i]
 const [h,s,p,k,a,l,b,e,w,f,g,ball]=d
 const limb=(arr,width,opacity=1)=>'<polyline stroke-width="'+width+'" opacity="'+opacity+'" points="'+arr.join(' ')+'"/>'
 const dot=(p,r)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="currentColor" stroke="none"/>'
 const leg=(k,a,o)=>limb([p,k],5.7,o)+limb([k,a],3.65,o)+limb([a,[a[0]+4,a[1]+1]],2.9,o)
 return '<svg viewBox="0 0 42 47" class="man" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+dot(h,3.75)+limb([s,f,g],3,.6)+leg(l,b,.65)+limb([s,p],8)+limb([p,k],7.6)+leg(k,a,1)+limb([s,e,w],3.6)+(ball?dot(ball,4.1):limb([w,[33,6]],2.1))+'</svg>'
}
