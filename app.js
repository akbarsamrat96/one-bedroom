import * as T from 'three'
import {GLTFLoader} from './lib/GLTFLoader.js'
const $=id=>document.getElementById(id),canvas=$('screen3'),touch=matchMedia('(pointer:coarse)').matches||innerWidth<840,qs=new URLSearchParams(location.search);
let dirty=true,shadowDirty=true,mode='dollhouse',selected=null,yaw=0,pitch=0,stick=[0,0],keys=new Set(),prev=0;
const clamp=T.MathUtils.clamp;
try{
const cfg=await (await fetch('./house-config.json')).json();
const requested=qs.get('quality')||(qs.has('hd')?'high':qs.has('lite')?'mobile':'auto')
const pref=['ultra','high','mobile'].includes(requested)?requested:'auto'
const tier=pref==='auto'?(touch||navigator.connection?.saveData||navigator.deviceMemory<6?'mobile':'high'):pref
const hd=tier!=='mobile',modelPath='./models.json'
const chooser=$('qualitySwitch');chooser.value=pref
chooser.onchange=()=>{location.href='./?quality='+chooser.value+'&view='+mode+(selected?'#'+selected:'')}
$('qualityLabel').textContent=tier.toUpperCase()

if(!modelPath)throw Error('No model configured');
const renderer=new T.WebGLRenderer({canvas,antialias:!touch,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,tier==='ultra'?2:hd?1.5:1.1));renderer.localClippingEnabled=true;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(73,1,.025,45),pos=camera.position,orbitCamera=new T.PerspectiveCamera(48,1,.05,150),planCamera=new T.OrthographicCamera(-1,1,1,-1,.05,150);
let w=1,h=1,aspect=1,resizeRefit=null;
const resize=()=>{w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight);aspect=w/h;renderer.setSize(w,h,false);camera.aspect=aspect;camera.fov=aspect<1?88:73;camera.updateProjectionMatrix();orbitCamera.aspect=aspect;orbitCamera.updateProjectionMatrix();if(resizeRefit)resizeRefit();dirty=true};
new ResizeObserver(resize).observe(canvas);resize();
scene.background=new T.Color(0xfff3de)
scene.add(new T.HemisphereLight(0xfff6ec,0xffe1ce,1.54))
const env=document.createElement('canvas');env.width=512;env.height=256
const ctx=env.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256)
;['#e9cfb4','#9e836d','#302221','#92735f','#573e31'].forEach((v,i)=>gradient.addColorStop(i/4,v))
ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256)
for(let x of [8,86,121,177,243,315,342,372,450]){ctx.fillStyle='#211a17';ctx.fillRect(x,72,19,97);ctx.fillStyle='#ffefdc';ctx.fillRect(x+2,73,x===177?50:6,89)}
const envTex=new T.CanvasTexture(env);envTex.colorSpace=T.SRGBColorSpace;envTex.mapping=T.EquirectangularReflectionMapping
scene.environment=envTex;scene.environmentIntensity=.56
const sun=new T.DirectionalLight(0xfff4e9,.82);sun.position.set(-2,5,4);scene.add(sun)
for(let [x,y,z,i,range,col] of [[1.23,2.44,-9.7,5,4,0xffe0c2],[3,2.44,-10,3.1,3.8,0xfff7ef],[1.85,2.44,-5.85,7.4,4.5,0xffead6],[2.15,2.38,-2.6,3.1,4,0xffd4a9],[2.4,1.8,-.47,3.3,3,0xfff5ef]]){let l=new T.PointLight(col,i,range);l.position.set(x,y,z);scene.add(l)}
const mirrors=[],mirrorRT=new T.WebGLRenderTarget(512,512),mirrorCam=new T.PerspectiveCamera(),viewportSize=new T.Vector2()
const mirrorBlend={value:0};
const finishes=new Set()
function finish(o,m){
 if(!m || !m.color || !m.emissive)return;
 const id=+m.name.slice(4)
 if(id===42||id===350) mirrors.push([o,id])
 if(finishes.has(m))return;finishes.add(m)
 function surface(color,rough=.7,metal=0){m.color.set(color);m.roughness=rough;m.metalness=metal}
 function glow(strength,col=0xffcf8a){m.emissive.set(col);m.emissiveIntensity=strength}
 if(id===1)surface(0xe4d8d0,.85)
 if([16,35,202,303].includes(id))surface(0xc1a07e,.38)
 if([69,239].includes(id))surface(0xad907d,.43)
 if([203,205,36,60,62].includes(id)){m.roughness=.24;m.envMapIntensity=.53}
 if([15,34,66,245,246,262,266,267,269,271,273,274,276,278,279,281,282,285,288,289,302,304].includes(id)){surface(0xd79855,.23,.86);m.envMapIntensity=1.55}
 if([32,33,200,201].includes(id)){surface(0xd9ad7b,.09,.89);m.envMapIntensity=1.25}
 if([29,358,354,355,360,367,248,291,270,283,187].includes(id)){surface(0xffecce);glow(3.9,0xffdeaa)}
 if([247,249,290,292,268,280,275,277].includes(id)){
  surface(0xe7b875,.14,.56);m.transparent=true;m.opacity=[275,277].includes(id)?.58:.73;m.depthWrite=false;glow([275,277].includes(id)?.20:.8,0xffddaf)}
 if(id===6){m.opacity=.14;m.depthWrite=false;m.roughness=.09}
 if(id===41)glow(3.1);if(id===15)glow(.19,0xffac44);if(id===17||id===304)surface(0xcfcac4,.2,.74)
 if(id===42){surface(0x392215,.13,.39);m.transparent=true;m.opacity=.95;m.depthWrite=false}
 if(id===39){surface(0xfff5ed);glow(.52,0xfff9f5)}
 if(id===40)surface(0x845f4c,.9)
 if(id===47){surface(0x715646,.92);glow(.09)}
 if([293,295,301].includes(id)){surface(0xfff5ed,.94);if(!m.map)m.color.set(0xc7af94)}
 if([293,295,301,250].includes(id))m.color.multiplyScalar(1.34);if([297,298,299,296,294].includes(id))m.roughness=.96
 if([256,43].includes(id))surface(0xc1b5ac,.98)
 if([4,356].includes(id)){m.roughness=.64;m.color.set(m.map?0xf5f1ee:0xe9d3b4)}
 if([351].includes(id)){m.opacity=.032;m.depthWrite=false}
 if(id===312){surface(0x603316,.26);m.opacity=.92} if(id===350)surface(0xd2bfa8,.08,.88)
 if([7,9,10,11,13,14,49,51,52,54,56,57,58].includes(id))m.roughness=.92
 if([2,26].includes(id))m.roughness=.31
 if(m.map)m.map.anisotropy=hd?8:2
 m.customProgramCacheKey=()=>id===42?'bronze':id===350?'silver':'regular'
 m.onBeforeCompile=sh=>{
 sh.vertexShader='varying vec3 roomP;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nroomP=(modelMatrix*vec4(transformed,1.)).xyz;')
 sh.fragmentShader='varying vec3 roomP;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 p=roomP;float h=p.y;
 float bed=smoothstep(-4.5,-4.15,p.z)*(1.-smoothstep(-.65,-.32,p.z));
 float bath=(1.-smoothstep(-8.57,-8.3,p.z))*smoothstep(1.96,2.18,p.x);
 vec3 tint=mix(vec3(1.08,1.06,1.04),vec3(.97,.88,.81),bed);
 tint=mix(tint,vec3(1.,1.01,1.04),bath);
 float wall=min(abs(p.x-.44),abs(p.x-3.86));
 float edge=min(wall,min(abs(p.z+4.34),abs(p.z+8.33)));
 float shade=(.66+.34*smoothstep(.0,.28,h+edge*.36))*(1.-.21*exp(-edge*6.));
 float cove=exp(-abs(2.94-h)*7.)*(.3+.7*exp(-wall*3.));
 float led=bath*exp(-abs(p.z+11.37)*5.-abs(h-2.94)*5.);
 float sconces=0.;
 for(int i=0;i<2;i++){
 vec3 v=p-vec3(3.78,1.95,i==0?-4.97:-6.94);
 sconces+=exp(-dot(v,v)*6.);
 vec3 b=p-vec3(3.44,1.2,i==0?-1.02:-3.86);
 sconces+=bed*exp(-dot(b,b)*3.8);}
 outgoingLight=outgoingLight*tint*shade+diffuseColor.rgb*vec3(1.,.57,.26)*(.64*cove+1.1*led+.8*sconces);
 vec2 qr=abs(p.xz-vec2(2.616,-2.137))-vec2(.61,.71);
 float ring=length(max(qr,vec2(0.)))+min(max(qr.x,qr.y),0.)-.265;
 float rim=exp(-abs(ring)*6.)*smoothstep(3.04,3.14,h)*bed;
 float strip=exp(-abs(p.z+11.4)*9.-abs(h-3.02)*10.)*bath;
 float niche=exp(-abs(p.z+11.49)*13.-abs(p.x-2.71)*6.-abs(h-1.47)*9.)*bath;
 float lightShelf=smoothstep(3.86,3.91,p.x)*exp(-abs(p.z+10.42)*7.)*step(1.,h)*step(h,2.38)*(.33+.67*fract((h-1.02)/.337));
 outgoingLight+=vec3(1.,.37,.105)*rim*1.62+vec3(1.,.78,.54)*(2.2*strip+.9*niche+lightShelf);
 outgoingLight+=diffuseColor.rgb*(.31*bath+.52*bed)*(1.-smoothstep(.6,1.85,h));
 #include <opaque_fragment>`)
 if(id===42||id===350){sh.uniforms.reflection={value:mirrorRT.texture};sh.uniforms.mirrorBlend=mirrorBlend;sh.uniforms.viewSize={value:viewportSize};sh.fragmentShader="uniform sampler2D reflection;uniform vec2 viewSize;uniform float mirrorBlend;\\n".replace("\\n","\n")+sh.fragmentShader.replace("#include <opaque_fragment>",`vec2 suv=gl_FragCoord.xy/viewSize; vec3 refl=texture2D(reflection,vec2(1.-suv.x,suv.y)).rgb;outgoingLight=mix(outgoingLight,${id===350?"refl*.93+.025":"outgoingLight*.42+refl*vec3(.26,.19,.15)"},mirrorBlend);\n#include <opaque_fragment>`)}
 }
}

const variants=await (await fetch(modelPath)).json()
const variant=variants[tier]
const bytes=new Uint8Array(variant.bytes)
let offset=0
for(const part of variant.parts){
 const response=await fetch('./'+part.url)
 if(!response.ok)throw Error('Missing '+part.url)
 const payload=await response.arrayBuffer(); if(payload.byteLength!==part.bytes)throw Error(part.url+' received '+payload.byteLength); const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const start=offset
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  bytes.set(value,offset);offset+=value.length
  $('progress').value=offset/bytes.length
  $('statusText').textContent='Loading '+tier+' · '+Math.floor(offset*100/bytes.length)+'%'
 }
 if(offset-start!==part.decoded)throw Error('Incomplete model chunk')
}
$('statusText').textContent='Preparing textures and geometry…'
const model=await new GLTFLoader().parseAsync(bytes.buffer,'./')

scene.add(model.scene);model.scene.updateMatrixWorld(true);
const boxes=cfg.collision?.boxes||[];
const walls=boxes.filter(b=>!b.name.includes('header')&&b.name!=='glazing').map(b=>[b.translation[0],b.translation[2],b.scale[0]/2,b.scale[2]/2]);
const categories=new Set(['walls','floors','ceilings','doors','windows','lighting','furniture']);
const roomIDs=new Set(cfg.rooms.map(r=>r.id));
const meta=new Map(),doors=[],structuralMaterials=new Set(),cloneMap=new Map();
const clip=new T.Plane(new T.Vector3(0,-1,0),cfg.viewer.cutHeightM);
const identify=o=>{let category='',room='';for(let n=o;n;n=n.parent){const name=n.name.toLowerCase();const cat=categories.has(name)?name:name.replace(/_\d+$/,'');if(!category&&categories.has(cat))category=cat;if(!room&&roomIDs.has(name))room=name;}return {category,room};};
const structural=new Set(['walls','doors','windows']);
model.scene.traverse(o=>{
 if(!o.isMesh)return;
 const info=identify(o);info.initial=o.visible;meta.set(o,info);
 const transformMaterial=m=>{if(!m)return m;if(structural.has(info.category)){if(!cloneMap.has(m))cloneMap.set(m,m.clone());m=cloneMap.get(m);structuralMaterials.add(m);}finish(o,m);return m;};
 o.material=Array.isArray(o.material)?o.material.map(transformMaterial):transformMaterial(o.material);
 if(info.category==='doors'){const c=new T.Box3().setFromObject(o).getCenter(new T.Vector3());if(c.y<2.18&&((Math.abs(c.z+4.343)<.14&&c.x>.53&&c.x<1.63)||(Math.abs(c.x-2.014)<.14&&c.z<-8.5&&c.z>-9.29)))doors.push([o,c]);}
 o.castShadow=['walls','furniture','doors'].includes(info.category);o.receiveShadow=true;
});
const grouped=[...meta.values()].filter(i=>i.category).length;
if(!grouped)throw Error('Model groups not recognized. Check GLB room/category node names.');
const doorMap=new Map(doors);
function baseVisible(o){const m=meta.get(o);if(!m||!m.initial)return false;if(!$('showFurniture').checked&&m.category==='furniture')return false;if((mode==='dollhouse'||mode==='plan')&&(m.category==='ceilings'||m.category==='lighting'))return false;if(mode==='walk'&&doorMap.has(o)){let c=doorMap.get(o);return Math.hypot(c.x-pos.x,c.z-pos.z)>.48}return true;}
function visibility(){for(const o of meta.keys()){let v=baseVisible(o);if(o.visible!==v)shadowDirty=true;o.visible=v;}let section=(mode==='dollhouse'||mode==='plan');for(const m of structuralMaterials){const active=!!m.clippingPlanes?.length;if(active!==section){m.clippingPlanes=section?[clip]:null;m.clipShadows=section;m.needsUpdate=true;}}}
const rt=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1),samples:touch?0:2})
const screenScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const post=new T.ShaderMaterial({uniforms:{rgb:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()},scale:{value:1}},vertexShader:`
varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
varying vec2 coord;uniform sampler2D rgb,depth;uniform vec2 px;uniform float scale;
float zAt(vec2 q){return 1.125/(45.-44.975*texture2D(depth,q).r);}
void main(){
 vec2 uv=coord;vec3 c=texture2D(rgb,uv).rgb;float z=zAt(uv);float occ=0.;vec3 bloom=vec3(0.);
 vec2 d=vec2(cos(dot(gl_FragCoord.xy,vec2(2.4,3.7))),sin(dot(gl_FragCoord.xy,vec2(2.4,3.7))));
 for(int i=0;i<12;i++){
 d=mat2(-.737,.676,-.676,-.737)*d;
 float f=(float(i)+1.)/12.;
 vec2 delta=d*px*clamp(scale*.105/z,4.,62.)*f;
 float a=z-zAt(uv+delta),b=z-zAt(uv-delta);
 float bias=.004+z*.001;
 float w=smoothstep(bias,.045,a)*(1.-smoothstep(.12,.48,a));
 float v=smoothstep(bias,.045,b)*(1.-smoothstep(.12,.48,b));
 occ+=max(w,v)*smoothstep(.003,.055,a+b);
 bloom+=max(texture2D(rgb,uv+d*px*(1.+f*f*23.)).rgb-vec3(1.04),vec3(0.))*(1.-.62*f);
 }
 c*=exp(-.052*occ);
 c+=min(bloom,vec3(6.))*.022;
 c*=1.13*(1.-.28*dot(uv-.5,uv-.5));
 c=pow(max(vec3(.0),c),vec3(1.06));
 c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.12*smoothstep(1.,2.5,c.r));c=min(c,.66)+.34*(1.-exp(-max(c-.66,0.)/.34));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`})
screenScene.add(new T.Mesh(new T.PlaneGeometry(2,2),post))
function drawWalk(){
 mirrorBlend.value=1;
 const size=renderer.getDrawingBufferSize(new T.Vector2())
 viewportSize.copy(size)
 const bathroom=pos.z<-8.32&&pos.x>1.98,bedroom=pos.z>-4.36
 for(const [obj,id] of mirrors)obj.visible=baseVisible(obj)&&(id===42?bedroom:bathroom)
 if(bathroom||bedroom){
 const axis=new T.Vector3(bathroom?-1:0,0,bathroom?0:1),plane=new T.Plane(axis,bathroom?3.832:3.683)
 if(plane.distanceToPoint(pos)>.01){
 const dir=camera.getWorldDirection(new T.Vector3()).reflect(axis)
 mirrorCam.copy(camera);mirrorCam.position.addScaledVector(axis,-2*plane.distanceToPoint(pos))
 mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(axis)
 mirrorCam.lookAt(mirrorCam.position.clone().add(dir));mirrorCam.updateMatrixWorld()
 plane.applyMatrix4(mirrorCam.matrixWorldInverse)
 const cp=new T.Vector4(...plane.normal.toArray(),plane.constant),pr=mirrorCam.projectionMatrix.elements
 const q=new T.Vector4(Math.sign(cp.x)/pr[0],Math.sign(cp.y)/pr[5],-1,(1+pr[10])/pr[14])
 cp.multiplyScalar(2/cp.dot(q));pr[2]=cp.x;pr[6]=cp.y;pr[10]=cp.z+1;pr[14]=cp.w
 for(const [obj] of mirrors)obj.visible=false
 renderer.setRenderTarget(mirrorRT);renderer.render(scene,mirrorCam)
 for(const [obj,id] of mirrors)obj.visible=baseVisible(obj)&&(id===42?bedroom:bathroom)
 }}
 rt.setSize(size.x,size.y);post.uniforms.px.value.set(1/size.x,1/size.y);post.uniforms.scale.value=size.y*.5/Math.tan(camera.fov*Math.PI/360)
 renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(screenScene,ortho)
}
const roomMap=new Map(cfg.rooms.map(r=>[r.id,r])), rooms=cfg.viewer.roomOrder.map(id=>roomMap.get(id)).filter(Boolean);
const lvl=cfg.levels[0],floor=lvl.elevation;
const xz=rooms.flatMap(r=>r.boundaryXZ),minX=Math.min(...xz.map(p=>p[0])),maxX=Math.max(...xz.map(p=>p[0])),minZ=Math.min(...xz.map(p=>p[1])),maxZ=Math.max(...xz.map(p=>p[1]));
const center=new T.Vector3((minX+maxX)/2,1,(minZ+maxZ)/2),modelBounds=new T.Box3().setFromObject(model.scene),modelSize=modelBounds.getSize(new T.Vector3());
const target=center.clone(),targetDest=center.clone(),roomCenter=r=>new T.Vector3(r.boundaryXZ.reduce((s,p)=>s+p[0],0)/r.boundaryXZ.length,.15,r.boundaryXZ.reduce((s,p)=>s+p[1],0)/r.boundaryXZ.length);
let theta=1.32,phi=.63,distance=20,distDest=20,planSpan=15,planDest=15;
const safeAspect=()=>Math.max(.15,aspect);
function fitDist(r){const d=r?Math.hypot(r.width,r.depth,3.1):Math.hypot(maxX-minX,maxZ-minZ,3.1);return Math.max(3,d*(r ? .68 : .60)/Math.tan(24*Math.PI/180)/Math.min(1.34,safeAspect()));}
function fitPlan(r){const rw=r?r.width:maxX-minX,rd=r?r.depth:maxZ-minZ;return (aspect>=1?Math.max(rw,rd/aspect):Math.max(rd,rw/safeAspect()))*1.16;}
function setFocus(r,immediate=false){targetDest.copy(r?roomCenter(r):center);targetDest.y=mode==='plan'?.1:1.1;distDest=fitDist(r);planDest=fitPlan(r);if(immediate){target.copy(targetDest);distance=distDest;planSpan=planDest}dirty=true}
resizeRefit=()=>{if(mode!=='walk')setFocus(roomMap.get(selected),true)};
function formatLength(m){let inch=Math.round(m/.0254);return Math.floor(inch/12)+'′'+inch%12+'″'}
function selectRoom(r,move=true){selected=r?.id||null;document.querySelectorAll('[data-room]').forEach(b=>{let a=b.dataset.room===selected;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a))});$('roomName').textContent=r?.name||'Whole apartment';$('roomDimensions').textContent=r?'Model zone: '+formatLength(r.width)+' × '+formatLength(r.depth)+' · '+Math.round(r.areaM2*10.7639)+' sq ft'+(r.status.includes('estimate')?' (estimated zone)':''):'Drawing schedule: 614 sq ft (not model gross area).';$('roomFinish').textContent=r?r.finish:'';$('roomDrawing').textContent=r?'Revised PDF: '+r.drawingDimensions+' • not used to rescale the model.':'';$('walkRoom').disabled=!r;if(move&&mode!=='walk')setFocus(r);dirty=true;}
function jump(r){if(!r?.walkPose)return;const [x,y,z,dx,dz]=r.walkPose;pos.set(x,y,z);yaw=Math.atan2(-dx,-dz);pitch=r.id==='balcony'?-.24:r.id==='bedroom'?.088:r.id==='bathroom'?.035:-.06;keys.clear();selectRoom(r,false);dirty=true;}
function setPanel(open){document.body.classList.toggle('controls-hidden',!open);$('panelToggle').setAttribute('aria-expanded',String(open));$('panelToggle').textContent=open?'Hide controls':'Show controls';}
function setMode(next){if(!['exterior','dollhouse','plan','walk'].includes(next))return;mode=next;shadowDirty=true;keys.clear();stick=[0,0];$('knob').style.transform='';document.querySelectorAll('[data-mode]').forEach(b=>{let a=b.dataset.mode===mode;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a))});$('sectionHeight').disabled=mode==='exterior'||mode==='walk';$('autoRotate').disabled=mode==='plan'||mode==='walk';$('pad').hidden=!(touch&&mode==='walk');$('dot').hidden=mode!=='walk';$('modeHint').textContent={exterior:'Full apartment shell · drag to orbit',dollhouse:'Cutaway · orbit and choose rooms',plan:'Top-down orthographic · drag to pan',walk:'Drag to look · WASD / arrows or joystick'}[mode];if(mode==='walk'){jump(roomMap.get(selected)||rooms.find(r=>r.id==='lounge')||rooms[0]);if(touch)setPanel(false)}else setFocus(roomMap.get(selected),true);visibility();dirty=true;}
function reset(){if(mode==='walk')jump(roomMap.get(selected)||rooms[0]);else{theta=1.32;phi=.63;selectRoom(null,false);setFocus(null,true)}dirty=true}
function roomAction(r){if(mode==='walk')jump(r);else selectRoom(r)}
const normX=x=>100*(x-minX)/(maxX-minX),normZ=z=>100*(z-minZ)/(maxZ-minZ);
rooms.forEach(r=>{
 for(const id of ['rooms','map','labels']){let b=document.createElement('button');b.dataset.room=r.id;b.textContent=r.name;b.setAttribute('aria-label','Select '+r.name);b.onclick=()=>roomAction(r);$(id).append(b);if(id==='map'){let xs=r.boundaryXZ.map(p=>p[0]),zs=r.boundaryXZ.map(p=>p[1]);Object.assign(b.style,{left:normZ(Math.min(...zs))+'%',top:normX(Math.min(...xs))+'%',width:(normZ(Math.max(...zs))-normZ(Math.min(...zs)))+'%',height:(normX(Math.max(...xs))-normX(Math.min(...xs)))+'%'})}}
});
$('map').style.width='100%';$('map').style.maxWidth='300px';$('map').style.height=Math.round(270*(maxX-minX)/(maxZ-minZ))+'px';
for(const l of cfg.levels){let o=new Option(l.name,l.id);$('level').add(o)}
$('level').onchange=()=>reset();
$('modelNote').textContent=cfg.project.geometryStatus+' '+cfg.viewer.walkNotes+(grouped<meta.size?' Some geometry is unclassified; category toggles affect recognized groups only.':'');

$('panelToggle').onclick=()=>setPanel(document.body.classList.contains('controls-hidden'));$('panelClose').onclick=()=>setPanel(false);
$('help').onclick=()=>{$('helpDialog').showModal();keys.clear()};$('closeHelp').onclick=()=>$('helpDialog').close();
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('home').onclick=reset;$('clearRoom').onclick=()=>{if(mode==='walk')setMode('dollhouse');selectRoom(null)};$('walkRoom').onclick=()=>setMode('walk');
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{let p=b.dataset.view;if(p==='top'){setMode('plan');return}if(mode==='walk'||mode==='plan')setMode('dollhouse');theta={front:0,left:-Math.PI/2,back:Math.PI,right:Math.PI/2}[p];phi=Math.PI*.42;dirty=true});
$('sectionHeight').value=cfg.viewer.cutHeightM;
function cut(){clip.constant=floor+Number($('sectionHeight').value);shadowDirty=true;$('sectionValue').textContent=Number($('sectionHeight').value).toFixed(2)+' m';dirty=true}
$('sectionHeight').oninput=cut;cut();
$('sunTime').oninput=()=>{shadowDirty=true;let time=Number($('sunTime').value),a=(time-6)/12*Math.PI;sun.position.set(-9*Math.cos(a)+center.x,2+8*Math.sin(a),center.z+4);sun.intensity=.25+.9*Math.sin(a);sun.color.setHex(time<8||time>16?0xffc487:0xfff4e9);$('sunValue').textContent=Math.floor(time)+':'+(time%1?'30':'00');dirty=true};
$('showLabels').onchange=()=>dirty=true;$('showFurniture').onchange=()=>{visibility();dirty=true};
const shadow=renderer.shadowMap;shadow.enabled=true;shadow.type=T.PCFSoftShadowMap;shadow.autoUpdate=false;sun.castShadow=true;sun.shadow.mapSize.set(hd?2048:1024,hd?2048:1024);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.bottom=-9;sun.shadow.camera.top=9;sun.shadow.camera.far=32;sun.shadow.bias=-.0002;sun.shadow.normalBias=.025;sun.shadow.radius=3;sun.target.position.copy(center);scene.add(sun.target);$('sunTime').oninput();
const pointers=new Map();
function pan(dx,dy){let cam=mode==='plan'?planCamera:orbitCamera,scale=(mode==='plan'?planSpan:distance*.9)/Math.max(1,h),right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);targetDest.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);if(mode==='plan')targetDest.y=.1;target.copy(targetDest);dirty=true}
function zoom(f){if(mode==='plan'){planSpan=planDest=clamp(planSpan*f,.5,80)}else{distance=distDest=clamp(distance*f,1.4,100)}dirty=true}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});};
canvas.onpointermove=e=>{const old=pointers.get(e.pointerId);if(!old)return;let dx=e.clientX-old.x,dy=e.clientY-old.y;const others=[...pointers.entries()].filter(([id])=>id!==e.pointerId);if(mode==='walk'){yaw-=dx*.004;pitch=clamp(pitch-dy*.004,-1.4,1.4)}else if(others.length){const p=others[0][1],a=Math.hypot(old.x-p.x,old.y-p.y),b=Math.hypot(e.clientX-p.x,e.clientY-p.y);if(a>4&&b>4)zoom(a/b);pan(dx*.5,dy*.5)}else if(mode==='plan'||old.button===2||e.shiftKey)pan(dx,dy);else{theta-=dx*.007;phi=clamp(phi-dy*.007,.035,Math.PI-.035)}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:old.button});dirty=true;};
const endPointer=e=>pointers.delete(e.pointerId);canvas.onpointerup=endPointer;canvas.onpointercancel=endPointer;canvas.onlostpointercapture=endPointer;
canvas.addEventListener('wheel',e=>{if(mode==='walk')return;e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-150,150)*.0025))},{passive:false});
const pad=$('pad');function joystick(e){let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,s=Math.max(28,Math.hypot(x,y));stick=[x/s,-y/s];$('knob').style.transform='translate('+stick[0]*28+'px,'+(-stick[1]*28)+'px)'}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);joystick(e)};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))joystick(e)};pad.onlostpointercapture=()=>{stick=[0,0];$('knob').style.transform=''};
function screenshot(){render();const a=document.createElement('a');a.download='MARTCON-'+tier+'-'+mode+'.png';a.href=canvas.toDataURL('image/png');a.click()}
$('screenshot').onclick=screenshot;
addEventListener('keydown',e=>{if($('helpDialog').open||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target?.tagName))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&mode==='walk')e.preventDefault();keys.add(e.code);if(e.repeat)return;const m={Digit1:'exterior',Digit2:'dollhouse',Digit3:'plan',Digit4:'walk'}[e.code];if(m)setMode(m);if(e.code==='Escape'&&mode==='walk')setMode('dollhouse');if(e.code==='KeyR')reset();if(e.code==='KeyP')screenshot();if(e.code==='KeyH')$('panelToggle').click()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();stick=[0,0]});
function free(x,z){return x>.57&&x<3.72&&z>-11.3&&z<.86&&(z<-.73||z>.09)&&!walls.some(([a,b,u,v])=>Math.abs(x-a)<u+.14&&Math.abs(z-b)<v+.14)}
function active(){return mode==='walk'?camera:mode==='plan'?planCamera:orbitCamera}
function viewCamera(){if(mode==='walk'){camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();return camera}if(mode==='plan'){const hh=planSpan*.5;planCamera.left=-hh*aspect;planCamera.right=hh*aspect;planCamera.top=hh;planCamera.bottom=-hh;planCamera.position.set(target.x,40,target.z);planCamera.up.set(aspect>=1?1:0,0,aspect>=1?0:-1);planCamera.lookAt(target);planCamera.updateProjectionMatrix();planCamera.updateMatrixWorld();return planCamera}orbitCamera.position.copy(target).add(new T.Vector3(distance*Math.sin(phi)*Math.sin(theta),distance*Math.cos(phi),distance*Math.sin(phi)*Math.cos(theta)));orbitCamera.up.set(0,1,0);orbitCamera.lookAt(target);orbitCamera.updateMatrixWorld();return orbitCamera}
const labelButtons=[...$('labels').querySelectorAll('button')];
function updateLabels(cam){let show=$('showLabels').checked&&mode!=='walk';$('labels').hidden=!show;if(!show)return;for(let b of labelButtons){let v=roomCenter(roomMap.get(b.dataset.room));v.y=.18;v.project(cam);let valid=v.z>=-1&&v.z<=1&&Math.abs(v.x)<=.98&&Math.abs(v.y)<=.98;b.hidden=!valid;if(valid){b.style.left=(v.x*.5+.5)*100+'%';b.style.top=(-v.y*.5+.5)*100+'%';}}}
function render(){visibility();const cam=viewCamera();if(shadowDirty){shadow.needsUpdate=true;shadowDirty=false;}if(mode==='walk'){scene.background.setHex(0xfff3de);drawWalk();$('dot').style.left=normZ(pos.z)+'%';$('dot').style.top=normX(pos.x)+'%';}else{mirrorBlend.value=0;renderer.toneMapping=T.NeutralToneMapping;scene.background.setHex(0x17191b);renderer.setRenderTarget(null);renderer.render(scene,cam);renderer.toneMapping=T.NoToneMapping}updateLabels(cam);dirty=false}
function frame(now){let dt=Math.min(.05,Math.max(0,(now-prev)/1000));prev=now;
 if(mode==='walk'&&!$('helpDialog').open){const key=(a,b)=>+(keys.has(a)||keys.has(b)),x=stick[0]+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),z=stick[1]+key('KeyW','ArrowUp')-key('KeyS','ArrowDown');if(x||z){let d=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?2.4:1.45)/Math.max(1,Math.hypot(x,z)),nx=pos.x+d*(x*Math.cos(yaw)-z*Math.sin(yaw)),nz=pos.z-d*(z*Math.cos(yaw)+x*Math.sin(yaw));if(free(nx,pos.z))pos.x=nx;if(free(pos.x,nz))pos.z=nz;let r=rooms.find(r=>{let xs=r.boundaryXZ.map(p=>p[0]),zs=r.boundaryXZ.map(p=>p[1]);return pos.x>=Math.min(...xs)&&pos.x<=Math.max(...xs)&&pos.z>=Math.min(...zs)&&pos.z<=Math.max(...zs)});if(r&&r.id!==selected)selectRoom(r,false);dirty=true}}
 else if(mode!=='walk'){if($('autoRotate').checked&&(mode==='dollhouse'||mode==='exterior')&&!pointers.size){theta+=dt*.23;dirty=true}let factor=1-Math.exp(-dt*10);if(target.distanceTo(targetDest)>.003||Math.abs(distance-distDest)>.006||Math.abs(planSpan-planDest)>.006){target.lerp(targetDest,factor);distance+=(distDest-distance)*factor;planSpan+=(planDest-planSpan)*factor;dirty=true}}
 if(dirty)render();requestAnimationFrame(frame)}
if(touch)setPanel(false);selectRoom(null,false);setMode(qs.get("view")||cfg.viewer.defaultMode);$('load').hidden=true;requestAnimationFrame(frame);if(location.hash){let r=roomMap.get(location.hash.slice(1));if(r)selectRoom(r)}
}catch(e){$('statusText').textContent='Unable to load the model. '+e.message;$('retry').hidden=false;console.error(e)}

