import * as THREE from 'three';
const $=id=>document.getElementById(id),root=$('game'),ui=$('ui');
let renderer,scene,camera,clock,raf,paused=true,menu=true,talking=false,flashlight=false,voice=false,mic=null,analyser=null,recognition=null;
const state={items:[],notes:[],chapter:0,battery:100,trust:0};
const keys={},colliders=[],objects=[],lights=[];
let mouseDown=false;
let audioContext=null,masterGain=null,ambientNodes=[],lastFootstep=0;
function initAudio(){
 if(audioContext){if(audioContext.state==='suspended')audioContext.resume();return}
 try{
  audioContext=new (window.AudioContext||window.webkitAudioContext)();
  masterGain=audioContext.createGain();masterGain.gain.value=.34;masterGain.connect(audioContext.destination);
  const hum=audioContext.createOscillator(),humGain=audioContext.createGain();
  hum.type='sawtooth';hum.frequency.value=47;humGain.gain.value=.018;hum.connect(humGain);humGain.connect(masterGain);hum.start();ambientNodes.push(hum,humGain);
  const sub=audioContext.createOscillator(),subGain=audioContext.createGain();
  sub.type='sine';sub.frequency.value=31;subGain.gain.value=.045;sub.connect(subGain);subGain.connect(masterGain);sub.start();ambientNodes.push(sub,subGain);
 }catch(e){console.warn('Game audio unavailable',e)}
}
function tone(freq=440,duration=.12,wave='sine',volume=.08,slide=0){
 if(!audioContext||!masterGain)return;
 try{const o=audioContext.createOscillator(),g=audioContext.createGain(),now=audioContext.currentTime;o.type=wave;o.frequency.setValueAtTime(freq,now);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),now+duration);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(volume,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+duration);o.connect(g);g.connect(masterGain);o.start(now);o.stop(now+duration+.03)}catch{}
}
function sound(kind){
 if(!audioContext)initAudio();
 if(kind==='menu'){tone(110,.55,'triangle',.11,-55);setTimeout(()=>tone(58,.8,'sine',.08,-15),140)}
 if(kind==='select'){tone(520,.07,'square',.035,110)}
 if(kind==='step'){tone(72,.075,'triangle',.055,-25)}
 if(kind==='interact'){tone(330,.09,'sine',.055,180)}
 if(kind==='flash'){tone(780,.045,'square',.045,-360);setTimeout(()=>tone(160,.13,'sawtooth',.025,-70),45)}
 if(kind==='scare'){tone(95,.7,'sawtooth',.12,-70)}
 if(kind==='pickup'){tone(440,.09,'sine',.06,220);setTimeout(()=>tone(660,.12,'sine',.05,120),95)}
}
function speakCharacter(text){
 if(!('speechSynthesis'in window)||!text)return;
 try{window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);const cfg={
 'Ollie':[.92,.92],'Mr. Wicks':[.78,.88],'Mozzy':[1.18,1.12],
 'Razzle':[.68,.78],'Vox':[.88,1.02],'Tumble':[1.22,1.08]
 }[active]||[1,1];u.pitch=cfg[0];u.rate=cfg[1];u.volume=.9;
 const voices=window.speechSynthesis.getVoices();const v=voices.find(x=>/^en/i.test(x.lang)&&/natural|online|neural/i.test(x.name))||voices.find(x=>/^en/i.test(x.lang));if(v)u.voice=v;
 window.speechSynthesis.speak(u)}catch(e){console.warn('Character voice unavailable',e)}
}
let yaw=0,pitch=0,task=0,active='Ollie',dialogue='first',toastTime=0;
const material=(c)=>new THREE.MeshBasicMaterial({color:c,fog:true});
const m={wall:material(0x514e49),floor:material(0x353535),wood:material(0x46372b),metal:material(0x55585a),gold:material(0x92744e),glow:material(0x9b8060),dark:material(0x17191b)};
function box(x,y,z,w,h,d,mat,solid=true,label=''){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);scene.add(o);if(solid)colliders.push({x,z,w,d});if(label){o.userData.label=label;objects.push(o)}return o}
function wall(x,z,w,d){box(x,2,z,w,4,d,m.wall)}
function point(x,y,z,intensity=.4){const l=new THREE.PointLight(0xffc88c,intensity,15);l.position.set(x,y,z);scene.add(l);lights.push(l)}
function character(name,x,z,color,kind='round'){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const shell=material(color),joint=material(0x17191b),eye=material(0xe2d8bd),pupil=material(0x090909);
 function part(geo,mat,px,py,pz,sx=1,sy=1,sz=1){const o=new THREE.Mesh(geo,mat);o.position.set(px,py,pz);o.scale.set(sx,sy,sz);g.add(o);return o}
 part(new THREE.BoxGeometry(.8,.9,.48),shell,0,1.15,0);part(new THREE.CylinderGeometry(.17,.2,.3,12),joint,0,.62,0);
 for(const s of [-1,1]){part(new THREE.CylinderGeometry(.13,.16,.52,12),shell,s*.55,1.2,0).rotation.z=s*.15;part(new THREE.SphereGeometry(.12,12,10),joint,s*.56,.9,0);part(new THREE.CylinderGeometry(.12,.15,.43,12),shell,s*.58,.68,0).rotation.z=s*.08;part(new THREE.BoxGeometry(.24,.16,.25),joint,s*.58,.42,.05);part(new THREE.CylinderGeometry(.16,.18,.42,12),shell,s*.2,.28,0);part(new THREE.BoxGeometry(.3,.12,.4),joint,s*.2,.05,.08)}
 let head;if(name==='Mozzy'){head=part(new THREE.CylinderGeometry(.58,.58,.25,32),material(0xa76536),0,2.05,0);head.rotation.x=Math.PI/2;part(new THREE.CylinderGeometry(.53,.53,.26,32),material(0xe3bd68),0,2.05,.02).rotation.x=Math.PI/2;for(const p of [[-.3,2.28],[.3,2.25],[-.3,1.83],[.3,1.85],[0,2.05]])part(new THREE.SphereGeometry(.1,12,10),material(0x9a3025),p[0],p[1],.17,1,.7,.4)}
 else if(name==='Razzle'){part(new THREE.SphereGeometry(.5,24,18),material(0x090b10),0,2.08,0);part(new THREE.SphereGeometry(.5,24,18),shell,.13,2.08,.08);part(new THREE.TorusGeometry(.57,.035,8,32),m.gold,0,2.08,0)}
 else if(kind==='box')head=part(new THREE.BoxGeometry(.8,.75,.7),shell,0,2.05,0);else head=part(new THREE.SphereGeometry(.5,24,18),shell,0,2.05,0);
 for(const s of [-1,1]){part(new THREE.SphereGeometry(.13,12,10),joint,s*.2,2.1,.4);part(new THREE.SphereGeometry(.075,12,10),eye,s*.2,2.1,.47);part(new THREE.SphereGeometry(.035,10,8),pupil,s*.2,2.1,.52)}
 if(name==='Ollie'){part(new THREE.CylinderGeometry(.32,.4,.48,24),m.dark,0,2.65,0);part(new THREE.CylinderGeometry(.5,.5,.07,24),m.dark,0,2.4,0)}
 if(name==='Tumble'){for(const s of [-1,1])part(new THREE.TorusGeometry(.24,.035,8,20),m.gold,s*.68,1.1,0)}
 g.userData={label:name,isCharacter:true};objects.push(g);return g;
}
const lines={
'Ollie':{first:['A very late guest. You look familiar. Have we met?',['I’m looking for my daughter.','daughter'],['What happened here?','history'],['Who are you?','who']],daughter:['A little girl left a drawing. Six friends. A stage. Then the lights went funny.',['What did she leave?','drawing'],['Who warned you?','warning']],history:['The restaurant closed after a maintenance incident. Posters are good at smiling while they lie.',['What kind of incident?','incident']]},
'Mr. Wicks':{first:['You are not on the guest list. Ask carefully.',['Where is my daughter?','child'],['What happened here?','incident']]},
'Mozzy':{first:['PIZZA TIME. I remember a little guest hiding by the stage.',['Where did she go?','child'],['Who was with her?','company']]},
'Razzle':{first:['THE SUN WENT OUT. I SAW A SMALL SHADOW RUN BELOW.',['What was the shadow?','shadow'],['What is below?','below']]},
'Vox':{first:['VOICEPRINT UNRECOGNIZED. FAMILY RECORD DETECTED.',['Have you seen my daughter?','child'],['Can you help me?','help']]},
'Tumble':{first:['I heard tiny footsteps behind the curtains.',['Whose footsteps?','steps'],['Are you afraid?','fear']]}
};
function nearest(){let best=null,dist=3.5;for(const o of objects){if(!o.visible)continue;const p=o.getWorldPosition(new THREE.Vector3()),d=p.distanceTo(camera.position);if(d<dist){dist=d;best=o}}return best}
function toast(s){$('toast').textContent=s;$('toast').style.display='block';toastTime=3}
function addNote(s){if(!state.notes.includes(s))state.notes.push(s)}
function show(id){$(id).style.display='flex'}function hide(id){$(id).style.display='none'}
function build(){
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(root.clientWidth,root.clientHeight);renderer.domElement.tabIndex=0;renderer.domElement.style.outline='none';root.insertBefore(renderer.domElement,ui);
 scene=new THREE.Scene();scene.background=new THREE.Color(0x151719);scene.fog=new THREE.FogExp2(0x151719,.035);
 camera=new THREE.PerspectiveCamera(75,root.clientWidth/root.clientHeight,.08,100);camera.position.set(0,1.65,14);scene.add(camera);
 scene.add(new THREE.HemisphereLight(0xb8c5d1,0x393027,.7));const amb=new THREE.AmbientLight(0x9a948a,.5);scene.add(amb);
 const spot=new THREE.SpotLight(0xffe8c5,0,28,Math.PI/8,.5,1);camera.add(spot);spot.target.position.set(0,0,-1);camera.add(spot.target);window.flashlightLight=spot;
 box(0,-.15,0,28,.3,42,m.floor,false);wall(-14,0,.5,42);wall(14,0,.5,42);wall(0,21,28,.5);wall(0,-21,28,.5);
 wall(-5,8,.3,14);wall(5,8,.3,14);wall(-5,-8,.3,12);wall(5,-8,.3,12);
 box(0,.6,11,5,1.2,1,m.wood);box(0,1,11,1,.1,.2,m.gold,false,'Reception terminal');
 for(let z=10;z>=-14;z-=6){for(let x of [-10,-5,0,5,10]){point(x,3.6,z,.28);box(x,3.7,z,1.1,.08,.25,m.glow,false)}}
 for(let x of [-9,9])for(let z of [5,-2,-9])box(x,.65,z,1.5,1.3,2,m.wood);
 box(-10,.35,-11,.3,.1,.5,m.gold,false,'Employee entrance key');
 box(1,.12,13,.4,.04,.3,m.glow,false,'Unsent message');
 box(-10,1.2,-15,.5,1,.3,m.metal,true,'Lighting breaker');
 box(0,.4,-17,10,.8,3,m.wood);box(0,1.2,-15,1,.12,.12,m.gold,false,'Stage microphone');
 box(2,.15,-15,.4,.06,.4,m.glow,false,'Child’s drawing');
 character('Ollie',-7,-14,0x55436d);character('Mr. Wicks',-3,-17,0x4b4540,'box');character('Mozzy',-1,-17,0x9b5735);character('Razzle',1,-17,0x11151a);character('Vox',3,-17,0x51434b,'box');character('Tumble',5,-17,0x823b35);
 clock=new THREE.Clock();
}
function interact(){sound('interact');const o=nearest();if(!o){toast('Nothing within reach.');return}const n=o.userData.label;if(n==='Employee entrance key'){state.items.push('Employee key');o.visible=false;toast('Employee key collected.');addNote('A brass key was left near the service corridor.')}else if(n==='Unsent message'){o.visible=false;state.chapter=1;toast('CHAPTER 1 — WELCOME TO WONDERBITE');addNote('If you hear her voice, do not follow it below the stage.')}else if(n==='Lighting breaker'){if(!state.items.includes('Employee key'))toast('Locked. Find the employee key.');else{lights.forEach(l=>l.intensity=1.5);toast('MAIN LIGHTING RESTORED');addNote('The building power came back on by itself.')}}else if(n==='Child’s drawing'){o.visible=false;toast('You found your daughter’s drawing.');addNote('A drawing shows six performers beneath a dark stage.')}else if(n==='Stage microphone'){toast('A low voice whispers: One more song.');addNote('The stage microphone is warm.')}else toast('The terminal flickers: WELCOME BACK.')}
function talk(){sound('select');const o=nearest();if(!o?.userData.isCharacter){toast('No performer close enough to talk to.');return}active=o.userData.label;dialogue='first';showTalk()}
function showTalk(){talking=true;document.exitPointerLock?.();const a=lines[active]?.[dialogue]||lines[active].first;$('speaker').textContent=active.toUpperCase();$('line').textContent=a[0];speakCharacter(a[0]);sound('select');const r=$('responses');r.innerHTML='';for(const choice of a.slice(1)){const b=document.createElement('button');b.textContent=choice[0];b.onclick=()=>{dialogue=choice[1];if(choice[1]==='trust')state.trust++;showTalk()};r.appendChild(b)}show('dialogue');if(voice&&recognition)try{recognition.start()}catch{}}
async function enableMic(){try{mic=await navigator.mediaDevices.getUserMedia({audio:true});const ctx=new AudioContext();analyser=ctx.createAnalyser();ctx.createMediaStreamSource(mic).connect(analyser);voice=true;$('micDiag').style.display='block';$('micStatus').textContent='Microphone permission granted.';const data=new Uint8Array(analyser.fftSize);const tick=()=>{if(!analyser)return;analyser.getByteTimeDomainData(data);let v=0;for(const n of data)v+=((n-128)/128)**2;const level=Math.min(100,Math.round(Math.sqrt(v/data.length)*320));$('micLevelText').textContent=level+'%';$('micLevelBar').style.width=level+'%';requestAnimationFrame(tick)};tick();const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(SR){recognition=new SR();recognition.lang='en-US';recognition.continuous=true;recognition.onresult=e=>{if(!talking)return;const said=e.results[e.results.length-1][0].transcript.toLowerCase();const choices=[...$('responses').querySelectorAll('button')];const idx=choices.findIndex(b=>said.includes(b.textContent.toLowerCase()));if(idx>=0)choices[idx].click()};recognition.onerror=e=>$('micStatus').textContent='Speech recognition: '+e.error+'; use buttons.'}else $('micStatus').textContent='Mic is active; speech recognition is unavailable. Use reply buttons.'}catch(e){$('micDiag').style.display='block';$('micStatus').textContent='Microphone unavailable: '+e.message}}
function stopMic(){if(recognition)try{recognition.stop()}catch{};mic?.getTracks().forEach(t=>t.stop());mic=null;analyser=null;voice=false}
function start(useMic,isNew){initAudio();sound('menu');if(isNew){state.items=[];state.notes=[];state.chapter=0;state.battery=100;camera.position.set(0,1.65,14);yaw=0;pitch=0}if(useMic)enableMic();menu=false;paused=false;hide('micConsent');$('menu').style.display='none';$('hud').style.display='block';renderer.domElement.requestPointerLock?.()}
function update(dt){if(menu||paused||talking)return;const f=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),v=new THREE.Vector3();if(keys.KeyW)v.add(f);if(keys.KeyS)v.sub(f);if(keys.KeyD)v.add(r);if(keys.KeyA)v.sub(r);if(v.lengthSq()){v.normalize();const speed=keys.ShiftLeft?5:3;if(performance.now()-lastFootstep>(keys.ShiftLeft?310:470)){sound('step');lastFootstep=performance.now()}const nx=camera.position.x+v.x*speed*dt,nz=camera.position.z+v.z*speed*dt;if(!colliders.some(c=>Math.abs(nx-c.x)<c.w/2+.3&&Math.abs(camera.position.z-c.z)<c.d/2+.3))camera.position.x=nx;if(!colliders.some(c=>Math.abs(camera.position.x-c.x)<c.w/2+.3&&Math.abs(nz-c.z)<c.d/2+.3))camera.position.z=nz}camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;const o=nearest();$('prompt').style.display=o?'block':'none';if(o)$('prompt').textContent=(o.userData.isCharacter?'[T] TALK':'[E] INTERACT')+' — '+o.userData.label.toUpperCase();if(toastTime>0&&(toastTime-=dt)<=0)$('toast').style.display='none'}
function frame(){raf=requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.1);update(dt);renderer.render(scene,camera)}
function resize(){camera.aspect=root.clientWidth/root.clientHeight;camera.updateProjectionMatrix();renderer.setSize(root.clientWidth,root.clientHeight)}
build();$('hud').style.display='none';frame();
$('new').onclick=()=>{show('micConsent');$('micYes').onclick=()=>start(true,true);$('micNo').onclick=()=>start(false,true)};
$('continue').onclick=()=>{show('micConsent');$('micYes').onclick=()=>start(true,false);$('micNo').onclick=()=>start(false,false)};
$('directions').onclick=()=>show('directionsPanel');$('resume').onclick=()=>{paused=false;hide('pause');renderer.domElement.requestPointerLock?.()};
$('journalBtn').onclick=()=>{hide('pause');$('journalText').innerHTML='<b>Evidence</b><br>'+state.notes.join('<br>')+'<br><br><b>Inventory</b><br>'+state.items.join(', ');show('journal')};
$('saveBtn').onclick=()=>{localStorage.setItem('lastCallSave',JSON.stringify(state));toast('GAME SAVED ON THIS PC')};
$('mainMenu').onclick=()=>{paused=false;menu=true;stopMic();window.speechSynthesis?.cancel();hide('pause');$('menu').style.display='flex';$('hud').style.display='none';document.exitPointerLock?.()};
$('endTalk').onclick=()=>{talking=false;window.speechSynthesis?.cancel();if(recognition)try{recognition.stop()}catch{};hide('dialogue');renderer.domElement.requestPointerLock?.()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>hide(b.dataset.close));
renderer.domElement.addEventListener('click',()=>{if(!menu&&!paused&&!talking){renderer.domElement.focus();try{renderer.domElement.requestPointerLock?.()}catch{}}});
renderer.domElement.addEventListener('mousedown',()=>{mouseDown=true;renderer.domElement.focus()});
document.addEventListener('mouseup',()=>{mouseDown=false});
document.addEventListener('mousemove',e=>{if((document.pointerLockElement===renderer.domElement||mouseDown)&&!paused&&!menu&&!talking){yaw-=e.movementX*.002;pitch=Math.max(-1.2,Math.min(1.2,pitch-e.movementY*.002))}});
document.addEventListener('pointerlockerror',()=>{toast('Mouse capture unavailable. Click and drag to look around.')});
window.addEventListener('blur',()=>{mouseDown=false;for(const k in keys)keys[k]=false});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Escape'&&!menu){if(talking){$('endTalk').click();return}paused=!paused;paused?show('pause'):hide('pause');document.exitPointerLock?.()}if(menu||paused||talking)return;if(e.code==='KeyE')interact();if(e.code==='KeyT')talk();if(e.code==='KeyF'){flashlight=!flashlight;window.flashlightLight.intensity=flashlight?3:0;sound('flash')}if(e.code==='Tab'){e.preventDefault();$('journalBtn').click()}});
document.addEventListener('keyup',e=>keys[e.code]=false);\ndocument.addEventListener('click',e=>{if(e.target.closest('button')){initAudio();sound('select')}},{capture:true});window.addEventListener('resize',resize);window.addEventListener('beforeunload',()=>{cancelAnimationFrame(raf);stopMic();renderer.dispose()});
