import {detectRooms} from './interior.mjs';
import {renderViews,imageName,slug,RENDER_QUALITIES} from './render-plan.mjs';
import {makeRenderZip} from './render-zip.mjs';
const delay=()=>new Promise(r=>setTimeout(r,25));
export function createRenderStudio({getProject,getViewer}){
 const el=id=>document.getElementById('render-'+id),dialog=el('dialog'),scope=el('scope'),room=el('room'),quality=el('quality'),lighting=el('light'),generate=el('generate'),cancel=el('cancel'),status=el('status'),progress=el('progress'),gallery=el('gallery'),zip=el('zip');
 let project,level,current,rooms=[],views=[],cache=new Map(),controller=null,files=[],galleryProject='',zipBusy=false,revision=0;
 function setBusy(b){for(const x of [scope,room,quality,lighting])x.disabled=b;generate.disabled=b||!getViewer()||!views.length;cancel.hidden=!b;zip.disabled=b||zipBusy||!files.length;}
 function refresh(){
  el('room-field').hidden=scope.value!=='room';
  const key=scope.value+'|'+room.value;
  if(!cache.has(key))cache.set(key,renderViews(level,{scope:scope.value,roomId:room.value,current}));
  views=cache.get(key);const q=RENDER_QUALITIES[quality.value];
  el('count').textContent=views.length?views.length+' image'+(views.length===1?'':'s')+' · '+q.width+' × '+q.height+' px each'+(scope.value==='all'&&views.length<1+rooms.length*2?' · some small or obstructed rooms have fewer safe views':''):'No suitable camera views. Choose another room or the entire home.';
  generate.textContent=views.length===1?'Generate image':'Generate '+views.length+' images';
  setBusy(!!controller);
 }
 function open(){
  if(dialog.open)return;
  if(!controller){
   project=structuredClone(getProject());level=project.levels[project.activeLevel];current=getViewer()?.getRenderContext();rooms=detectRooms(level).sort((a,b)=>a.name.localeCompare(b.name));cache=new Map();
   const selected=current?.roomId||room.value;
   room.replaceChildren(...rooms.map(r=>new Option(r.name,r.id)));if(rooms.some(r=>r.id===selected))room.value=selected;
   scope.querySelector('[value=room]').disabled=!rooms.length;scope.querySelector('[value=all]').disabled=!rooms.length;
   if(!rooms.length&&['room','all'].includes(scope.value))scope.value='overview';
   if(!getViewer())status.textContent='3D rendering is unavailable on this device. You can still edit and export your 2D plan.';
   else if(!files.length)status.textContent='';
   refresh();
  }
  dialog.showModal();
 }
 function removeImages(){revision++;for(const f of files)URL.revokeObjectURL(f.url);files=[];gallery.replaceChildren();el('results').hidden=true;}
 function addImage(blob,view,index){
  const name=imageName(project.name,view,index,lighting.value),url=URL.createObjectURL(blob),entry={name,blob,url};files.push(entry);
  const card=document.createElement('article'),img=document.createElement('img'),label=document.createElement('span'),a=document.createElement('a');
  img.src=url;img.alt=view.name;img.loading='lazy';label.textContent=view.name;a.href=url;a.download=name;a.className='button subtle';a.textContent='PNG ↓';a.setAttribute('aria-label','Download '+view.name+' PNG');card.append(img,label,a);gallery.append(card);
  el('gallery-title').textContent=galleryProject+' · '+files.length+' image'+(files.length===1?'':'s');el('results').hidden=false;
 }
 async function run(){
  if(controller||!views.length||!getViewer())return;
  const job=controller=new AbortController(),batch=views.slice(),q=quality.value,l=lighting.value;let session;
  removeImages();galleryProject=project.name;setBusy(true);progress.hidden=false;progress.max=batch.length;progress.value=0;
  try{
   status.textContent='Preparing render…';await delay();if(job.signal.aborted)return;
   session=await getViewer().createRenderSession({level,quality:q,lighting:l});
   for(let i=0;i<batch.length&&!job.signal.aborted;i++){
    status.textContent='Rendering '+(i+1)+' of '+batch.length+' · '+batch[i].name;await delay();if(job.signal.aborted)break;
    const blob=await session.render(batch[i]);if(job.signal.aborted)break;addImage(blob,batch[i],i);progress.value=i+1;
   }
   status.textContent=job.signal.aborted?'Rendering cancelled. Completed images are available below.':'Finished · '+files.length+' image'+(files.length===1?'':'s')+' ready to download.';
  }catch(e){status.textContent='Could not finish rendering. '+(e.message||'Try Draft quality.');}
  finally{session?.dispose();controller=null;progress.hidden=true;setBusy(false);}
 }
 generate.onclick=run;
 cancel.onclick=()=>{controller?.abort();status.textContent='Stopping after the current image…';};
 el('close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>controller?.abort());dialog.addEventListener('cancel',()=>controller?.abort());
 for(const e of [scope,room,quality,lighting])e.addEventListener('change',refresh);
 zip.onclick=async()=>{
  if(zipBusy||!files.length)return;
  zipBusy=true;setBusy(!!controller);const r=revision;try{const blob=await makeRenderZip(files.slice());if(r!==revision)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=slug(galleryProject)+'-renders.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){status.textContent='Could not create ZIP. Download images individually.';}finally{zipBusy=false;setBusy(!!controller);}
 };
 return {open};
}
