/** Shared gesture rules. Selection is a precondition, not a side effect of movement. */
export function canDragSelection(selection,hit){
 return !!selection&&!!hit&&selection.id===hit.id&&(!selection.kind||!hit.kind||selection.kind===hit.kind);
}
export function planGesture({tool,selected,hit,pan=false,shift=false}){
 if(pan||tool==='pan')return 'pan';
 if(tool==='select'&&canDragSelection(selected?{id:selected}:null,hit)&&hit.kind!=='furniture')return 'element';
 if(shift&&tool==='select')return 'pan';
 if(tool==='wall'||tool==='measure')return 'draw';
 return 'tap';
}
export function previewEndpoints({draft,start,end,snap,shift=false}){
 const a=draft??snap(start);return {a,b:snap(end,a,shift)};
}
