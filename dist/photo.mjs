import {validateProject} from './model.mjs';
import {PHOTO_SESSION,photoProfile,photoSize,photoCamera,sampleOffset,safePhotoFilename,validCamera} from './photo-core.mjs';
import {localizeTree,t,getLocale} from './i18n.mjs';
import {createPhotoScene} from './photo-scene.mjs';
const $=s=>document.querySelector(s),stage=$('#photo-stage'),result=$('#photo-result'),status=$('#photo-status'),progress=$('#photo-progress'),generate=$('#photo-render'),cancel=$('#photo-cancel'),download=$('#photo-download');
document.documentElement.lang=getLocale();localizeTree(document.documentElement);document.title=t('Photo Studio')+' — Home Planner';
let renderer,world,controls,camera,observer,frame=0,busy=false,cancelled=false,closed=false,ready=false,project,session,blobURL,profile,THREE,mode='overview',sceneChanged=false,contextLost=false;
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const say=s=>{status.textContent=t(s);};
function release(){if(closed)return;closed=true;cancelled=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();world?.dispose();if(renderer){renderer.dispose();renderer.forceContextLoss();}if(blobURL)URL.revokeObjectURL(blobURL);}
window.addEventListener('pagehide',release);
$('#photo-back').addEventListener('click',e=>{e.preventDefault();release();location.replace('./');});
function fail(error){console.error('Photo studio:',error);say('Photo studio is unavailable on this device. Your plan is safe.');generate.disabled=true;cancel.hidden=true;progress.hidden=true;}
$('#photo-compose').onclick=()=>invalidate();
const settings=['photo-shot','photo-corner','photo-yaw','photo-pitch','photo-light','photo-format','photo-resolution','photo-exposure'];
function setBusy(value){busy=value;for(const id of settings)$('#'+id).disabled=value;generate.hidden=value;generate.disabled=!ready||contextLost;cancel.hidden=!value;controls.enabled=!value&&mode==='overview';progress.hidden=!value;}
function fitPixels(width,height){const r=stage.getBoundingClientRect(),s=Math.min(r.width/width,r.height/height);return {width:Math.max(1,Math.floor(width*s)),height:Math.max(1,Math.floor(height*s))};}
function invalidate(){if(closed||contextLost)return;if(busy){sceneChanged=true;return;}if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!busy&&!closed)preview();});}
function preview(){
 if(!renderer||!world||contextLost||closed)return;
 try{const size=photoSize(900,$('#photo-format').value,profile),p=fitPixels(size.width,size.height),scale=Math.min(1,900/Math.max(p.width,p.height));result.hidden=true;$('#photo-compose').hidden=true;renderer.domElement.hidden=false;renderer.setSize(Math.max(1,Math.round(p.width*scale)),Math.max(1,Math.round(p.height*scale)),false);renderer.domElement.style.width=p.width+'px';renderer.domElement.style.height=p.height+'px';camera.aspect=size.width/size.height;camera.clearViewOffset();camera.updateProjectionMatrix();renderer.toneMappingExposure=Number($('#photo-exposure').value);world.visibility(camera,mode);world.lighting($('#photo-light').value,camera);world.sample();renderer.render(world.scene,camera);download.disabled=true;stage.dataset.preview='ready';}catch(e){fail(e);}
}
function overview(){const d=world.extent*1.02;camera.fov=42;camera.position.set(d*.68,d*.91,d*.76);controls.target.set(0,.65,0);controls.update();}
function compose(){const selected=$('#photo-shot').value,interior=selected.startsWith('room:');mode=interior?'interior':selected==='current'?(session.camera.walking?'interior':'overview'):'overview';$('#interior-options').hidden=!interior;controls.enabled=mode==='overview';
 if(interior){const roomId=selected.slice(5),pose=photoCamera(project.levels[0],roomId,Number($('#photo-corner').value));if(!pose){say('No clear camera position in this room.');$('#photo-shot').value='overview';compose();return;}camera.position.fromArray(pose.position);camera.fov=72;const yaw=pose.yaw+Number($('#photo-yaw').value)*Math.PI/180,pitch=Number($('#photo-pitch').value)*Math.PI/180;camera.lookAt(camera.position.clone().add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))));}
 else if(selected==='current'&&validCamera(session.camera)){camera.position.fromArray(session.camera.position);camera.fov=session.camera.fov;controls.target.fromArray(session.camera.target);if(mode==='overview')controls.update();else camera.lookAt(controls.target);}
 else overview();camera.updateProjectionMatrix();invalidate();}
async function renderPhoto(){
 if(busy||!ready||closed||contextLost)return;cancelled=false;sceneChanged=false;setBusy(true);download.disabled=true;result.hidden=false;renderer.domElement.hidden=true;const size=photoSize($('#photo-resolution').value,$('#photo-format').value,profile),{width,height}=size;
 let ao=null;try{result.width=width;result.height=height;const fit=fitPixels(width,height);result.style.width=fit.width+'px';result.style.height=fit.height+'px';const ctx=result.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();world.visibility(camera,mode);world.lighting($('#photo-light').value,camera);renderer.toneMappingExposure=Number($('#photo-exposure').value);progress.max=profile.samples;progress.value=0;say('Rendering photo…');
 // AO is intentionally desktop-only and capped at 1600 px to keep memory bounded.
 if(profile.name==='desktop'&&Math.max(width,height)<=1600){try{const {makePhotoAO}=await import('./photo-ao.mjs');if(!cancelled&&!closed)ao=await makePhotoAO(renderer,world.scene,camera,width,height);}catch(e){console.warn('Photo AO unavailable',e);}}
 stage.dataset.ambientOcclusion=ao?'enabled':'disabled';
 for(let i=0;i<profile.samples;i++){await nextFrame();if(cancelled||closed||contextLost)break;const [dx,dy]=sampleOffset(i,profile.samples);camera.setViewOffset(width,height,dx*.55,dy*.55,width,height);world.sample(dx,dy);if(ao){try{ao.render();}catch(e){console.warn('Photo AO fallback',e);ao.dispose();ao=null;stage.dataset.ambientOcclusion='disabled';renderer.render(world.scene,camera);}}else renderer.render(world.scene,camera);ctx.globalAlpha=1/(i+1);ctx.drawImage(renderer.domElement,0,0,width,height);progress.value=i+1;}
 camera.clearViewOffset();ctx.globalAlpha=1;if(closed)return;if(cancelled||contextLost){say(contextLost?'Photo studio is unavailable on this device. Your plan is safe.':'Render cancelled');invalidate();return;}
 if(sceneChanged){say('Assets changed during rendering. Generate the photo again.');invalidate();return;}
 stage.dataset.rendered=width+'x'+height;download.disabled=false;$('#photo-compose').hidden=false;say('Photo ready'); 
 }catch(error){fail(error);if(!contextLost)invalidate();}finally{ao?.dispose();if(!closed){setBusy(false);if(cancelled&&!contextLost||sceneChanged)invalidate();}}}
generate.onclick=renderPhoto;cancel.onclick=()=>{cancelled=true;};
download.onclick=()=>{if(download.disabled)return;result.toBlob(blob=>{if(!blob||closed)return;if(blobURL)URL.revokeObjectURL(blobURL);blobURL=URL.createObjectURL(blob);const a=document.createElement('a');a.href=blobURL;a.download=safePhotoFilename(project.name);a.click();},'image/png');};
async function init(){
 try{session=JSON.parse(sessionStorage.getItem(PHOTO_SESSION)||'null');project=validateProject(JSON.parse(localStorage.getItem('custom-home.project.v1')||'null'));if(!session||session.projectId!==project.id)throw Error('Open from Project files');$('#photo-project').textContent=project.name;
 profile=photoProfile({coarse:matchMedia('(pointer:coarse)').matches,memory:navigator.deviceMemory??8,cores:navigator.hardwareConcurrency??8});stage.dataset.profile=profile.name;
 THREE=await import('three');const {OrbitControls}=await import('./vendor/OrbitControls.js');if(closed)return;
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default',preserveDrawingBuffer:false});renderer.setPixelRatio(1);renderer.toneMapping=THREE.AgXToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.domElement.setAttribute('aria-label',t('Photo composition preview'));stage.prepend(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(closed)return;contextLost=true;cancelled=true;fail(Error('WebGL context lost'));});
 camera=new THREE.PerspectiveCamera(42,1,.04,2000);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.maxPolarAngle=Math.PI/2-.025;controls.minDistance=.5;controls.addEventListener('change',invalidate);
 world=createPhotoScene(THREE,renderer,project.levels[0],profile,invalidate);for(const r of world.rooms){const o=document.createElement('option');o.value='room:'+r.id;o.textContent=t(r.name);$('#photo-shot').append(o);}
 if(validCamera(session.camera)){$('#photo-shot option[value=current]').hidden=false;}
 for(const edge of [...new Set([640,960,1600,2560].filter(v=>v<=profile.maxEdge).concat(profile.maxEdge))]){const o=document.createElement('option');o.value=edge;o.textContent=edge+' px';$('#photo-resolution').append(o);}$('#photo-resolution').value=String(Math.min(960,profile.maxEdge));
 $('#device-note').textContent=t('Device-limited quality')+' · '+profile.maxEdge+' px · '+profile.samples+' '+t('samples');
 for(const id of ['photo-shot','photo-corner','photo-yaw','photo-pitch'])$('#'+id).addEventListener('input',compose);
 for(const id of ['photo-light','photo-format','photo-exposure'])$('#'+id).addEventListener('input',invalidate);
 observer=new ResizeObserver(()=>{if(!busy&&!result.hidden){const p=fitPixels(result.width,result.height);result.style.width=p.width+'px';result.style.height=p.height+'px';}else invalidate();});observer.observe(stage);compose();say('Loading local materials and furniture…');await world.ready;if(closed||contextLost)return;ready=true;generate.disabled=false;say('Ready to generate');stage.dataset.assets=String(world.assetCount());invalidate();
 }catch(error){if(!closed)fail(error);}
}
init();
