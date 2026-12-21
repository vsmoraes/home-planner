import {detectRooms,containsPoint} from './interior.mjs';
import {renderViews,imageName,slug,RENDER_QUALITIES} from './render-plan.mjs';
import {makeRenderZip} from './render-zip.mjs';
import {renderPolicy,RENDER_MODES} from './render-capabilities.mjs';
import {normalizeCameras,photoView,savedCamera} from './photo-camera.mjs';
const detectInside=(r,p)=>containsPoint(r.points,{x:p[0],y:p[2]});
const delay=()=>new Promise(r=>setTimeout(r,25));
export function createRenderStudio({getProject,getViewer,updateCameras}){
 const el=id=>document.getElementById('render-'+id),dialog=el('dialog'),scope=el('scope'),room=el('room'),quality=el('quality'),lighting=el('light'),generate=el('generate'),cancel=el('cancel'),status=el('status'),progress=el('progress'),gallery=el('gallery'),zip=el('zip'),mode=el('mode'),saved=el('saved'),fov=el('fov'),elev=el('elevation'),yaw=el('yaw'),sampleInput=el('samples'),finish=el('finish'),preview=el('preview');
 let project,level,current,rooms=[],views=[],baseViews=[],cache=new Map(),controller=null,files=[],galleryProject='',zipBusy=false,revision=0,cap=null,policy=null,cameras=[],cameraChanged=false,finishEarly=false,firstOpen=true;
 const controls=[scope,room,quality,lighting,mode,saved,fov,elev,yaw,sampleInput,el('denoise'),el('power'),el('temp'),el('camera-name')];
 function setBusy(b){for(const x of controls)x.disabled=b;generate.disabled=b||!getViewer()||!views.length;cancel.hidden=!b;zip.disabled=b||zipBusy||!files.length;el('save-camera').disabled=b||!views.length||cameras.length>=40;el('restore-camera').disabled=b||!getViewer()||!views.length;el('delete-camera').disabled=b||!saved.value;if(!b)finish.hidden=true;if(!b&&['all','overview'].includes(scope.value))fov.disabled=elev.disabled=yaw.disabled=true;}
 function listCameras(id=saved.value){
  cameras=normalizeCameras(project.renderCameras);saved.replaceChildren(...cameras.map(c=>new Option(c.name,c.id)));if(cameras.some(c=>c.id===id))saved.value=id;
  scope.querySelector('[value=saved]').disabled=!cameras.length;if(scope.value==='saved'&&!cameras.length)scope.value='current';
 }
 function refresh(resetCamera=false){
  el('room-field').hidden=scope.value!=='room';el('saved-field').hidden=scope.value!=='saved';el('delete-camera').hidden=scope.value!=='saved';
  const key=scope.value+'|'+room.value;
  if(scope.value==='saved'){const c=cameras.find(c=>c.id===saved.value);baseViews=c?[{...c,kind:'saved'}]:[];}
  else{if(!cache.has(key))cache.set(key,renderViews(level,{scope:scope.value,roomId:room.value,current}));baseViews=cache.get(key);}
  if(resetCamera){
   const v=baseViews[0];fov.value=v?.fov||42;elev.value=0;yaw.value=0;cameraChanged=false;
   const r=rooms.find(r=>r.id===v?.roomId)||rooms.find(r=>v&&detectInside(r,v.position));
   const h=r?Math.min(...r.walls.map(s=>level.walls.find(w=>w.id===s.wallId)?.height||2700)):Infinity;
   elev.min=String(Math.max(-800,Math.ceil((100-(v?.position[1]||1600))/10)*10));elev.max=String(Math.max(0,Math.min(800,Math.floor((h-100-(v?.position[1]||1600))/10)*10)));
  }
  // Auto batch cameras keep their individual framing; photography adjustments
  // are intentionally scoped to the current or first selected room viewpoint.
  const editable=scope.value!=='all'&&scope.value!=='overview';
  views=editable&&cameraChanged?baseViews.map((v,i)=>i===0?photoView(v,{fov:+fov.value,eyeOffset:+elev.value,yaw:+yaw.value}):v):baseViews;
  fov.disabled=elev.disabled=yaw.disabled=!editable||!!controller;
  el('fov-label').value=fov.value+'°';el('yaw-label').value=yaw.value+'°';
  el('elevation-label').value=project.unit==='imperial'?(+elev.value/304.8).toFixed(2)+' ft':(+elev.value/1000).toFixed(2)+' m';
  el('power-label').value=el('power').value+'%';el('temp-label').value=el('temp').value+' K';
  const q=RENDER_QUALITIES[quality.value];policy=renderPolicy(cap,mode.value,q,+sampleInput.value);
  const photo=policy.mode==='photo';el('photo-options').hidden=!(photo||mode.value==='photo');
  el('device').textContent=cap?.webgl?(cap.photo?'Path tracing supported by this graphics context. ':'Path tracing unavailable; raster rendering supported. ')+(policy.reason||'Recommended: '+RENDER_MODES[policy.mode])+ (photo?' · '+policy.samples+' samples at '+policy.traceWidth+' × '+policy.traceHeight+' internal pixels.':''):'3D graphics unavailable in this browser.';
  const w=policy.width||q.width,h=policy.height||q.height;
  el('count').textContent=views.length?views.length+' image'+(views.length===1?'':'s')+' · '+w+' × '+h+' px each'+(scope.value==='all'&&views.length<1+rooms.length*2?' · some small or obstructed rooms have fewer safe views':''):'No suitable camera views. Choose another room or the entire home.';
  generate.textContent=views.length===1?'Generate image':'Generate '+views.length+' images';
  el('camera-note').textContent=editable?(views.length>1?'Photography adjustments affect the first view. Save it to render separately.':'Adjust the viewpoint and save it with your project. Use View in 3D to inspect the framing.'):'Choose Current camera, One room or Saved viewpoint to adjust a camera.';
  setBusy(!!controller);if(!editable)fov.disabled=elev.disabled=yaw.disabled=true;
 }
 function open(){
  if(dialog.open)return;
  if(!controller){
   project=structuredClone(getProject());level=project.levels[project.activeLevel];current=getViewer()?.getRenderContext();cap=getViewer()?.getRenderCapabilities();if(firstOpen&&cap?.mobile){quality.value='draft';sampleInput.value='8';}firstOpen=false;rooms=detectRooms(level).sort((a,b)=>a.name.localeCompare(b.name));cache=new Map();listCameras();
   const selected=current?.roomId||room.value;
   room.replaceChildren(...rooms.map(r=>new Option(r.name,r.id)));if(rooms.some(r=>r.id===selected))room.value=selected;
   scope.querySelector('[value=room]').disabled=!rooms.length;scope.querySelector('[value=all]').disabled=!rooms.length;
   if(!rooms.length&&['room','all'].includes(scope.value))scope.value='overview';
   if(!getViewer())status.textContent='3D rendering is unavailable on this device. You can still edit and export your 2D plan.';
   else if(!files.length)status.textContent='';
   refresh(true);
  }
  dialog.showModal();
 }
 function removeImages(){revision++;for(const f of files)URL.revokeObjectURL(f.url);files=[];gallery.replaceChildren();el('results').hidden=true;}
 function addImage(blob,view,index,effective){
  const name=imageName(project.name,view,index,lighting.value),url=URL.createObjectURL(blob),entry={name,blob,url};files.push(entry);
  const card=document.createElement('article'),img=document.createElement('img'),label=document.createElement('span'),a=document.createElement('a');
  img.src=url;img.alt=view.name;img.loading='lazy';label.textContent=view.name+' · '+(RENDER_MODES[effective]||'Enhanced');a.href=url;a.download=name;a.className='button subtle';a.textContent='PNG ↓';a.setAttribute('aria-label','Download '+view.name+' PNG');card.append(img,label,a);gallery.append(card);
  el('gallery-title').textContent=galleryProject+' · '+files.length+' image'+(files.length===1?'':'s');el('results').hidden=false;
 }
 async function run(){
  if(controller||!views.length||!getViewer())return;
  const job=controller=new AbortController(),batch=views.slice(),q=quality.value,l=lighting.value;let session,fallback='';
  removeImages();galleryProject=project.name;setBusy(true);progress.hidden=false;progress.max=batch.length;progress.value=0;preview.hidden=true;
  try{
   status.textContent='Preparing render…';await delay();if(job.signal.aborted)return;
   const settings={level,quality:q,lighting:l,mode:mode.value,samples:+sampleInput.value,lampPower:+el('power').value,temperature:+el('temp').value,denoise:el('denoise').checked,capabilities:cap};
   session=await getViewer().createRenderSession(settings);
   for(let i=0;i<batch.length&&!job.signal.aborted;i++){
    finishEarly=false;finish.hidden=true;status.textContent='Rendering '+(i+1)+' of '+batch.length+' · '+batch[i].name;await delay();if(job.signal.aborted)break;
    const callbacks={signal:job.signal,shouldFinish:()=>finishEarly,onProgress:e=>{
     if(e.fallback)fallback=e.phase;
     status.textContent=(i+1)+' / '+batch.length+' · '+batch[i].name+' · '+e.phase+(e.total>1?' ('+e.sample+'/'+e.total+' samples)':'');
     progress.value=i+(e.total?e.sample/e.total:0);if(e.canvas){preview.hidden=false;preview.getContext('2d').drawImage(e.canvas,0,0,preview.width,preview.height);}
     finish.hidden=!(session.policy.mode==='photo'&&e.sample>0&&e.sample<e.total);
    }};
    let blob;try{blob=await session.render(batch[i],callbacks);}catch(e){if(job.signal.aborted||session.policy.mode!=='photo')throw e;session.dispose();fallback='Photorealistic rendering failed; restarted using Enhanced Draft.';status.textContent=fallback;await delay();session=await getViewer().createRenderSession({...settings,mode:'enhanced',quality:'draft'});blob=await session.render(batch[i],callbacks);}
    if(job.signal.aborted)break;addImage(blob,batch[i],i,session.policy.mode);progress.value=i+1;
   }
   status.textContent=job.signal.aborted?'Rendering cancelled. Completed images are available below.':'Finished · '+files.length+' image'+(files.length===1?'':'s')+' ready to download.'+(fallback?' '+fallback:'');
  }catch(e){status.textContent=job.signal.aborted?'Rendering cancelled. Completed images are available below.':'Could not finish rendering. '+(e.message||'Try Draft quality.');}
  finally{session?.dispose();controller=null;progress.hidden=true;preview.hidden=true;setBusy(false);refresh();}
 }
 generate.onclick=run;
 cancel.onclick=()=>{controller?.abort();status.textContent='Stopping render…';};finish.onclick=()=>{finishEarly=true;finish.hidden=true;};
 el('close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>controller?.abort());dialog.addEventListener('cancel',()=>controller?.abort());
 for(const e of [scope,room,saved])e.addEventListener('change',()=>refresh(true));
 for(const e of [quality,lighting,mode,sampleInput])e.addEventListener('change',()=>refresh());
 for(const e of [fov,elev,yaw])e.addEventListener('input',()=>{cameraChanged=true;refresh();});
 for(const e of [el('power'),el('temp')])e.addEventListener('input',()=>refresh());
 el('save-camera').onclick=()=>{
  if(controller||!views[0]||cameras.length>=40)return;
  const name=el('camera-name').value.trim()||views[0].name,existing=scope.value==='saved'?cameras.find(c=>c.id===saved.value&&c.name===name):null;
  const c=savedCamera(views[0],name,existing?.id||crypto.randomUUID?.()||Date.now().toString(36));
  const next=[...cameras.filter(x=>x.id!==c.id),c];if(updateCameras?.(next)!==true)return;project.renderCameras=next;listCameras(c.id);scope.value='saved';el('camera-name').value='';refresh(true);status.textContent='Viewpoint saved with the project.';
 };
 el('restore-camera').onclick=()=>{if(controller||!views[0]||!getViewer())return;getViewer().restoreRenderCamera(views[0]);dialog.close();};
 el('delete-camera').onclick=()=>{if(controller||scope.value!=='saved')return;const next=cameras.filter(c=>c.id!==saved.value);if(updateCameras?.(next)!==true)return;project.renderCameras=next;listCameras();refresh(true);status.textContent='Viewpoint removed.';};
 zip.onclick=async()=>{
  if(zipBusy||!files.length)return;
  zipBusy=true;setBusy(!!controller);const r=revision;try{const blob=await makeRenderZip(files.slice());if(r!==revision)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=slug(galleryProject)+'-renders.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){status.textContent='Could not create ZIP. Download images individually.';}finally{zipBusy=false;setBusy(!!controller);}
 };
 return {open};
}
