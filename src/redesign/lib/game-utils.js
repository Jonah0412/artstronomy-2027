// Small helpers shared by the planet games, the talk card visuals and the student works panel. From test page lines 1640-1653.
export function fitCanvas(c){const r=c.parentElement.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);c.width=r.width*d;c.height=r.height*d;const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);return [r.width,r.height,x]}
export function loop(fn){let on=true,t0=performance.now();(function f(t){if(!on)return;fn((t-t0)/1000,t);t0=t;requestAnimationFrame(f)})(performance.now());return()=>on=false}
export const SHAPES={star:(x,s)=>{x.beginPath();for(let i=0;i<10;i++){const r=i%2?s*.45:s,a=-Math.PI/2+i*Math.PI/5;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath()},circle:(x,s)=>{x.beginPath();x.arc(0,0,s*.8,0,6.283)},tri:(x,s)=>{x.beginPath();x.moveTo(0,-s);x.lineTo(s*.95,s*.7);x.lineTo(-s*.95,s*.7);x.closePath()},
 heart:(x,s)=>{x.beginPath();x.moveTo(0,s*.8);x.bezierCurveTo(-s*1.3,-s*.1,-s*.55,-s*1.05,0,-s*.38);x.bezierCurveTo(s*.55,-s*1.05,s*1.3,-s*.1,0,s*.8);x.closePath()},
 sparkle:(x,s)=>{x.beginPath();x.moveTo(0,-s);x.quadraticCurveTo(s*.12,-s*.12,s,0);x.quadraticCurveTo(s*.12,s*.12,0,s);x.quadraticCurveTo(-s*.12,s*.12,-s,0);x.quadraticCurveTo(-s*.12,-s*.12,0,-s);x.closePath()},
 ring:(x,s)=>{x.beginPath();x.arc(0,0,s*.85,0,6.283);x.moveTo(s*.5,0);x.arc(0,0,s*.5,0,6.283,true)},
 moon:(x,s)=>{x.beginPath();x.arc(0,0,s*.85,0,6.283);x.moveTo(s*1.05,-s*.2);x.arc(s*.35,-s*.2,s*.7,0,6.283,true)},
 diamond:(x,s)=>{x.beginPath();x.moveTo(0,-s);x.lineTo(s*.7,0);x.lineTo(0,s);x.lineTo(-s*.7,0);x.closePath()}};
export function dragify(el,{onMove,onDrop,onTap}={}){el.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();const sx=e.clientX,sy=e.clientY;let moved=false;
  const mv=ev=>{if(!moved&&Math.hypot(ev.clientX-sx,ev.clientY-sy)>5){moved=true;el.classList.add('dragging')}if(moved){el.style.transform=`translate(${ev.clientX-sx}px,${ev.clientY-sy}px) scale(1.04)`;onMove&&onMove(ev)}};
  const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);el.classList.remove('dragging');
    if(!moved){el.style.transform='';onTap&&onTap(ev);return}const keep=onDrop&&onDrop(ev);if(!keep){el.style.transition='transform .35s var(--ease)';el.style.transform='';setTimeout(()=>el.style.transition='',360)}};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)})}
export const inRect=(ev,el)=>{const r=el.getBoundingClientRect();return ev.clientX>r.left&&ev.clientX<r.right&&ev.clientY>r.top&&ev.clientY<r.bottom};
