// The ship deck: a Why Zero style ending in ARTStronomy's brand. A white frame, glowing station dots over an orthographic three.js deck
// (Hoshi, the AR arch, the radio console, the arcade cabinet and the airlock). Tap a dot for a "try it?" card. Test page lines 1522-1592.
// Ported from r149 to r185: light intensities are multiplied by PI to keep the legacy look; colour management is off (see scene/gl.js).
import * as THREE from 'three';
import { S, GL, API, $, $$, lerp, ss, asset } from '../core.js';
import { stImg } from '../data/stickers.js';

const tmpV = new THREE.Vector3();
let deck = null;
export const getDeck = () => deck;
export const STN=[
 {k:'ar',at:[-13,0,-5],no:'STATION 01 · AR CAMERA',t:'Find the hidden Hoshi',d:'Point the camera at the poster or a Hoshi sticker at GMBB. Each one you find joins your sticker sheet.',chips:['Camera','16 stickers','Poster'],img:stImg(9),go:'Try it',fn:()=>API.openAR?.()},
 {k:'hand',at:[5,0,-13],no:'STATION 02 · HAND TRACKING',t:'Tune the sky with your hand',d:'Pinch in front of the camera and move left or right to tune the radio dial. Hold on a signal to reveal a photo.',chips:['Camera','Pinch','Radio dial'],img:asset('radio/gallery-03.webp'),go:'Try it',fn:()=>API.openScan?.()},
 {k:'game',at:[14,0,5],no:'STATION 03 · ARCADE',t:'Three mini games on board',d:'Race around the planets, save the ship in 30 seconds, or run with Hoshi across the moon.',chips:['Cosmic Racing','Spaceship Emergency','Hoshi Adventure'],img:asset('hoshi-happy.webp'),go:'Try it',fn:()=>API.openArcade?.()},
 {k:'home',at:[-3,0,15],no:'AIRLOCK · BACK TO START',t:'Fly back to the beginning',d:'Head back to the first page and watch the story again from the very first star.',chips:['Restart'],img:asset('hoshi-delighted.webp'),go:'Back to start',fn:()=>API.goHome?.()}];

export function buildDeck(){const T3=THREE,sc=new T3.Scene();sc.background=new T3.Color('#0a0f1b');
  const cam3=new T3.OrthographicCamera(-1,1,1,-1,-400,400);
  sc.add(new T3.HemisphereLight('#fffef6','#1a1640',.85*Math.PI));const dl=new T3.DirectionalLight('#ffe9a8',1.05*Math.PI);dl.position.set(30,60,25);sc.add(dl);
  const L=(c,e)=>new T3.MeshLambertMaterial({color:c,flatShading:true,emissive:e||'#000000'}),root=new T3.Group();sc.add(root);
  const add=(g,m,x,y,z,par)=>{const o=new T3.Mesh(g,m);o.position.set(x,y,z);(par||root).add(o);return o};
  // hull: an octagon deck with a gold rim and a star map on the floor
  const fc=document.createElement('canvas');fc.width=fc.height=512;{const x=fc.getContext('2d');x.fillStyle='#1b2846';x.fillRect(0,0,512,512);x.strokeStyle='rgba(255,212,0,.35)';x.lineWidth=2;for(let r=60;r<256;r+=48){x.setLineDash([6,10]);x.beginPath();x.arc(256,256,r,0,6.283);x.stroke()}x.setLineDash([]);x.strokeStyle='rgba(255,254,246,.08)';for(let i=0;i<=512;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.moveTo(0,i);x.lineTo(512,i);x.stroke()}
    x.strokeStyle='rgba(255,212,0,.55)';x.lineWidth=2;x.beginPath();[[120,330],[170,300],[230,316],[290,280],[360,300],[400,250]].forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();x.fillStyle='#fffef6';[[120,330],[170,300],[230,316],[290,280],[360,300],[400,250]].forEach(p=>{x.beginPath();x.arc(p[0],p[1],4,0,6.283);x.fill()})}
  const fl=add(new T3.CylinderGeometry(30,32,3,8),L('#16233b'),0,-1.5,0);fl.rotation.y=Math.PI/8;
  const top=add(new T3.CircleGeometry(28.5,8),new T3.MeshLambertMaterial({map:new T3.CanvasTexture(fc)}),0,.02,0);top.rotation.x=-Math.PI/2;top.rotation.z=Math.PI/8;
  const rim=add(new T3.TorusGeometry(30.6,.7,6,8),L('#ffd400','#3a3000'),0,0,0);rim.rotation.x=Math.PI/2;rim.rotation.z=Math.PI/8;
  // back wall with a long window full of stars
  const wc=document.createElement('canvas');wc.width=1024;wc.height=128;{const x=wc.getContext('2d');const g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#0a0f1b');g.addColorStop(1,'#241338');x.fillStyle=g;x.fillRect(0,0,1024,128);for(let i=0;i<260;i++){x.fillStyle=Math.random()<.2?'#ffd400':'#fffef6';x.globalAlpha=.4+Math.random()*.6;x.fillRect(Math.random()*1024,Math.random()*128,Math.random()<.1?2:1,Math.random()<.1?2:1)}x.globalAlpha=1;
    x.fillStyle='#a7c2f5';x.beginPath();x.arc(820,70,26,0,6.283);x.fill();x.fillStyle='#e9c98b';x.beginPath();x.arc(300,40,12,0,6.283);x.fill()}
  add(new T3.CylinderGeometry(30,30,15,40,1,true,Math.PI*.78,Math.PI*.94),new T3.MeshLambertMaterial({color:'#121a2e',side:T3.DoubleSide}),0,7.5,0);
  add(new T3.CylinderGeometry(29.4,29.4,7,40,1,true,Math.PI*.82,Math.PI*.86),new T3.MeshBasicMaterial({map:new T3.CanvasTexture(wc),side:T3.DoubleSide}),0,8,0);
  const wr=add(new T3.TorusGeometry(29.6,.35,4,40,Math.PI*.86),L('#e7b84a'),0,11.6,0);wr.rotation.x=Math.PI/2;wr.rotation.z=Math.PI*.32;
  const wr2=wr.clone();wr2.position.y=4.4;root.add(wr2);
  // centre: hologram tube with turning text, the pilot seat and Hoshi
  const hc=document.createElement('canvas');hc.width=1024;hc.height=64;{const x=hc.getContext('2d');x.fillStyle='rgba(0,0,0,0)';x.fillRect(0,0,1024,64);x.font='500 30px "IBM Plex Mono",monospace';x.fillStyle='#ffd400';x.textBaseline='middle';x.fillText('ARTSTRONOMY 2026 · BOARD THE SHIP · ARTSTRONOMY 2026 · BOARD THE SHIP ·',8,32)}
  const ht=new T3.CanvasTexture(hc);ht.wrapS=T3.RepeatWrapping;
  const holo=add(new T3.CylinderGeometry(6,6,2.4,48,1,true),new T3.MeshBasicMaterial({map:ht,transparent:true,side:T3.DoubleSide,blending:T3.AdditiveBlending,depthWrite:false}),0,14,0);
  // (tall glowing beam removed at Jonah's request, 20:26Z)
  add(new T3.CylinderGeometry(4.2,5,1.4,8),L('#e7b84a'),0,.7,0);add(new T3.CylinderGeometry(3.4,3.4,.3,32),L('#fff6c8','#6b5a00'),0,1.5,0);
  const seat=new T3.Group();seat.position.set(5,0,4);seat.rotation.y=-.7;root.add(seat);add(new T3.BoxGeometry(3,1,3),L('#ff6b5b'),0,2,0,seat);add(new T3.BoxGeometry(3,3.4,.8),L('#ff6b5b'),0,3.6,-1.2,seat);add(new T3.CylinderGeometry(.4,.4,1.6,8),L('#9aa3b5'),0,.8,0,seat);
  const hTex=new T3.TextureLoader().load(asset('hoshi-happy.webp'));const hos=new T3.Sprite(new T3.SpriteMaterial({map:hTex,transparent:true}));hos.scale.set(6,8,1);hos.position.set(0,6.5,0);root.add(hos);
  // station 1: AR camera arch with a lens and floating stickers
  const s1=new T3.Group();s1.position.set(...STN[0].at);root.add(s1);add(new T3.BoxGeometry(6,1,5),L('#1e2c48'),0,.5,0,s1);
  const arch=add(new T3.TorusGeometry(3.6,.45,6,24,Math.PI),L('#ffd400','#2a2200'),0,1,0,s1);arch.rotation.y=.8;
  const lens=add(new T3.CylinderGeometry(1.7,1.7,.6,24),L('#0a0f1b'),0,4.6,0,s1);lens.rotation.x=Math.PI/2;lens.rotation.z=.8;const lr=add(new T3.TorusGeometry(1.75,.25,6,24),L('#fffef6','#555'),0,4.6,0,s1);lr.rotation.y=.8;
  const stk=[1,8,12].map((n,i)=>{const m=new T3.Sprite(new T3.SpriteMaterial({map:new T3.TextureLoader().load(stImg(n))}));m.scale.set(2.6,2.6,1);s1.add(m);return m});
  // station 2: brass radio dial console with a teal face
  const s2=new T3.Group();s2.position.set(...STN[1].at);root.add(s2);add(new T3.CylinderGeometry(3.2,3.6,3,10),L('#e7b84a'),0,1.5,0,s2);const face=add(new T3.CylinderGeometry(2.7,2.7,.3,32),L('#175752','#0b3a36'),0,3.1,0,s2);
  const needle=add(new T3.BoxGeometry(.2,.2,2.4),L('#ffd400','#5a4a00'),0,3.35,0,s2);const ringH=add(new T3.TorusGeometry(2.2,.12,6,32),new T3.MeshBasicMaterial({color:'#8ff0e0'}),0,5.2,0,s2);ringH.rotation.x=Math.PI/2;
  // station 3: arcade cabinet
  const s3=new T3.Group();s3.position.set(...STN[2].at);s3.rotation.y=-.9;root.add(s3);add(new T3.BoxGeometry(4,7.4,3),L('#ff6b5b'),0,3.7,0,s3);
  const gc=document.createElement('canvas');gc.width=128;gc.height=96;{const x=gc.getContext('2d');x.fillStyle='#0d1424';x.fillRect(0,0,128,96);x.fillStyle='#ffd400';x.font='bold 22px monospace';x.fillText('PLAY',34,58);x.fillStyle='#fffef6';for(let i=0;i<14;i++)x.fillRect(Math.random()*128,Math.random()*96,2,2)}
  add(new T3.PlaneGeometry(3,2.2),new T3.MeshBasicMaterial({map:new T3.CanvasTexture(gc)}),0,5.4,1.52,s3);add(new T3.BoxGeometry(4,.5,1.6),L('#0d1424'),0,3.3,1.9,s3);add(new T3.SphereGeometry(.35,8,6),L('#ffd400'),-.8,3.9,2.2,s3);
  // airlock: a round hatch standing on the deck
  const s4=new T3.Group();s4.position.set(...STN[3].at);s4.rotation.y=.25;root.add(s4);const fr=add(new T3.TorusGeometry(3.4,.6,8,24),L('#9aa3b5'),0,3.9,0,s4);
  const dc=document.createElement('canvas');dc.width=dc.height=128;{const x=dc.getContext('2d');x.fillStyle='#fffef6';x.fillRect(0,0,128,128);x.strokeStyle='#0d1424';x.lineWidth=10;x.lineCap='round';x.beginPath();x.moveTo(84,64);x.lineTo(40,64);x.moveTo(58,44);x.lineTo(38,64);x.lineTo(58,84);x.stroke()}
  add(new T3.CircleGeometry(3,24),new T3.MeshLambertMaterial({map:new T3.CanvasTexture(dc),side:T3.DoubleSide}),0,3.9,0,s4);add(new T3.BoxGeometry(5,.6,2),L('#1e2c48'),0,.3,0,s4);
  // stars around the ship
  const sg=new T3.BufferGeometry(),sp=new Float32Array(900);for(let i=0;i<300;i++){const a=Math.random()*6.283,r=40+Math.random()*80;sp.set([Math.cos(a)*r,-30+Math.random()*60,Math.sin(a)*r],i*3)}sg.setAttribute('position',new T3.BufferAttribute(sp,3));sc.add(new T3.Points(sg,new T3.PointsMaterial({color:'#fffef6',size:1.6,sizeAttenuation:false})));
  // hotspots: white dots placed over each station
  $('#hots').innerHTML=STN.map((st,i)=>`<button class="hs hit" data-i="${i}" aria-label="${st.no}: ${st.t}"><i></i><span class="mono">${st.no.split(' · ')[1]}</span></button>`).join('');
  deck=GL.deck={sc,cam:cam3,root,holo:ht,hos,stk,needle,ringH,lens,hot:STN.map(st=>new T3.Vector3(st.at[0],st.k==='home'?8.6:st.k==='game'?9:st.k==='hand'?6.5:7.5,st.at[2])),rot:0,rv:0,fx:0,fz:0,z:1,focus:-1,t:0,drag:null};
  const f=$('#dframe');f.addEventListener('pointerdown',e=>{if(e.target.closest('.hs,.dcard,button'))return;deck.drag={x:e.clientX,a:deck.rot,moved:false}});
  addEventListener('pointermove',e=>{const d=deck.drag;if(!d)return;const dx=e.clientX-d.x;if(Math.abs(dx)>4)d.moved=true;deck.rot=d.a+dx*.006});
  addEventListener('pointerup',()=>{if(!deck.drag)return;const m=deck.drag.moved;deck.drag=null;if(!m&&deck.focus>=0)deckClose()});
  $('#hots').addEventListener('click',e=>{const b=e.target.closest('.hs');if(b)deckOpen(+b.dataset.i)});
  $('#dcard').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const i=deck.focus;if(b.dataset.a==='try'){const fn=STN[i].fn;deckClose();fn()}else deckClose()})}
export function deckOpen(i){const st=STN[i],c=$('#dcard');deck.focus=i;$$('.hs').forEach((b,k)=>b.classList.toggle('cur',k===i));
  c.innerHTML=`<div class="dv"><img src="${st.img}" alt=""></div><div class="k mono">${st.no}</div><h4>${st.t}</h4><p>${st.d}</p><div class="chips">${st.chips.map(t=>`<span>${t}</span>`).join('')}</div><div class="db"><button class="try" data-a="try">${st.go}</button><button class="no" data-a="no">Not now</button></div>`;
  c.classList.remove('on');void c.offsetWidth;c.classList.add('on');c.querySelector('.try').focus({preventScroll:true})}
export function deckClose(){if(!deck)return;deck.focus=-1;$('#dcard').classList.remove('on');$$('.hs').forEach(b=>b.classList.remove('cur'))}
export function deckStep(dt){const d=deck,vw=innerWidth,vh=innerHeight,a=vw/vh,ph=vw<700;d.t+=dt;
  const intro=ss(1.3,4.6,S.warpT),fz=d.focus>=0?STN[d.focus].at:[0,0,0],k=1-Math.exp(-dt*3.2);
  d.fx+=(fz[0]-d.fx)*k;d.fz+=(fz[2]-d.fz)*k;const zt=(d.focus>=0?(ph?1.5:1.9):1)*lerp(.16,1,1-Math.pow(1-intro,3));d.z+=(zt-d.z)*(intro<1?1:k);
  if(!d.drag)d.rot+=dt*(d.focus>=0?0:.04);d.root.rotation.y=d.rot+(1-intro)*1.2;
  const f=Math.max(23,(ph?30:38)/a)/d.z,cam3=d.cam;cam3.left=-f*a;cam3.right=f*a;cam3.top=f;cam3.bottom=-f;cam3.updateProjectionMatrix();
  const c=Math.cos(d.root.rotation.y),s=Math.sin(d.root.rotation.y),tx=d.fx*c+d.fz*s,tz=-d.fx*s+d.fz*c,oy=d.focus>=0&&ph?-7/d.z:0;
  cam3.position.set(tx+60,55+oy,tz+60);cam3.lookAt(tx,2+oy,tz);
  d.holo.offset.x-=dt*.04;d.hos.position.y=6.5+Math.sin(d.t*1.4)*.6;d.stk.forEach((m,i)=>{const an=d.t*.8+i*2.09;m.position.set(Math.cos(an)*3.4,5.6+Math.sin(d.t*1.6+i)*.5,Math.sin(an)*3.4)});d.needle.rotation.y=Math.sin(d.t*.7)*1.2;d.ringH.position.y=5.2+Math.sin(d.t*2)*.4;
  d.root.updateMatrixWorld();const bs=$$('.hs');d.hot.forEach((p,i)=>{tmpV.copy(p).applyMatrix4(d.root.matrixWorld).project(cam3);const b=bs[i];b.style.transform=`translate(${((tmpV.x+1)/2*vw).toFixed(1)}px,${((1-tmpV.y)/2*vh).toFixed(1)}px)`;b.style.opacity=intro>.9?1:0})}
export function resetDeck(){ if (deck) { deck.focus = -1; deck.rot = 0; deck.fx = deck.fz = 0; deck.z = 1; } }
