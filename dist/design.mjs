import * as M from './model.mjs';
import * as I from './interior.mjs';
import {materialCanvas} from './textures.mjs';
const COLORS=['#f5f2e9','#e9e6db','#ded6c7','#c7b7a3','#b5b4ae','#9da991','#658471','#829fb6','#49677c','#bf8e78','#9b6656','#434343'];
/** Contextual 3D inspector; project writes are atomic through the shared undo/redo callback. */
export function createDesign({level,unit,mutate,viewer,toast}){
  const $=s=>document.querySelector(s),panel=$('#design-inspector'),props=$('#design-properties'),view=$('#view3d');
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let selection=null,adding=false,picker=false;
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
  function thumbnail(material,color){const k=material+color;if(!thumbCache.has(k))thumbCache.set(k,materialCanvas({material,color}).toDataURL());return thumbCache.get(k);}
  function materials(id,items,current,color){
    return '<div class="swatch-grid" role="group" aria-label="Material">'+items.map(([k,name,c])=>'<button type="button" class="material-swatch" data-material="'+k+'" data-target="'+id+'" aria-label="'+esc(name)+'" title="'+esc(name)+'" aria-pressed="'+(k===current)+'"><img alt="" src="'+thumbnail(k,c??color)+'"></button>').join('')+'</div><input type="hidden" id="'+id+'" value="'+esc(current)+'">';
  }
  function colors(id,color){
    return '<div class="swatch-grid color-grid" role="group" aria-label="Color">'+COLORS.map(c=>'<button type="button" class="color-swatch" data-color="'+c+'" data-target="'+id+'" style="background:'+c+'" aria-label="Color '+c+'" title="'+c+'" aria-pressed="'+(c.toLowerCase()===color.toLowerCase())+'"></button>').join('')+'<label class="custom-swatch" title="Custom color"><input id="'+id+'" aria-label="Custom color" type="color" value="'+esc(color)+'"><span>+</span></label></div>';
  }
  function open(){panel.classList.add('open');view.classList.add('design-open');}
  function close(){selection=null;adding=false;picker=false;panel.classList.remove('open');view.classList.remove('design-open');viewer()?.highlight(null);}
  function select(kind,id,side='left'){if(!id){close();return;}selection={kind,id,side};adding=false;picker=false;open();render();}
  function pick(hit){if(!hit){close();return;}select(hit.kind,hit.id,hit.side);}
  function editElevation(id,sill,snap=0){
    const l=level(),next=M.openingElevation(l,id,sill,snap);if(!next){toast('Opening must fit within its wall.');return false;}
    const o=l.openings.find(o=>o.id===id);if(Math.abs(o.sill-next.sill)<.001)return false;
    return mutate(()=>Object.assign(o,next));
  }
  function elevationControls(o,w){
    return '<div class="elevation-controls">'+dim('opening-sill','Height above floor',o.sill)+'<input id="opening-slider" type="range" aria-label="Height above floor" min="0" max="'+Math.max(0,w.height-o.height)+'" step="1" value="'+o.sill+'"><div class="field-row">'+btn('lower-opening','↓ Lower','subtle')+btn('raise-opening','↑ Raise','subtle')+'</div></div>'+desc('Drag the selected opening vertically in 3D, or set its exact height here. Use the buttons to move it in 50 mm increments.')+btn('apply-elevation','Apply elevation');
  }
  function cutoutForm(o,w){
    const width=Math.min(1200,M.length(w)*.6),height=Math.min(1000,w.height*.45),c=o??{offset:M.length(w)/2,width,height,sill:Math.min(900,w.height-height),shape:'rectangle'};
    return sel('cutout-shape','Shape',c.shape??'rectangle',[['rectangle','Rectangle'],['arch','Arch']])+dim('cutout-offset','Centre from wall start',c.offset)+dim('cutout-width','Width',c.width)+dim('cutout-height','Height',c.height)+dim('cutout-sill','Height from floor',c.sill)+btn('apply-cutout',o?'Update cutout':'Add cutout')+(o?btn('delete-cutout','Remove cutout','danger'):'')+'<p class="design-notice">Design proposal only. Wall removal is not a structural safety assessment.</p>';
  }
  function render(){
    const l=level(),rs=rooms(),w=selection?.kind==='wall'?l.walls.find(w=>w.id===selection.id):null,r=selection?.kind==='floor'?rs.find(r=>r.id===selection.id):null,o=['window','cutout'].includes(selection?.kind)?l.openings.find(o=>o.id===selection.id&&o.kind===selection.kind):null;
    if(selection&&!w&&!r&&!o){close();return;}
    let html='',title='Select an object';
    if(picker){
      const opts=[['','Choose object'],...rs.map(r=>['floor|'+r.id,r.name+' floor']),...l.walls.map((w,i)=>['wall|'+w.id,'Wall '+(i+1)]),...l.openings.filter(o=>['window','cutout'].includes(o.kind)).map((o,i)=>[o.kind+'|'+o.id,(o.kind==='window'?'Window ':'Cutout ')+(i+1)+' · '+M.formatDistance(o.width,unit())])];
      html=section('Objects',sel('object-choice','Choose a surface or opening','',opts));
    }else if(r){
      title=r.name+' floor';const f=I.floorFinish(l,r.id);
      html=section('Material',materials('floor-material',Object.entries(I.FLOOR_PRESETS).map(([k,v])=>[k,v.name,v.color]),f.material,f.color))+section('Color',colors('floor-color',f.color))+section('Pattern',dim('floor-scale','Pattern repeat',f.scale)+field('floor-rotation','Pattern angle (°)',f.rotation)+btn('apply-floor','Apply floor material'));
    }else if(w){
      title='Wall '+(l.walls.indexOf(w)+1);const f=I.wallFinish(w,selection.side);
      html=section('Wall color',colors('wall-color',f.color))+section('Finish',materials('wall-material',Object.entries(I.WALL_PRESETS),f.material,f.color)+sel('wall-side','Wall face',selection.side,[['left','Face A'],['right','Face B']])+btn('apply-wall','Apply wall finish')
      +(rs.length?sel('finish-room','Apply to room','',[['','Choose a room'],...rs.map(r=>[r.id,r.name])])+btn('apply-room','Apply to all room wall faces','subtle'):''));
      const openings=l.openings.filter(o=>o.wallId===w.id&&['cutout','window'].includes(o.kind));
      html+=section('Openings',btn('new-cutout','+ Add cutout','subtle')+openings.map((o,i)=>'<button class="button full subtle" data-opening="'+esc(o.id)+'">'+(o.kind==='window'?'Window ':'Cutout ')+(i+1)+' · '+M.formatDistance(o.width,unit())+'</button>').join('')+(adding?cutoutForm(null,w):''));
    }else if(o){
      const host=l.walls.find(w=>w.id===o.wallId);
      title=o.kind==='window'?'Window':'Wall cutout';
      html=section('Elevation',elevationControls(o,host))+(o.kind==='cutout'?section('Cutout dimensions',cutoutForm(o,host)):section('Window geometry',desc('Width '+M.formatDistance(o.width,unit())+' · Height '+M.formatDistance(o.height,unit())+' · Centre '+M.formatDistance(o.offset,unit())+' from wall start. Edit width, height and horizontal position in 2D.')));
    }
    $('#design-title').textContent=title;props.innerHTML=html;viewer()?.highlight(selection);
  }
  props.addEventListener('change',e=>{
    const id=e.target.id;
    if(id==='object-choice'){const value=e.target.value,split=value.indexOf('|');if(split>=0)select(value.slice(0,split),value.slice(split+1));}
    else if(id==='wall-side'){selection.side=e.target.value;render();}
    else if(id==='opening-slider'){$('#opening-sill').value=M.inputValue(Number(e.target.value),unit());}
    else if(id==='wall-color'||id==='floor-color')props.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===e.target.value)));
  });
  props.addEventListener('input',e=>{if(e.target.id==='opening-slider')$('#opening-sill').value=M.inputValue(Number(e.target.value),unit());});
  props.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;const id=b.id;
    try{
      const l=level(),w=l.walls.find(w=>w.id===selection?.id),o=l.openings.find(o=>o.id===selection?.id);
      if(b.dataset.material){const k=b.dataset.material,target=b.dataset.target;$('#'+target).value=k;props.querySelectorAll('[data-material]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.material===k)));if(target==='floor-material'){const p=I.FLOOR_PRESETS[k];$('#floor-color').value=p.color;$('#floor-scale').value=M.inputValue(p.scale,unit());props.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===p.color)));}return;}
      if(b.dataset.color){$('#'+b.dataset.target).value=b.dataset.color;props.querySelectorAll('[data-color]').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));return;}
      if(b.dataset.opening){const op=l.openings.find(o=>o.id===b.dataset.opening);select(op.kind,op.id);return;}
      if(id==='new-cutout'){adding=!adding;render();return;}
      if(id==='apply-floor'){const f={material:get('floor-material'),color:get('floor-color'),scale:getDim('floor-scale'),rotation:number('floor-rotation')};mutate(()=>I.setFloorFinish(l,selection.id,f));}
      if(id==='apply-wall'||id==='apply-room'){const f={material:get('wall-material'),color:get('wall-color')};if(id==='apply-wall')mutate(()=>I.setWallFinish(w,selection.side,f));else{const r=rooms().find(r=>r.id===get('finish-room'));if(!r)throw Error('Choose a room first.');mutate(()=>r.walls.forEach(({wallId,side})=>I.setWallFinish(l.walls.find(w=>w.id===wallId),side,f)));}}
      if(id==='apply-elevation'){const sill=getDim('opening-sill'),host=l.walls.find(w=>w.id===o.wallId);if(sill<0||sill+o.height>host.height+.001)throw Error('Elevation is outside the wall.');editElevation(o.id,sill);}
      if(id==='lower-opening'||id==='raise-opening')editElevation(o.id,o.sill+(id==='raise-opening'?50:-50));
      if(id==='apply-cutout'){
        const next={id:o?.id??M.uid(),kind:'cutout',wallId:o?.wallId??w.id,shape:get('cutout-shape'),offset:getDim('cutout-offset'),width:getDim('cutout-width'),height:getDim('cutout-height'),sill:getDim('cutout-sill')};
        if(!M.validOpening(l,next))throw Error('Cutout must fit the wall, not overlap another opening, and an arch must be at least half its width in height.');
        selection={kind:'cutout',id:next.id};adding=false;mutate(()=>{l.openings=l.openings.filter(x=>x.id!==next.id);l.openings.push(next);});
      }
      if(id==='delete-cutout'){const deleted=o.id;close();mutate(()=>M.removeElement(l,deleted));}
    }catch(error){toast(error.message);}
  });
  $('#surface-picker').onclick=()=>{selection=null;adding=false;picker=true;open();render();};
  $('#design-close').onclick=close;
  return {render,pick,close,editElevation};
}
