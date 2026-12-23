// On-demand WebGL. One shared renderer, with no background animation loop.
window.robotStudio=(()=>{
 const T=Studio,pi=Math.PI,rad=pi/180;
 let renderer,environment,scene,camera,update,canvas,angle,frame,stageObserver;
 const material=(color,metalness=.1,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const ink=material(0x171d24,.48),steel=material(0xb7c1cc,.93,.27),orange=material(0xff5905,.3,.28),
 white=material(0xe4e9ec,.35),rubber=material(0x13161b,0,.84),gold=material(0xd8932c,.8,.34),
 glass=material(0x102849,.75,.1),green=new T.MeshBasicMaterial({color:0x00ffbb});
 function add(parent,o,x=0,y=0,z=0){parent.add(o);o.position.set(x,y,z);return o}
 function group(p,...xyz){return add(p,new T.Group(),...xyz)}
 function mesh(p,g,m,...xyz){
  const o=add(p,new T.Mesh(g,m),...xyz);o.castShadow=o.receiveShadow=true;return o
 }
 function box(p,m,x,y,z,w,h,d,r=0){
  return mesh(p,r?new T.RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
 }
 function cyl(p,m,x,y,z,r,h,axis='y',n=40){
  const o=mesh(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
  if(axis==='z')o.rotation.x=pi/2;
  if(axis==='x')o.rotation.z=pi/2;
  return o
 }
 function tube(p,m,r,points){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  return mesh(p,new T.TubeGeometry(curve,32,r,10,false),m)
 }
 function ring(p,m,x,y,z,r,t){
  return mesh(p,new T.TorusGeometry(r,t,10,64),m,x,y,z)
 }
 function floor(color){
  const f=mesh(scene,new T.PlaneGeometry(100,100),material(color,0,.8));
  if(color===0x8c99a7){
   const grid=document.createElement('canvas');grid.width=grid.height=256;
   const ctx=grid.getContext('2d');
   ctx.fillStyle='#eee';ctx.fillRect(0,0,256,256);
   ctx.strokeStyle='#c9c9c9';ctx.lineWidth=2;ctx.strokeRect(0,0,256,256);
   for(let x=0;x<256;x+=32)for(let y=0;y<256;y+=32){
    ctx.fillStyle='#aaa';ctx.fillRect(x,y,3,3)
   }
   const texture=new T.CanvasTexture(grid);texture.wrapS=texture.wrapT=T.RepeatWrapping;
   texture.repeat.set(50,50);texture.anisotropy=4;f.material.map=texture
  }
  f.rotation.x=-pi/2;f.castShadow=false;return f
 }
 function bolts(p,r,z,size=.026,count=8){
  for(let i=0;i<count;i++){
   const a=i*2*pi/count;
   cyl(p,ink,r*Math.cos(a),r*Math.sin(a),z,size,.024,'z',6)
  }
 }
 function servo(p,r){
  cyl(p,orange,0,0,0,r,.63,'z');
  for(const s of [-1,1]){
   cyl(p,ink,0,0,.32*s,r*.86,.06,'z');
   cyl(p,steel,0,0,.355*s,r*.74,.04,'z');
   cyl(p,ink,0,0,.38*s,r*.43,.045,'z');
   cyl(p,steel,0,0,.41*s,r*.24,.025,'z');
   bolts(p,r*.6,.38*s,.021)
  }
 }
 function arm(){
  floor(0x8c99a7);
  const base=group(scene,-1.45,.12,0);
  box(base,ink,1.35,-.06,0,4.5,.12,1.7,.055);
  box(base,steel,1.35,.007,0,4.45,.05,1.66,.018);
  for(let i=0;i<16;i++)for(const z of [-.69,.69])cyl(base,ink,i*.27-.66,.03,z,.034,.01,'y',8);
  for(let i=0;i<5;i++)box(base,ink,1.35,.034,(i-2)*.24,4.4,.008,.024);
  cyl(base,ink,0,.12,0,.62,.18);
  cyl(base,steel,0,.22,0,.54,.07);
  cyl(base,orange,0,.4,0,.51,.31);
  cyl(base,ink,0,.56,0,.5,.055);
  box(base,orange,0,.75,0,.78,.39,.61,.09);
  const joint=group(base,0,.84,0),elbow=group(joint,2,0,0),wrist=group(elbow,1.75,0,0);
  box(joint,orange,1,0,0,2,.56,.47,.12);
  box(joint,ink,1,0,.236,1.04,.24,.021,.01);
  for(let k=0;k<8;k++)box(joint,steel,.66+k*.09,0,.25,.023,.14,.012);
  tube(joint,rubber,.061,[[0,.34,-.16],[.27,.52,-.16],[1.68,.42,-.16],[2,.31,-.16]]);
  box(elbow,orange,.77,0,0,1.57,.38,.38,.084);
  box(elbow,steel,1.44,0,0,.47,.29,.29,.04);
  tube(elbow,rubber,.044,[[0,.34,0],[.42,.37,0],[1.24,.24,0],[1.57,.13,0]]);
  servo(joint,.424);servo(elbow,.34);
  cyl(wrist,ink,-.17,0,0,.19,.16,'x');
  cyl(wrist,steel,-.08,0,0,.15,.06,'x');
  for(const s of [-1,1])box(wrist,ink,.01,s*.102,0,.16,.042,.13,.01);
  // A virtual calibration point, relative to the shoulder axis.
  const goal=group(base,1+1.75*Math.cos(pi/6),.84+Math.sqrt(3)-.875,0);
  const target=new T.MeshBasicMaterial({color:0x007eab});
  ring(goal,target,0,0,0,.234,.022);
  ring(goal,target,0,0,0,.234,.013).rotation.y=pi/2;
  cyl(goal,target,0,0,0,.044,.08,'z');
  for(let i=0;i<12;i++)cyl(goal,target,0,-.32-i*.119,0,.009,.057);
  return (a,b,ok)=>{
   joint.rotation.z=a*rad;elbow.rotation.z=-b*rad;
   target.color.set(ok?0x009354:0x007eab);
   return [0,1.76,0,8.85+Math.max(0,Math.sin((a-b)*rad)-.25)*2,.27]
  }
 }
 function rover(){
  const ground=floor(0xaf7650);
  let seed=92;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#eee0cd';ctx.fillRect(0,0,512,512);
  for(let i=0;i<32000;i++){
   ctx.fillStyle='rgba(65,30,18,'+rand()*.36+')';ctx.fillRect(rand()*512,rand()*512,rand()*4,rand()*3)
  }
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(28,28);
  ground.material.map=map;
  const terrain=group(scene),truck=group(scene),tires=[];
  const rock=material(0x86543e,0,.98);
  for(let i=0;i<105;i++){
   const k=.018+rand()**3*.25;
   const o=mesh(terrain,new T.IcosahedronGeometry(k,0),rock,rand()*12-6,0,(1.6+rand()*5)*(i%3?-1:1));
   o.scale.set(1.7,.35+rand()*.72,1);o.rotation.y=rand()*pi
  }
  box(truck,ink,0,.94,0,2.38,.49,1.42,.09);
  box(truck,gold,0,1.04,0,2.45,.32,1.47,.05);
  box(truck,white,0,1.25,0,2.58,.12,1.62,.03);
  for(const s of [-1,1]){
   for(const x of [-1.21,0,1.21]){
    const hub=group(truck,x,.4,s*1.04);tires.push(hub);
    cyl(hub,rubber,0,0,0,.38,.42,'z');
    for(let i=0;i<20;i++){
     const a=i*pi/10;
     box(hub,rubber,.38*Math.cos(a),.38*Math.sin(a),0,.05,.052,.435).rotation.z=a
    }
    cyl(hub,steel,0,0,s*.21,.28,.05,'z');
    cyl(hub,ink,0,0,s*.24,.205,.05,'z');
    cyl(hub,gold,0,0,s*.27,.088,.026,'z');
    bolts(hub,.244,s*.24,.022);
    tube(truck,ink,.084,[[x,.4,s*1.06],[x,.53,s*.82],[x*.45,.95,s*.85]]);
   }
   for(let j=0;j<7;j++)box(truck,steel,j*.31-.96,1.04,s*.74,.043,.33,.06);
  }
  for(const x of [-.88,-.36,.16]){
   box(truck,glass,x,1.36,0,.49,.055,1.42);
   for(let i=-4;i<=4;i++)box(truck,steel,x,1.39,i*.15,.49,.007,.009)
  }
  cyl(truck,steel,.8,1.82,.14,.087,1.04);
  cyl(truck,white,.8,1.48,.14,.18,.3);
  tube(truck,rubber,.034,[[1,1.28,.21],[1.06,1.7,.21],[.9,2.3,.21]]);
  for(let i=0;i<5;i++){
   box(truck,ink,1.232,1.03,i*.19,.01,.16,.07)
  }
  for(const z of [-.56,.56]){
   box(truck,ink,1.26,1.19,z,.1,.15,.25,.02);
   cyl(truck,glass,1.32,1.19,z,.06,.05,'x')
  }
  const head=group(truck,.8,2.37,.14);head.rotation.y=-.44;
  box(head,white,0,0,0,.42,.4,.92,.046);
  for(const s of [-1,1]){
   cyl(head,ink,.23,0,.24*s,.153,.18,'x');
   cyl(head,glass,.33,0,.24*s,.114,.03,'x')
  }
  cyl(truck,ink,-1,1.86,-.57,.018,1.14);
  cyl(truck,white,-1,1.98,.44,.032,1);
  cyl(truck,white,-1,2.07,.44,.3,.085);
  box(head,ink,0,-.21,0,.33,.06,.78);
  for(const z of [-.24,.24]){
   cyl(head,steel,.341,0,z,.084,.013,'x');
   cyl(head,glass,.355,0,z,.071,.02,'x')
  }
  const marker=group(scene);
  for(const s of [-1,1]){
   cyl(marker,ink,0,.49,s*1.65,.034,.98);
   cyl(marker,orange,0,.94,s*1.65,.07,.29);
  }
  box(marker,white,0,.006,0,.058,.012,3.3);
  return (v,t)=>{
   const d=v*t;
   tires.forEach(w=>w.rotation.z=-d/.4);
   terrain.position.x=-(d%2);
   marker.position.x=30-d;
   return [0,1.12,0,7.95,.36]
  }
 }
 function battery(){
  floor(0x8c99a7);
  const pack=group(scene);
  box(pack,ink,0,.22,0,4,.41,2.62,.12);
  box(pack,steel,0,.43,0,3.94,.07,2.57,.025);
  for(const s of [-1,1]){
   box(pack,ink,0,.72,s*1.2,3.98,.61,.17,.05);
   box(pack,ink,s*1.89,.72,0,.21,.65,2.36,.04);
   for(let i=-4;i<=4;i++)cyl(pack,steel,i*.43,1.027,s*1.2,.044,.024,'y',6)
  }
  const teal=material(0x008da6,.52,.33);
  for(let i=0;i<8;i++)for(let j=0;j<5;j++){
   const x=(i-3.5)*.443,z=(j-2)*.439;
   cyl(pack,teal,x,.879,z,.21,.84);
   cyl(pack,steel,x,1.31,z,.198,.04);
   cyl(pack,ink,x,1.336,z,.133,.022);
   cyl(pack,steel,x,1.36,z,.102,.03)
  }
  for(let i=0;i<8;i++){
   const x=(i-3.5)*.443;
   box(pack,gold,x,1.389,0,.124,.025,1.86,.01);
   for(let j=-2;j<=2;j++)cyl(pack,steel,x,1.41,j*.439,.042,.022,'y',6)
  }
  for(const s of [-1,1]){
   cyl(pack,steel,1.98,.59,s*.47,.152,.26,'x');
   tube(pack,s===1?orange:rubber,.072,[[2,.59,s*.47],[2.46,.57,s*.47],[2.7,.26,s*.6],[3.25,.08,s*.8],[6,.08,s*1.8]])
  }
  for(const s of [-1,1]){
   for(let i=0;i<10;i++)box(pack,rubber,s*1.999,.72,i*.205-.92,.04,.5,.072);
   box(pack,orange,0,.24,s*1.315,3.8,.042,.016)
  }
  const leds=Array.from({length:20},(_,i)=>box(pack,ink,(i-9.5)*.152,.716,1.29,.108,.27,.025));
  return (a,b)=>{
   leds.forEach((o,i)=>o.material=i<(100-a-b)/5?green:rubber);
   return [0,.62,0,7.94,.61]
  }
 }
 function release(){
  stageObserver?.disconnect();
  stageObserver=null;
  if(!scene)return;
  const materials=new Set();
  scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
  materials.forEach(m=>{m.map?.dispose();m.dispose()});
  scene=null;update=null
 }
 function mount(node,index){
  if(!renderer){
   renderer=new T.WebGLRenderer({antialias:true,alpha:false});
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   const studio=new T.RoomEnvironment(),pm=new T.PMREMGenerator(renderer);
   environment=pm.fromScene(studio,.04).texture;pm.dispose();studio.dispose()
  }
  release();canvas=renderer.domElement;
  node.prepend(canvas);
  renderer.setSize(420,312,false);
  scene=new T.Scene();scene.environment=environment;scene.environmentIntensity=.56;
  scene.background=new T.Color(index===1?0xf3cb9c:0xb6c4d2);
  camera=new T.PerspectiveCamera(33,420/312,.1,80);
  if(typeof ResizeObserver==='function'){
   stageObserver=new ResizeObserver(([entry])=>{
    const width=Math.round(entry.contentRect.width),height=Math.round(entry.contentRect.height);
    if(!scene||!canvas.isConnected||!width||!height)return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    if(view)paint()
   });
   stageObserver.observe(node)
  }
  const sun=add(scene,new T.DirectionalLight(0xfff4e3,1.8),5,9,4);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:23});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.008;sun.shadow.bias=-.0002;
  add(scene,new T.HemisphereLight(0xfffbf5,0xb7cbea,.36));
  angle=[.36,.72,-.5][index];update=[arm,rover,battery][index]();
  let start;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=e.clientX};
  canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return;
   angle-=(e.clientX-start)*.011;start=e.clientX;paint()
  };
  canvas.onwebglcontextlost=e=>{e.preventDefault();canvas.style.visibility='hidden';canvas.parentElement?.classList.add('still')};
  canvas.onwebglcontextrestored=()=>{canvas.style.visibility='';canvas.parentElement?.classList.remove('still');paint()}
 }
 function paint(){
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!update||!canvas.isConnected)return;
   const [x,y,z,r,tilt]=view;
   camera.position.set(x+r*Math.sin(angle)*Math.cos(tilt),y+r*Math.sin(tilt),z+r*Math.cos(angle)*Math.cos(tilt));
   camera.lookAt(x,y,z);renderer.render(scene,camera)
  })
 }
 let view;
 return {mount,release,set(a,b,hit){if(update){view=update(a,b,hit);paint()}}}
})();

