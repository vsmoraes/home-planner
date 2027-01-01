import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as M from '../src/domain/model.mjs';
import {dimensionRange,normalizeSlider,sliderMarkup,dimensionFieldMarkup,bindSliders,rangeAtPointer} from '../src/ui/dimensions.mjs';
test('opening sliders stay within wall and neighbouring openings; arches retain geometry',()=>{
 const l=M.blank().levels[0],w=M.wall({x:0,y:0},{x:6000,y:0},150,2700);l.walls.push(w);
 const o={...M.createOpening(w,'cutout',2500,1000),height:1000,sill:600,shape:'arch'};
 const a=M.createOpening(w,'window',1000,1000),b=M.createOpening(w,'window',4500,1000);l.openings.push(a,o,b);
 const range=k=>dimensionRange('opening-'+k,o[k],l,o,{grid:250,snap:true});
 assert.equal(range('width').max,2000);assert.equal(range('height').min,500);
 assert.equal(range('height').max,2100);assert.equal(range('sill').max,1700);
 assert.equal(range('offset').min,2000);assert.equal(range('offset').max,3500);
 for(const k of ['width','height','sill','offset'])for(const n of [range(k).min,range(k).max,normalizeSlider(o[k]+83,range(k))])assert.ok(M.resizedOpening(l,o.id,{[k]:n}),k+' '+n);
});
test('wall sliders respect thickness, opening head height and attached opening positions',()=>{
 const l=M.blank().levels[0],w=M.wall({x:0,y:0},{x:4000,y:0},200,2700);l.walls.push(w);
 l.openings.push(M.createOpening(w,'window',3000,1200));
 assert.equal(dimensionRange('length',4000,l,w).min,3600);
 assert.equal(dimensionRange('height',2700,l,w).min,2100);
 assert.equal(dimensionRange('thickness',200,l,w).max,500);
});
test('slider snapping preserves exact boundaries and supports disabled snapping',()=>{
 const l=M.blank().levels[0];
 const r=dimensionRange('x',100,l,null,{grid:250,snap:true});
 assert.equal(normalizeSlider(386,r),390);
 const fine=dimensionRange('width',333,l,null,{snap:false});assert.equal(normalizeSlider(383.4,fine),380);
 assert.equal(normalizeSlider(523,{min:13,max:523,step:50}),523);
 assert.equal(normalizeSlider(13,{min:13,max:523,step:50}),13);
});
test('sliders keep canonical geometry in both unit systems and expose correct accessible value',()=>{
 const l=M.blank().levels[0],config={id:'f-width',label:'Width',key:'width',value:914.4,level:l,obj:null,grid:250,snap:true};
 const metric=sliderMarkup({...config,unit:'metric'}),imperial=sliderMarkup({...config,unit:'imperial'});
 assert.match(metric,/aria-valuetext="0.914 m"/);assert.match(imperial,/aria-valuetext="3.00 ft"/);
 for(const markup of [metric,imperial]){assert.match(markup,/id="f-width-slider"/);assert.match(markup,/data-range-for="f-width"/);assert.match(markup,/value="914.4"/);}
 assert.ok(Math.abs(M.fromDisplay(M.toDisplay(914.4,'imperial'),'imperial')-914.4)<1e-9);
});
test('coordinate, angular and texture pattern ranges accommodate imported values',()=>{
 const l=M.blank().levels[0];
 let r=dimensionRange('ax',70000,l,null);assert.ok(r.max>=70000);
 r=dimensionRange('rotation',-400,l,null,{angle:true});assert.equal(r.min,-400);
 r=dimensionRange('floor-scale',1000,l,null);assert.deepEqual([r.min,r.max],[50,10000]);
});

test('pointer input updates once per frame and one history boundary per gesture',()=>{
 const old={Element:globalThis.Element,HTMLInputElement:globalThis.HTMLInputElement,document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const listeners=new Map(),docListeners=new Map(),frames=new Map();let seq=0,starts=0,ends=0,committed=[],renders=0;
 const root={contains:()=>true,addEventListener:(name,fn)=>listeners.set(name,fn)};
 class FakeElement {}
 class FakeInput extends FakeElement {hasAttribute(){return false;}}
 globalThis.Element=FakeElement;globalThis.HTMLInputElement=FakeInput;
 const field=Object.assign(new FakeInput(),{value:'',dataset:{canonical:'200'},dispatchEvent(){committed.push({value:this.value,canonical:Number(this.dataset.sliderCanonical)});}});
 const el=Object.assign(new FakeInput(),{value:'200',min:'0',max:'1000',dataset:{rangeFor:'width',quantum:'50',angle:'false'},closest(){return this;}});
 globalThis.document={getElementById:()=>field,addEventListener:(name,fn)=>docListeners.set(name,fn)};
 globalThis.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 try{
  const binding=bindSliders(root,{begin:()=>starts++,end:()=>ends++,unit:()=>'imperial',render:()=>renders++,commit:(_field,value,canonical)=>{committed.push({value,canonical});field.dataset.canonical=String(canonical);el.value=String(canonical);return true;}});
  binding.start(el,1);
  binding.update(el,382);binding.update(el,418);
  assert.equal(starts,1);assert.equal(committed.length,0);assert.equal(frames.size,1);
  const fn=[...frames.values()][0];frames.clear();fn();
  assert.equal(committed[0].canonical,400);assert.equal(Number(committed[0].value),M.toDisplay(400,'imperial'));
  assert.equal(ends,0);binding.update(el,491);
  docListeners.get('pointerup')({pointerId:1});listeners.get('change')({target:el});
  assert.deepEqual(committed.map(x=>x.canonical),[400,500]);assert.equal(starts,1);assert.equal(ends,1);assert.equal(renders,1);assert.equal(frames.size,0);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});


test('shared field shows one exact number, unit and optional scrubber',()=>{
 const l=M.blank().levels[0], options={id:'f-width',label:'Width',key:'width',value:1000,display:'1',level:l,obj:null,unit:'metric',suffix:'m'};
 const markup=dimensionFieldMarkup(options);
 assert.match(markup,/data-dimension data-canonical="1000"/);
 assert.match(markup,/aria-label="Width \(m\)"/);
 assert.equal([...markup.matchAll(/type="range"/g)].length,1);
 assert.equal([...markup.matchAll(/data-dimension-step=/g)].length,2);
 // Positions can be scrubbed like every other number.
 assert.match(dimensionFieldMarkup({...options,key:'x'}),/type="range"[^]*data-dimension-step=|data-dimension-step=[^]*type="range"/);
 const between=value=>dimensionFieldMarkup({...options,key:'x',value,extent:{min:500,max:4000},notes:['Against left wall','Against right wall']});
 assert.match(between(500),/Against left wall/);assert.match(between(4000),/Against right wall/);assert.doesNotMatch(between(1000),/Against/);
 assert.match(between(1000),/min="500" max="4000"/);assert.match(between(1000),/<span>0\.50?<\/span>/);
 const held=dimensionFieldMarkup({...options,lockedReason:'Locked in place. Unlock it to change it.'});
 assert.doesNotMatch(held,/type="range"|data-dimension-step=/);assert.match(held,/ disabled /);assert.match(held,/Locked in place/);
});

test('pointer track and exact editing use canonical values without display drift',()=>{
 const range={min:0,max:1000,step:10};
 assert.equal(rangeAtPointer(8,0,216,range),0);
 assert.equal(rangeAtPointer(108,0,216,range),500);
 assert.equal(rangeAtPointer(208,0,216,range),1000);
 assert.equal(M.editableDistance(1234,'metric'),'1.234');
 assert.equal(M.parseEditableDistance(1.234,'metric'),1234);
 assert.equal(M.editableDistance(914.4,'imperial'),'3.00');
});
