import {furnitureParts,ROLE_COLORS} from './furniture.mjs';

// The same product-specific parts feed both the editor and offline previews.
// Coordinates remain normalized inside the original millimetre envelope.
export function visualParts(product){
 const shape=product.shape,id=product.id;
 let p=furnitureParts(shape);
 const add=(x,y,z,w,h,d,role='body',type='box')=>p.push({x,y,z,w,h,d,role,type});
 const rounded=(x,y,z,w,h,d,role='body')=>add(x,y,z,w,h,d,role,['cushion','pillow','pillowAccent','linen','seat'].includes(role)?'softbox':'roundbox');
 const cyl=(x,y,z,w,h,d,role='body')=>add(x,y,z,w,h,d,role,'cylinder');
 if(shape==='bed'||shape==='bunk'){
  // Keep the full-depth frame/headboard. Layer a covered mattress, duvet,
  // turned-back edge, pillows and upholstered seams on top of it.
  p=p.filter(a=>a.role!=='accent'&&a.role!=='white');
  rounded(0,.419,.14,.95,.065,.70,'linen');
  rounded(0,.452,-.155,.94,.045,.095,'linenEdge');
  for(const x of (id==='bed-single'||id==='bunk-bed'?[0]:[-.235,.235])){
   const w=id==='bed-single'||id==='bunk-bed'?.75:.43;
   rounded(x,.459,-.31,w,.115,.245,'pillow');
   rounded(x,.505,-.31,w*.85,.025,.17,'pillow');
  }
  for(const x of [-.44,.44])rounded(x,.405,.16,.038,.045,.62,'linenEdge');
  rounded(0,.395,.45,.90,.09,.07,'linenEdge');
  // Folded throw, hem and fine tuft lines retain the canonical mattress footprint.
  rounded(0,.455,.34,.92,.035,.23,'linenEdge');
  for(const x of [-.40,-.20,0,.20,.40])rounded(x,.477,.34,.018,.012,.20,'linen');

  if(shape==='bunk'){
   rounded(0,.795,.12,.92,.07,.65,'linen');rounded(0,.835,-.29,.72,.10,.24,'pillow');
   for(const x of [-.47,.47])add(x,.91,0,.03,.065,.88,'body');
  }
 }else if(['sofa','armchair','sectional'].includes(shape)){
  p=[];const section=shape==='sectional',z=section?-.18:0,d=section?.64:1;
  const n=shape==='armchair'?1:id==='sofa-3'||id==='sofa-bed'?3:2;
  rounded(0,.215,z,.98,.30,d);
  for(let i=0;i<n;i++){
   const x=(i-(n-1)/2)*.79/n,w=.79/n-.012;
   rounded(x,.447,z+.06*d,w,.185,d*.72,'cushion');
   rounded(x,.733,z-.365*d,w,.53,d*.27,'cushion');
   add(x,.518,z+.403*d,w*.84,.012,.014,'seam');
   add(x,.936,z-.315*d,w*.82,.012,.014,'seam');
  }
  for(const x of [-.437,.437]){
   rounded(x,.511,z,.126,.42,d);
   rounded(x,.718,z,.13,.048,d*.94,'cushion');
   add(x,.689,z+.47*d,.09,.012,.016,'seam');
  }
  if(section){rounded(-.28,.235,.30,.43,.33,.40);rounded(-.28,.447,.30,.43,.185,.40,'cushion');add(-.28,.518,.49,.37,.012,.014,'seam');}
  for(const x of [-.38,.38])for(const k of [-.36,.36])add(x,.037,z+k*d,.07,.074,.07,'leg');
  if(shape!=='armchair'){
   rounded(-.30,.64,z-.17*d,.185,.21,.17,'pillowAccent');
   rounded(.30,.64,z-.17*d,.185,.21,.17,'pillow');
  }
 }else if(['wardrobe','cabinet','drawers','island','sink','fridge','vanity-double'].includes(shape)){
  // Move handles onto the actual visible panel rather than clipping them
  // into a flat face. Cabinet backs are unmodified for exact wall contact.
  p=p.filter(a=>!(a.role==='dark'&&a.z>.47));
  p=p.map(a=>a.role==='body'&&a.z>.40?{...a,z:a.z-.016}:a);
  const vertical=!['drawers','fridge'].includes(shape);
  if(id==='wardrobe-narrow'||id==='cabinet-wall-400'){p=p.filter(a=>!(a.role==='body'&&a.z>.40));add(0,.5,.445,.95,.90,.062,'body');}
  if(id==='wardrobe-wide'){
   p=p.filter(a=>!(a.role==='body'&&a.z>.40));
   for(const x of [-.33,0,.33])add(x,.50,.445,.32,.88,.062,'body');
  }
  if(shape==='fridge'){
   for(const y of [.27,.72])rounded(-.33,y,.489,.028,.28,.022,'metal');
   add(.23,.82,.496,.14,.075,.008,'screen');
   for(let i=0;i<5;i++)add(0,.025+i*.009,.475,.45,.004,.012,'dark');
  }else if(vertical){
   for(const x of (id==='wardrobe-wide'?[-.40,-.07,.26]:(id==='wardrobe-narrow'||id==='cabinet-wall-400')?[.36]:[-.16,.16]))rounded(x,.58,.491,.022,.13,.018,'metal');
  }else for(let i=0;i<4;i++)rounded(0,.145+i*.225,.491,.25,.026,.018,'metal');
  if(['cabinet','island','sink','vanity-double'].includes(shape)){
   add(0,.027,.455,.94,.054,.045,'dark');
   if(['cabinet-base','cabinet-base-400','cabinet-base-800'].includes(id)){
    // Cabinet width variants have proportionate drawer fronts and a recessed finger rail.
    p=p.filter(a=>!(a.role==='body'&&a.z>.40)&&!(a.role==='metal'&&a.z>.47));
    const n=id==='cabinet-base-400'?1:2;
    for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.96/n;rounded(x,.50,.455,.96/n-.012,.78,.062,'body');rounded(x,.875,.455,.96/n-.012,.11,.062,'body');add(x,.802,.488,.92/n,.016,.018,'dark');}
   }
   if(shape==='cabinet'&&id!=='tv-console'&&id!=='sideboard')add(0,.949,.496,.98,.014,.006,'stone');
   if(shape==='sink'){
    p=p.filter(a=>!(a.role==='stone'&&a.w>.95));
    for(const x of [-.42,.42])add(x,.92,0,.16,.06,1,'stone');
    add(0,.92,-.42,.68,.06,.16,'stone');add(0,.92,.455,.68,.06,.09,'stone');
    cyl(0,.935,.035,.075,.015,.085,'metal');
   }
  }
 }else if(['oven','range','washer','appliance'].includes(shape)){
  p=p.filter(a=>!(a.type==='disc'&&a.y>.78));
  p=p.map(a=>a.z>.44&&a.y>.76&&a.role!=='body'?{...a,z:a.z-.018}:a);
  add(.10,.885,.496,.22,.07,.008,'screen');
  for(const x of [-.33,-.20,.34])add(x,.88,.493,.065,.065,.014,'metal','disc');
  if(shape==='washer'){
   // Nested circular parts have spaced front faces rather than coincident
   // discs. Avoid z-fighting or moiré while orbiting.
   p=p.filter(a=>!(a.type==='disc'&&Math.abs(a.y-.44)<.001));
   add(0,.44,.455,.78,.62,.060,'metal','disc');
   add(0,.44,.479,.66,.51,.025,'dark','disc');
   add(0,.44,.491,.55,.42,.010,'screen','disc');
   add(0,.44,.497,.52,.39,.005,'glass','disc');rounded(-.40,.87,.488,.15,.035,.016,'dark');
  }else if(shape==='range'||shape==='oven'){
   p=p.map(a=>a.role==='dark'&&Math.abs(a.y-.41)<.001?{...a,z:.460,d:.06}:a);
   add(0,.41,.494,.76,.47,.008,'screen');add(0,.34,.498,.62,.012,.004,'metal');
  }else for(let i=0;i<5;i++)add(-.30+i*.15,.83,.496,.045,.01,.008,'screen');
 }else if(['table','roundtable','desk'].includes(shape)){
  if(shape!=='roundtable'){
   for(const x of [-.40,.40])add(x,.83,0,.045,.07,.77,'body');
   add(0,.84,-.39,.82,.07,.045,'body');add(0,.84,.39,.82,.07,.045,'body');
  }
  // Existing worktop remains the highest point.
 }else if(['chair','officechair','stool','bench'].includes(shape)){
  const y=shape==='stool'?.85:shape==='bench'?.88:.45;
  if(shape!=='bench')rounded(0,y+.045,0,.85,.075,.82,shape==='chair'?'seat':'cushion');
  if(shape==='officechair'){
   rounded(0,.764,-.382,.80,.42,.18,'cushion');rounded(0,.97,-.38,.63,.06,.18,'cushion');
   for(const [x,z] of [[-.43,0],[.43,0],[0,-.43],[0,.43]]){rounded(x,.05,z,.12,.10,.12,'dark');}
  }else if(shape==='chair')rounded(0,.765,-.36,.75,.30,.14,'seat');
 }else if(['toilet','toilet-wall','bidet','basin','sink-bowl','sink-double','bath','bath-oval','pedestal','utility-sink'].includes(shape)){
  if(['bath','bath-oval'].includes(shape))cyl(.22,.19,0,.04,.018,.062,'metal');
  if(shape==='toilet'||shape==='toilet-wall')rounded(0,shape==='toilet'?.675:.976,-.18,.34,.023,.12,'white');
  if(shape==='bidet')cyl(0,.555,.025,.10,.018,.09,'metal');
 }else if(shape==='shower-system'){
  for(let i=0;i<5;i++)for(let j=0;j<3;j++)cyl((i-2)*.12,.907,.26+(j-1)*.09,.035,.018,.035,'dark');
 }else if(['shower','shower-walkin'].includes(shape)){
  // Small hardware on the glass, a drain in the tray.
  cyl(.18,.043,.19,.085,.014,.085,'metal');
  for(const y of [.26,.78])add(-.474,y,.41,.028,.066,.085,'metal');
 }else if(shape==='lamp'||shape==='pendant'){
  cyl(0,shape==='lamp'?.635:.055,0,.46,.045,.46,'bulb');
 }else if(shape==='plant'){
  p=p.filter(a=>a.role!=='green');
  cyl(0,.35,0,.52,.025,.52,'soil');
  for(let i=0;i<9;i++){
   const a=i*2.4,x=Math.sin(a),z=Math.cos(a);
   cyl(x*.105,.49,z*.105,.027,.28,.027,'stem');
   add(x*.27,.61+(i%3)*.10,z*.27,.22,.30,.23,i%2?'leaf':'green','sphere');
  }
 }else if(shape==='tv'){
  add(0,.58,.134,.88,.68,.007,'display');add(.43,.198,.126,.018,.015,.005,'bulb');
 }else if(shape==='art'){
  p=p.filter(a=>a.role!=='accent');add(0,.5,.486,.88,.88,.022,'linen');add(-.17,.54,.499,.20,.40,.003,'pillowAccent');add(.14,.37,.499,.29,.26,.003,'accent');
 }else if(shape==='radiator'){
  p=[];for(let i=0;i<9;i++)rounded(-.442+i*.11,.52,0,.10,.86,1);
  add(0,.1,0,.94,.06,.73,'body');add(0,.95,0,.94,.04,.70,'body');
 }else if(shape==='towel-rack'){
  p=[];for(const x of [-.44,.44])add(x,.5,-.35,.055,1,.30,'metal');
  for(const y of [.19,.4,.61,.82])add(0,y,.10,.92,.055,.12,'metal');
  rounded(-.08,.44,.17,.55,.49,.18,'linen');rounded(-.08,.47,.28,.55,.28,.075,'linenEdge');
 }else if(shape==='laptop'){
  p=[];rounded(0,.045,.11,1,.09,.78,'body');add(0,.53,-.42,1,.94,.06,'dark');add(0,.54,-.38,.92,.83,.02,'display');add(0,.099,.10,.82,.025,.49,'dark');add(0,.11,.39,.30,.019,.19,'metal');
 }else if(shape==='ceiling-light'){
  p=[];cyl(0,.90,0,.65,.16,.65,'metal');cyl(0,.49,0,1,.80,1,'body');cyl(0,.075,0,.88,.15,.88,'bulb');
 }else if(shape==='shower-screen'){
  p=[];add(0,.50,0,.98,1,.14,'glass');for(const x of [-.49,.49])add(x,.5,0,.02,1,.40,'metal');add(0,.99,0,1,.02,.40,'metal');
 }
 return p.map(a=>{const x0=Math.max(-.5,a.x-a.w/2),x1=Math.min(.5,a.x+a.w/2),y0=Math.max(0,a.y-a.h/2),y1=Math.min(1,a.y+a.h/2),z0=Math.max(-.5,a.z-a.d/2),z1=Math.min(.5,a.z+a.d/2);return {...a,x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,w:x1-x0,h:y1-y0,d:z1-z0};}).filter(a=>a.w>.0001&&a.h>.0001&&a.d>.0001);
}
export const MATERIAL_PROFILES={
 wood:{texture:'woodgrain',roughness:.60,metalness:0},fabric:{texture:'weave',roughness:.96,metalness:0},
 leather:{texture:'leather',roughness:.55,metalness:0},metal:{texture:'brushed',roughness:.32,metalness:.40},
 glass:{roughness:.16,metalness:0},stone:{texture:'marble',roughness:.46,metalness:0},
 ceramic:{roughness:.30,metalness:0},plastic:{roughness:.55,metalness:0},paint:{roughness:.82,metalness:0}
};
const tint=(hex,factor)=>'#'+hex.slice(1).match(/../g).map(v=>Math.max(0,Math.min(255,Math.round(parseInt(v,16)*factor))).toString(16).padStart(2,'0')).join('');
export function furnitureFinish(o,role){
 const color=o.color;
 const special={
  cushion:[tint(color,1.04),o.material],seam:[tint(color,.73),o.material],leg:['#504038','wood'],
  linen:['#e4ded2','fabric'],linenEdge:['#c4b8a5','fabric'],pillow:['#f4eee5','fabric'],pillowAccent:['#9ca99b','fabric'],
  seat:[o.material==='wood'?'#d1c1ab':color,'fabric'],bulb:['#fff0cf','ceramic'],soil:['#57493b','paint'],
  leaf:['#6d8956','paint'],stem:['#607d50','paint'],display:['#30414a','plastic'],stone:[ROLE_COLORS.stone,'stone'],
  metal:[ROLE_COLORS.metal,'metal'],glass:[ROLE_COLORS.glass,'glass'],white:[ROLE_COLORS.white,'ceramic']
 };
 const [base,finish]=role==='body'?[color,o.material]:special[role]||[ROLE_COLORS[role]||color,'paint'];
 return {color:base,finish,...(MATERIAL_PROFILES[finish]||MATERIAL_PROFILES.paint),transparent:finish==='glass'};
}
