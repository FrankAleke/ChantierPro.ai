(function(){
const q=id=>document.getElementById(id);
let autos=[];
const st=h=>{q('cst').innerHTML=h};
const fmt=m=>m<1?(m*100).toFixed(1)+' cm':m.toFixed(2)+' m';
const sel=q('cmode');
sel.insertAdjacentHTML('afterbegin','<option value="a_ref">AUTO 1 : toucher la RÉFÉRENCE (carte, feuille…)</option><option value="a_obj">AUTO 2 : toucher l’OBJET à mesurer</option>');
sel.value='a_ref';
sel.insertAdjacentHTML('afterend',`<div id="apanel">
<label>Échelle</label>
<select id="smode"><option value="ref">Avec une référence connue</option><option value="dist">Avec la distance caméra → objet</option></select>
<div id="aref"><label>Référence</label>
<select id="rpre"><option value="8.56">Carte bancaire : 8,56 cm (grand côté)</option><option value="29.7">Feuille A4 : 29,7 cm (grand côté)</option><option value="">Autre : je saisis</option></select>
<label>Grand côté réel de la référence (cm)</label><input id="rcm" type="number" step="any" inputmode="decimal" value="8.56"></div>
<div id="adist" style="display:none"><label>Distance caméra → objet (cm)</label><input id="dcm" type="number" step="any" inputmode="decimal" value="40">
<label>Angle de vue de la caméra (°)</label><input id="fov" type="number" step="any" inputmode="decimal" value="68"></div>
<label>Sensibilité de détection (plus haut = zone plus large)</label>
<input id="tol" type="range" min="10" max="90" value="35" style="padding:0">
<p style="color:var(--mut);font-size:14px;margin:6px 0">Pose l’objet et la référence sur un fond uni, d’une couleur différente. Touche le milieu de l’objet : la zone jaune montre ce que l’appli a détecté.</p></div>`);
q('smode').onchange=()=>{const v=q('smode').value;q('aref').style.display=v==='ref'?'block':'none';q('adist').style.display=v==='dist'?'block':'none'};
q('rpre').onchange=()=>{if(q('rpre').value)q('rcm').value=q('rpre').value};

function sc(){if(q('smode').value!=='dist')return;const d=parseFloat(q('dcm').value)/100,v=parseFloat(q('fov').value);if(d>0&&v>10&&v<150)scale=d*2*Math.tan(v*Math.PI/360)}
function grab(){
 const src=snap.style.display==='block'?snap:vid,sw=src.naturalWidth||src.videoWidth,sh=src.naturalHeight||src.videoHeight;
 if(!sw)return null;
 const w=160,h=Math.max(1,Math.round(w*sh/sw)),c=document.createElement('canvas');c.width=w;c.height=h;
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0,w,h);
 return{d:x.getImageData(0,0,w,h).data,w,h};
}
function seg(g,p,T){
 const{d,w,h}=g,sx=Math.min(w-1,Math.max(0,Math.round(p.x*w))),sy=Math.min(h-1,Math.max(0,Math.round(p.y*w)));
 let R=0,G=0,B=0,n=0;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=sx+i,y=sy+j;if(x<0||y<0||x>=w||y>=h)continue;const k=(y*w+x)*4;R+=d[k];G+=d[k+1];B+=d[k+2];n++}
 R/=n;G/=n;B/=n;
 const vis=new Uint8Array(w*h),qu=new Int32Array(w*h),T2=T*T,pts=[];let qh=0,qt=0;
 qu[qt++]=sy*w+sx;vis[sy*w+sx]=1;
 while(qh<qt){
  const k0=qu[qh++],x=k0%w,y=(k0/w)|0,k=k0*4,dr=d[k]-R,dg=d[k+1]-G,db=d[k+2]-B;
  if(dr*dr+dg*dg+db*db>T2)continue;
  pts.push(x,y);
  if(x>0&&!vis[k0-1]){vis[k0-1]=1;qu[qt++]=k0-1}
  if(x<w-1&&!vis[k0+1]){vis[k0+1]=1;qu[qt++]=k0+1}
  if(y>0&&!vis[k0-w]){vis[k0-w]=1;qu[qt++]=k0-w}
  if(y<h-1&&!vis[k0+w]){vis[k0+w]=1;qu[qt++]=k0+w}
 }
 return{pts,w,h};
}
function rect(pts){
 let best=null;
 for(let a=0;a<90;a+=3){
  const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
  for(let i=0;i<pts.length;i+=2){const x=pts[i],y=pts[i+1],u=x*c+y*s,v=-x*s+y*c;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v}
  u1+=1;v1+=1;const A=(u1-u0)*(v1-v0);
  if(!best||A<best.A)best={A,c,s,u0,u1,v0,v1};
 }
 return best;
}
function run(m,p){
 const g=grab();if(!g){st('Ouvre la caméra ou charge une photo d’abord.');return}
 const s=seg(g,p,parseFloat(q('tol').value)),cnt=s.pts.length/2;
 if(cnt<25){st('Zone trop petite.<small>Augmente la sensibilité ou touche un autre endroit de l’objet.</small>');return}
 const r=rect(s.pts),w=s.w,h=s.h,ref=m==='a_ref';
 const corners=[[r.u0,r.v0],[r.u1,r.v0],[r.u1,r.v1],[r.u0,r.v1]].map(([u,v])=>[(u*r.c-v*r.s)/w,(u*r.s+v*r.c)/w]);
 const mk=document.createElement('canvas');mk.width=w;mk.height=h;
 const mx=mk.getContext('2d'),im=mx.createImageData(w,h);
 for(let i=0;i<s.pts.length;i+=2){const k=(s.pts[i+1]*w+s.pts[i])*4;im.data[k]=ref?76:242;im.data[k+1]=ref?217:194;im.data[k+2]=ref?100:0;im.data[k+3]=110}
 mx.putImageData(im,0,0);
 const wU=(r.u1-r.u0)/w,hU=(r.v1-r.v0)/w,item={kind:ref?'ref':'obj',mk,corners,wU,hU};
 if(ref){
  const real=parseFloat(q('rcm').value)/100;if(!(real>0)){st('Entre la taille réelle de la référence.');return}
  q('smode').value='ref';q('smode').onchange();
  scale=real/Math.max(wU,hU);autos=autos.filter(a=>a.kind!=='ref');
  st('Référence réglée : '+fmt(real)+'.<small>Passe à « AUTO 2 » et touche l’objet à mesurer.</small>');
 }else{
  sc();
  if(!scale){st('Fais d’abord AUTO 1 avec une référence, ou choisis l’échelle par distance.');return}
  st(cnt/(w*h)>0.6?'Zone trop large.<small>Baisse la sensibilité ou utilise un fond uni.</small>':'Objet mesuré.<small>Mesure valable pour la face tournée vers la caméra, à la même distance que la référence.</small>');
 }
 autos.push(item);
}
ov.addEventListener('pointerdown',e=>{
 const m=q('cmode').value;if(m.slice(0,2)!=='a_')return;
 e.stopImmediatePropagation();e.preventDefault();
 const r=ov.getBoundingClientRect();run(m,{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.width});
},true);
function dr(){
 if(!q('s5').classList.contains('on')||!autos.length)return;
 sc();const W=wrap.clientWidth,dp=devicePixelRatio||1;oc.setTransform(dp,0,0,dp,0,0);
 autos.forEach(a=>{
  const col=a.kind==='ref'?'#4cd964':'#f2c200';
  oc.drawImage(a.mk,0,0,W,W*a.mk.height/a.mk.width);
  const c=a.corners.map(p=>[p[0]*W,p[1]*W]);
  oc.strokeStyle=col;oc.lineWidth=3;oc.beginPath();c.forEach((p,i)=>i?oc.lineTo(p[0],p[1]):oc.moveTo(p[0],p[1]));oc.closePath();oc.stroke();
  const mid=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2],m1=mid(c[0],c[1]),m2=mid(c[1],c[2]);
  tag(scale?fmt(a.wU*scale):'?',m1[0],m1[1],col);tag(scale?fmt(a.hU*scale):'?',m2[0],m2[1],col);
 });
}
q('cun').onclick=()=>{if(cur.length){cur=[];return}if(autos.length)autos.pop();else items.pop()};
q('ccl').onclick=()=>{autos=[];items=[];cur=[]};
q('ccap').addEventListener('click',()=>setTimeout(()=>{autos=[]},0));
for(let i=1;i<300;i++)clearInterval(i);
setInterval(()=>{dcam();dr()},80);
})();
