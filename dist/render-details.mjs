/** Original export-only furniture refinements. Normalized to the precise
 * catalog envelope so dimensions and placement do not change. */
export function detailParts(shape){
 const p=[],part=(x,y,z,w,h,d,role='body',type='box')=>p.push({x,y,z,w,h,d,role,type});
 if(['sofa','armchair','sectional'].includes(shape)){
  const section=shape==='sectional',z=section?-.18:0,d=section?.64:1;
  for(const x of (shape==='armchair'?[0]:[-.20,.20])){
   const w=shape==='armchair'?.72:.37;
   for(const a of [-1,1])part(x+a*w*.47,.49,z+.24*d,.012,.018,.50*d,'seam','roundbox');
   part(x,.505,z+.37*d,w*.94,.012,.014,'seam','roundbox');
   part(x,.71,z-d*.265,w*.94,.015,.012,'seam','roundbox');
  }
  for(const x of [-.43,.43])part(x,.726,z,.11,.015,d*.90,'seam','roundbox');
 }else if(['bed','bunk'].includes(shape)){
  part(0,.451,.19,.92,.012,.045,'linen','roundbox');part(0,.452,.43,.90,.009,.012,'linen');
  for(const x of [-.45,.45])part(x,.415,.13,.012,.06,.64,'linen','roundbox');
  for(const x of [-.24,.24])part(x,.497,-.27,.39,.010,.018,'linen','roundbox');
 }else if(['cabinet','island','sink','wardrobe','drawers','fridge','vanity-double'].includes(shape)){
  part(0,.035,.43,.92,.055,.055,'dark'); // recessed kick plate
  if(['cabinet','island','vanity-double'].includes(shape))for(const x of [-.45,.45])part(x,.937,.43,.028,.012,.11,'stone');
  if(shape==='fridge')for(let i=0;i<5;i++)part(0,.035+i*.013,.49,.50,.006,.008,'dark');
 }else if(['range','oven','washer','appliance'].includes(shape)){
  for(let i=0;i<5;i++)part(-.23+i*.11,.91,.497,.045,.009,.006,'screen');
  if(shape==='washer')part(0,.83,.495,.20,.055,.008,'screen');
  else for(let i=0;i<5;i++)part(-.26+i*.13,.09,.496,.08,.008,.007,'dark');
 }else if(['table','roundtable','desk'].includes(shape)){
  if(shape!=='roundtable')for(const x of [-.40,.40])part(x,.83,0,.045,.06,.78,'body');
  part(0,.86,0,.72,.035,.72,'body',shape==='roundtable'?'cylinder':'box');
 }else if(['chair','officechair','stool'].includes(shape)){
  const h=shape==='stool'?.85:.45;part(0,h+.062,0,.80,.018,.78,'seam','roundbox');
 }else if(['lamp','pendant'].includes(shape)){
  const top=shape==='lamp'?.64:.02;part(0,top,0,.42,.025,.42,'bulb','sphere');
 }else if(shape==='plant'){
  part(0,.355,0,.48,.012,.48,'soil','cylinder');
  for(let i=0;i<8;i++){const a=i*2.4;part(Math.sin(a)*.11,.40,Math.cos(a)*.11,.018,.36,.018,'green','cylinder');part(Math.sin(a)*.27,.65+(i%3)*.10,Math.cos(a)*.27,.19,.21,.23,'leaf','sphere');}
 }else if(['toilet','toilet-wall','bidet','basin','sink-bowl','sink-double','bath','bath-oval'].includes(shape)){
  if(['bath','bath-oval'].includes(shape))part(0,.145,0,.035,.015,.035,'metal','cylinder');
 }
 return p.map(o=>({...o,x:Math.max(-.5+o.w/2,Math.min(.5-o.w/2,o.x)),y:Math.max(o.h/2,Math.min(1-o.h/2,o.y)),z:Math.max(-.5+o.d/2,Math.min(.5-o.d/2,o.z))}));
}
export const PBR_FINISHES={
 wood:{roughness:.48,metalness:0,bump:.0014},fabric:{roughness:.93,metalness:0,bump:.002},leather:{roughness:.5,metalness:0,bump:.0008},
 metal:{roughness:.23,metalness:.86,bump:.00015},glass:{roughness:.09,metalness:0,bump:0},stone:{roughness:.38,metalness:0,bump:.0007},ceramic:{roughness:.22,metalness:0,bump:0},plastic:{roughness:.38,metalness:0,bump:0},paint:{roughness:.72,metalness:0,bump:0},
 oak:{roughness:.48,metalness:0,bump:.001},laminate:{roughness:.45,metalness:0,bump:.0004},tile:{roughness:.38,metalness:0,bump:.001},brick:{roughness:.84,metalness:0,bump:.003},marble:{roughness:.32,metalness:0,bump:.0005},concrete:{roughness:.83,metalness:0,bump:.002},plaster:{roughness:.86,metalness:0,bump:.0012},carpet:{roughness:.96,metalness:0,bump:.002},satin:{roughness:.34,metalness:0,bump:0}
};
export function pbrFinish(name){return PBR_FINISHES[name]||PBR_FINISHES.paint;}
