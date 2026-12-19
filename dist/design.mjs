import * as M from './model.mjs';
import * as I from './interior.mjs';
/** UI adapter: all writes use the existing undoable project mutation callback. */
export function createDesign({level,unit,mutate,viewer,toast}){
  const $=s=>document.querySelector(s),panel=$('#design-inspector'),props=$('#design-properties');
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let mode='select',selection=null,cutoutId=null;
  const section=(name,body)=>'<div class="property-section"><h3 class="section-title">'+name+'</h3>'+body+'</div>';
  const desc=t=>'<p class="property-description">'+esc(t)+'</p>';
  const field=(id,label,value,type='number')=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" '+(type==='number'?'step="any" inputmode="decimal"':'')+' value="'+esc(value)+'"></div>';
  const sel=(id,label,value,options)=>'<div class="field"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></div>';
  const btn=(id,label,cls='primary')=>'<button id="'+id+'" class="button full '+cls+'">'+label+'</button>';
  const dim=(id,label,v)=>field(id,label+' ('+M.unitName(unit())+')',M.inputValue(v,unit()));
  const get=(id)=>$('#'+id).value;
  const number=id=>{const s=get(id);if(!s.trim()||!Number.isFinite(Number(s)))throw Error('Enter valid numbers for all dimensions.');return Number(s);};
  const getDim=id=>M.fromDisplay(number(id),unit());
  const wallOptions=l=>l.walls.map((w,i)=>[w.id,'Wall '+(i+1)+' · '+M.formatDistance(M.length(w),unit())]);
  const rooms=()=>I.detectRooms(level());
  function select(kind,id,side='left',open=true){selection=id?{kind,id,side}:null;cutoutId=null;viewer()?.highlight(selection);if(open)panel.classList.add('open');render();}
  function setMode(next){mode=next;cutoutId=null;
    document.querySelectorAll('[data-design]').forEach(b=>{b.classList.toggle('active',b.dataset.design===mode);b.setAttribute('aria-pressed',String(b.dataset.design===mode));});
    if(next==='camera'){selection=null;panel.classList.remove('open');viewer()?.highlight(null);}
    else if(next==='floor'){if(selection?.kind!=='floor')selection=null;panel.classList.add('open');}
    else if(next==='wall'||next==='cutout'){if(selection?.kind!=='wall')selection=null;panel.classList.add('open');}
    else panel.classList.remove('open');
    viewer()?.highlight(selection);render();
  }
  function pick(hit){if(mode==='camera')return;if(mode==='floor'&&hit.kind!=='floor')return;if(['wall','cutout'].includes(mode)&&hit.kind!=='wall')return;select(hit.kind,hit.id,hit.side);}
  function render(){
    const l=level(),rs=rooms(),w=selection?.kind==='wall'?l.walls.find(w=>w.id===selection.id):null,r=selection?.kind==='floor'?rs.find(r=>r.id===selection.id):null;
    if(selection&&!w&&!r){selection=null;cutoutId=null;viewer()?.highlight(null);}
    let html='',title='Interior properties';
    if(mode==='camera'){html=section('Camera',desc('Drag to orbit, pinch or scroll to zoom, two-finger drag or right mouse to pan.')); }
    else{
      if(!['wall','cutout'].includes(mode))html+=section('Floor selection',rs.length?sel('design-room','Room',r?.id??'', [['','Choose a room'],...rs.map(r=>[r.id,r.name+' · '+M.formatArea(r.area,unit())])]):desc('No enclosed rooms detected. Close the room boundary with walls in 2D.'));
      if(mode!=='floor')html+=section('Wall selection',l.walls.length?sel('design-wall','Wall',w?.id??'', [['','Choose a wall'],...wallOptions(l)]):desc('Add walls in the 2D editor first.'));
      if(r&&mode!=='wall'&&mode!=='cutout'){
        title=r.name+' floor';const f=I.floorFinish(l,r.id);
        html+=section('Floor material',sel('floor-material','Material',f.material,Object.entries(I.FLOOR_PRESETS).map(([k,v])=>[k,v.name]))+field('floor-color','Color',f.color,'color')+dim('floor-scale','Pattern repeat',f.scale)+field('floor-rotation','Pattern angle (°)',f.rotation)+btn('apply-floor','Apply floor material'));
      }
      if(w&&mode!=='floor'){
        title=mode==='cutout'?'Wall cutouts':'Wall finish & cutouts';
        if(mode!=='cutout'){const f=I.wallFinish(w,selection.side);
          html+=section('Wall surface',sel('wall-side','Face',selection.side,[['left','Face A · left of wall A → B'],['right','Face B · right of wall A → B']])+sel('wall-material','Finish',f.material,Object.entries(I.WALL_PRESETS))+field('wall-color','Color',f.color,'color')+btn('apply-wall','Apply wall finish')
          +(rs.length?sel('finish-room','Apply to room', '',[['','Choose a room'],...rs.map(r=>[r.id,r.name])])+btn('apply-room','Apply to all room wall faces','subtle'):''));
        }
        const cuts=l.openings.filter(o=>o.wallId===w.id&&o.kind==='cutout');
        let c=cuts.find(o=>o.id===cutoutId);if(!c)cutoutId=null;
        if(!c){const width=Math.min(1200,M.length(w)*.6),height=Math.min(1000,w.height*.45),sill=Math.min(900,w.height-height);c={offset:M.length(w)/2,width,height,sill,shape:'rectangle'};}
        html+=section('Wall cutouts',sel('cutout-choice','Opening',cutoutId??'', [['','New opening'],...cuts.map((o,i)=>[o.id,'Cutout '+(i+1)+' · '+M.formatDistance(o.width,unit())])])+sel('cutout-shape','Shape',c.shape??'rectangle',[['rectangle','Rectangle'],['arch','Arch']])+dim('cutout-offset','Centre from wall start',c.offset)+dim('cutout-width','Width',c.width)+dim('cutout-height','Height',c.height)+dim('cutout-sill','Height from floor',c.sill)+btn('apply-cutout',cutoutId?'Update cutout':'Add cutout')+(cutoutId?btn('delete-cutout','Remove cutout','danger'):'')+'<p class="design-notice">Design proposal only. Wall removal is not a structural safety assessment.</p>');
      }
      if(!w&&!r)html+=section('Select a surface',desc('Tap a floor or wall in the 3D view, or choose one above. Floor plan geometry stays editable in 2D.'));
    }
    $('#design-title').textContent=title;props.innerHTML=html;viewer()?.highlight(selection);
  }
  props.addEventListener('change',e=>{
    const id=e.target.id;
    if(id==='design-room')select('floor',e.target.value);
    else if(id==='design-wall')select('wall',e.target.value);
    else if(id==='wall-side'){selection.side=e.target.value;render();}
    else if(id==='cutout-choice'){cutoutId=e.target.value||null;render();}
    else if(id==='floor-material'){const p=I.FLOOR_PRESETS[e.target.value];$('#floor-color').value=p.color;$('#floor-scale').value=M.inputValue(p.scale,unit());}
  });
  props.addEventListener('click',e=>{
    const id=e.target.closest('button')?.id;if(!id)return;
    try{
      const l=level(),w=l.walls.find(w=>w.id===selection?.id);
      if(id==='apply-floor'){const f={material:get('floor-material'),color:get('floor-color'),scale:getDim('floor-scale'),rotation:number('floor-rotation')};mutate(()=>I.setFloorFinish(l,selection.id,f));}
      if(id==='apply-wall'||id==='apply-room'){const f={material:get('wall-material'),color:get('wall-color')};if(id==='apply-wall')mutate(()=>I.setWallFinish(w,selection.side,f));else{const r=rooms().find(r=>r.id===get('finish-room'));if(!r)throw Error('Choose a room first.');mutate(()=>r.walls.forEach(({wallId,side})=>I.setWallFinish(l.walls.find(w=>w.id===wallId),side,f)));}}
      if(id==='apply-cutout'){
        const o={id:cutoutId??M.uid(),kind:'cutout',wallId:w.id,shape:get('cutout-shape'),offset:getDim('cutout-offset'),width:getDim('cutout-width'),height:getDim('cutout-height'),sill:getDim('cutout-sill')};
        if(!M.validOpening(l,o))throw Error('Cutout must fit the wall, not overlap another opening, and an arch must be at least half its width in height.');
        cutoutId=o.id;mutate(()=>{l.openings=l.openings.filter(x=>x.id!==o.id);l.openings.push(o);});
      }
      if(id==='delete-cutout'){const selectedId=cutoutId;cutoutId=null;mutate(()=>M.removeElement(l,selectedId));}
    }catch(error){toast(error.message);}
  });
  document.querySelectorAll('[data-design]').forEach(b=>b.onclick=()=>setMode(b.dataset.design));
  $('#design-close').onclick=()=>panel.classList.remove('open');
  return {render,pick,close:()=>panel.classList.remove('open')};
}
