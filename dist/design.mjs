import * as M from './model.mjs';
import * as I from './interior.mjs';
import {materialCanvas} from './textures.mjs';
const COLORS=['#f5f2e9','#e9e6db','#ded6c7','#c7b7a3','#b5b4ae','#9da991','#658471','#829fb6','#49677c','#bf8e78','#9b6656','#434343'];
/** Contextual 3D inspector; each completed change is one undoable project mutation. */
export function createDesign({level,unit,mutate,viewer,toast}){
  const $=s=>document.querySelector(s),panel=$('#design-inspector'),props=$('#design-properties'),view=$('#view3d');
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let selection=null,picker=false,lastKey='';
  const section=(name,body)=>'<div class="property-section"><h3 class="section-title">'+name+'</h3>'+body+'</div>';
  const desc=t=>'<p class="property-description">'+esc(t)+'</p>';
  const field=(id,label,value,type='number')=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" '+(type==='number'?'step="any" inputmode="decimal"':'')+' value="'+esc(value)+'"></div>';
  const sel=(id,label,value,options)=>'<div class="field"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></div>';
  const btn=(id,label,cls='primary')=>'<button id="'+id+'" class="button full '+cls+'">'+label+'</button>';
  const dim=(id,label,v)=>field(id,label+' ('+M.unitName(unit())+')',M.inputValue(v,unit()));
  const get=id=>$('#'+id).value;
  const number=id=>{const s=get(id);if(!s.trim()||!Number.isFinite(Number(s)))throw Error('Enter valid numbers for all dimensions.');return Number(s);};
  const getDim=id=>M.fromDisplay(number(id),unit());
  const rooms=()=>I.detectRooms(level());
  const thumbCache=new Map();
  function thumbnail(material,color){const k=material+color;if(!thumbCache.has(k)){if(thumbCache.size>100)thumbCache.clear();thumbCache.set(k,materialCanvas({material,color}).toDataURL());}return thumbCache.get(k);}
  function materials(id,items,current,color){
    return '<div class="swatch-grid" role="group" aria-label="Material">'+items.map(([k,name,c])=>'<button type="button" class="material-swatch" data-material="'+k+'" data-target="'+id+'" aria-label="'+esc(name)+'" title="'+esc(name)+'" aria-pressed="'+(k===current)+'"><img alt="" src="'+thumbnail(k,c??color)+'"></button>').join('')+'</div>';
  }
  function colors(id,color){
    return '<div class="swatch-grid color-grid" role="group" aria-label="Color">'+COLORS.map(c=>'<button type="button" class="color-swatch" data-color="'+c+'" data-target="'+id+'" style="background:'+c+'" aria-label="Color '+c+'" title="'+c+'" aria-pressed="'+(c.toLowerCase()===color.toLowerCase())+'"></button>').join('')+'<label class="custom-swatch" title="Custom color" style="background:'+color+'"><input id="'+id+'" aria-label="Custom color" type="color" value="'+esc(color)+'"><span>+</span></label></div>';
  }
  function open(){panel.classList.add('open');view.classList.add('design-open');}
  function close(){selection=null;picker=false;lastKey='';panel.classList.remove('open');view.classList.remove('design-open');viewer()?.highlight(null);}
  function select(kind,id,side='left'){if(!id){close();return;}selection={kind,id,side};picker=false;open();render();}
  function pick(hit){if(!hit){close();return;}select(hit.kind,hit.id,hit.side);}
  function editElevation(id,sill,snap=0){
    const l=level(),next=M.openingElevation(l,id,sill,snap);if(!next){toast('Opening must fit within its wall.');return false;}
    const o=l.openings.find(o=>o.id===id);if(Math.abs(o.sill-next.sill)<.001)return false;
    return mutate(()=>Object.assign(o,next));
  }
  function elevationControls(o,w){
    return '<div class="elevation-controls">'+dim('opening-sill','Height above floor',o.sill)+'<input id="opening-slider" type="range" aria-label="Height above floor" min="0" max="'+Math.max(0,w.height-o.height)+'" step="1" value="'+o.sill+'"><div class="field-row">'+btn('lower-opening','↓ Lower','subtle')+btn('raise-opening','↑ Raise','subtle')+'</div></div>'+desc('Drag the selected opening vertically in 3D, set its exact height, or move it in 50 mm increments.');
  }
  function openingDimensions(o){
    return dim('opening-width','Width',o.width)+dim('opening-height','Height',o.height)+dim('opening-offset','Centre from wall start',o.offset)+(o.kind==='cutout'?sel('opening-shape','Shape',o.shape??'rectangle',[['rectangle','Rectangle'],['arch','Arch']])+btn('delete-cutout','Remove cutout','danger')+'<p class="design-notice">Design proposal only. Wall removal is not a structural safety assessment.</p>':'');
  }
  // Patch unchanged inspector structure in-place so editing a numeric field on blur does
  // not replace the next tapped control, lose scroll position, or interrupt a native picker.
  function sync(a,b){
    if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.replaceWith(b.cloneNode(true));return;}
    if(a.nodeType===3){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return;}
    if(a.nodeType!==1)return;
    for(const attr of [...a.attributes])if(!b.hasAttribute(attr.name))a.removeAttribute(attr.name);
    for(const attr of [...b.attributes])if(a.getAttribute(attr.name)!==attr.value)a.setAttribute(attr.name,attr.value);
    const ac=[...a.childNodes],bc=[...b.childNodes];
    for(let i=0;i<Math.max(ac.length,bc.length);i++){if(!ac[i])a.append(bc[i].cloneNode(true));else if(!bc[i])ac[i].remove();else sync(ac[i],bc[i]);}
    if(['INPUT','SELECT'].includes(a.tagName)&&a.value!==b.value)a.value=b.value;
  }
  function render(){
    const l=level(),rs=rooms(),w=selection?.kind==='wall'?l.walls.find(w=>w.id===selection.id):null,r=selection?.kind==='floor'?rs.find(r=>r.id===selection.id):null,c=selection?.kind==='column'?l.columns.find(c=>c.id===selection.id):null,o=['window','cutout','door'].includes(selection?.kind)?l.openings.find(o=>o.id===selection.id&&o.kind===selection.kind):null;
    if(selection&&!w&&!r&&!o&&!c){close();return;}
    let html='',title=picker?'Select an object':'Project properties';
    if(picker){
      const opts=[['','Choose object'],...rs.map(r=>['floor|'+r.id,r.name+' floor']),...l.walls.map((w,i)=>['wall|'+w.id,'Wall '+(i+1)]),...l.columns.map((c,i)=>['column|'+c.id,'Column '+(i+1)]),...l.openings.map((o,i)=>[o.kind+'|'+o.id,o.kind[0].toUpperCase()+o.kind.slice(1)+' '+(i+1)+' · '+M.formatDistance(o.width,unit())])];
      html=section('Objects',sel('object-choice','Choose a surface or opening','',opts));
    }else if(r){
      title=r.name+' floor';const f=I.floorFinish(l,r.id);
      html=section('Material',materials('floor-material',Object.entries(I.FLOOR_PRESETS).map(([k,v])=>[k,v.name,v.color]),f.material,f.color))+section('Color',colors('floor-color',f.color))+section('Pattern',dim('floor-scale','Pattern repeat',f.scale)+field('floor-rotation','Pattern angle (°)',f.rotation));
    }else if(w){
      title='Wall '+(l.walls.indexOf(w)+1);const f=I.wallFinish(w,selection.side);
      html=section('Wall color',colors('wall-color',f.color))+section('Finish',materials('wall-material',Object.entries(I.WALL_PRESETS),f.material,f.color)+sel('wall-side','Wall face',selection.side,[['left','Face A'],['right','Face B']])+(rs.length?sel('finish-room','Copy current finish to room','',[['','Choose a room'],...rs.map(r=>[r.id,r.name])]):''));
      const openings=l.openings.filter(o=>o.wallId===w.id);
      html+=section('Openings',btn('new-cutout','+ Add cutout','subtle')+openings.map((o,i)=>'<button class="button full subtle" data-opening="'+esc(o.id)+'">'+o.kind[0].toUpperCase()+o.kind.slice(1)+' '+(i+1)+' · '+M.formatDistance(o.width,unit())+'</button>').join(''));
    }else if(c){
      title='Column '+(l.columns.indexOf(c)+1);const f=I.columnFinish(c);
      html=section('Column color',colors('column-color',f.color))+section('Finish',materials('column-material',Object.entries(I.WALL_PRESETS),f.material,f.color))+section('Dimensions',dim('column-width','Width',c.width)+dim('column-depth','Depth',c.depth)+dim('column-height','Height',c.height));
    }else if(o){
      const host=l.walls.find(w=>w.id===o.wallId);
      title=o.kind==='cutout'?'Wall cutout':o.kind==='door'?'Door':'Window';
      html=(o.kind!=='door'?section('Elevation',elevationControls(o,host)):'')+section('Dimensions',openingDimensions(o));
    }
    $('#design-title').textContent=title;
    const k=picker?'picker':selection?.kind+'|'+selection?.id;
    if(k===lastKey){const temp=document.createElement('div');temp.innerHTML=html;const a=[...props.childNodes],b=[...temp.childNodes];for(let i=0;i<Math.max(a.length,b.length);i++){if(!a[i])props.append(b[i].cloneNode(true));else if(!b[i])a[i].remove();else sync(a[i],b[i]);}}
    else{props.innerHTML=html;props.parentElement.scrollTop=0;lastKey=k;}
    viewer()?.highlight(selection);
  }
  function finish(patch){
    const l=level(),id=selection.id,kind=selection.kind;
    if(kind==='floor'){const f={...I.floorFinish(l,id),...patch};if(!I.validFloorFinish(f))throw Error('Pattern repeat must be between 50 and 10,000 mm.');if(JSON.stringify(f)!==JSON.stringify(I.floorFinish(l,id)))mutate(()=>I.setFloorFinish(l,id,f));}
    else if(kind==='wall'){const w=l.walls.find(w=>w.id===id),f={...I.wallFinish(w,selection.side),...patch};if(JSON.stringify(f)!==JSON.stringify(I.wallFinish(w,selection.side)))mutate(()=>I.setWallFinish(w,selection.side,f));}
    else if(kind==='column'){const c=l.columns.find(c=>c.id===id),f={...I.columnFinish(c),...patch};if(JSON.stringify(f)!==JSON.stringify(I.columnFinish(c)))mutate(()=>I.setColumnFinish(c,f));}
  }
  function editOpening(patch){const l=level(),o=l.openings.find(o=>o.id===selection.id),next=M.resizedOpening(l,o.id,patch);if(!next)throw Error('Opening must fit within the wall without overlapping another opening.');if(Object.entries(patch).some(([k,v])=>o[k]!==v))mutate(()=>Object.assign(o,next));}
  props.addEventListener('change',e=>{
    const id=e.target.id;
    try{
      if(id==='object-choice'){const value=e.target.value,split=value.indexOf('|');if(split>=0)select(value.slice(0,split),value.slice(split+1));}
      else if(id==='wall-side'){selection.side=e.target.value;render();}
      else if(id==='finish-room'){const l=level(),r=rooms().find(r=>r.id===e.target.value),w=l.walls.find(w=>w.id===selection.id);if(r)mutate(()=>r.walls.forEach(({wallId,side})=>I.setWallFinish(l.walls.find(w=>w.id===wallId),side,I.wallFinish(w,selection.side))));}
      else if(id==='opening-slider')editElevation(selection.id,Number(e.target.value));
      else if(id==='opening-sill')editOpening({sill:getDim(id)});
      else if(['wall-color','floor-color','column-color'].includes(id))finish({color:e.target.value});
      else if(id==='floor-scale')finish({scale:getDim(id)});
      else if(id==='floor-rotation')finish({rotation:number(id)});
      else if(['opening-width','opening-height','opening-offset'].includes(id))editOpening({[id.split('-')[1]]:getDim(id)});
      else if(id==='opening-shape')editOpening({shape:e.target.value});
      else if(['column-width','column-depth','column-height'].includes(id)){const c=level().columns.find(c=>c.id===selection.id),key=id.split('-')[1],next=M.resizedColumn(c,{[key]:getDim(id)});if(!next)throw Error('Column dimensions must be positive.');if(next[key]!==c[key])mutate(()=>Object.assign(c,next));}
    }catch(error){toast(error.message);render();}
  });
  props.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input[type=number]')){e.preventDefault();e.target.blur();}});
  props.addEventListener('input',e=>{if(e.target.id==='opening-slider')$('#opening-sill').value=M.inputValue(Number(e.target.value),unit());});
  props.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;const id=b.id;
    try{
      const l=level(),w=l.walls.find(w=>w.id===selection?.id),o=l.openings.find(o=>o.id===selection?.id);
      if(b.dataset.material){const k=b.dataset.material;if(selection.kind==='floor'&&I.floorFinish(l,selection.id).material===k)return;finish(selection.kind==='floor'?{material:k,color:I.FLOOR_PRESETS[k].color,scale:I.FLOOR_PRESETS[k].scale}:{material:k});return;}
      if(b.dataset.color){finish({color:b.dataset.color});return;}
      if(b.dataset.opening){const op=l.openings.find(o=>o.id===b.dataset.opening);select(op.kind,op.id);return;}
      if(id==='new-cutout'){const next=M.defaultCutout(l,w);if(!next)throw Error('No free space for a cutout on this wall.');selection={kind:'cutout',id:next.id};mutate(()=>l.openings.push(next));return;}
      if(id==='lower-opening'||id==='raise-opening')editElevation(o.id,o.sill+(id==='raise-opening'?50:-50));
      if(id==='delete-cutout'){const deleted=o.id;close();mutate(()=>M.removeElement(l,deleted));}
    }catch(error){toast(error.message);render();}
  });
  $('#surface-picker').onclick=()=>{selection=null;picker=true;open();render();};
  $('#design-close').onclick=close;
  function showProperties(){selection=null;picker=false;open();render();}
  return {render,pick,close,editElevation,showProperties};
}
