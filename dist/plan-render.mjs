/** Cache SVG layers independently; viewport translation never changes model
 * markup. Millimetre geometry is independent of the screen-space style scale. */
export function planLayerKeys(l,{scale,appearance,selected,unit,showDimensions,tool,draft,hover,preview,wallThickness,wallHeight,grid,snap,openingWidth,column}){
 const walls=JSON.stringify(l.walls),labels=JSON.stringify(l.labels);
 const style=[scale,appearance],architecture=JSON.stringify([walls,l.openings,l.columns,selected,...style]);
 return {
  architecture,
  furniture:JSON.stringify([l.furniture,appearance]),
  labels:JSON.stringify([labels,selected,...style]),
  dimensions:JSON.stringify([walls,labels,l.dimensions,l.columns,selected,unit,showDimensions,...style]),
  preview:JSON.stringify([architecture,tool,draft,hover,preview,unit,wallThickness,wallHeight,grid,snap,openingWidth,column]),
 };
}
export function geometryMemo(compute,key){
 let previous,value;
 return input=>{const next=key(input);if(next!==previous){value=compute(input);previous=next;}return value;};
}
/** Coalesce high-frequency motion into at most one paint per display frame. */
export function frameScheduler(render,request,cancel){
 let pending=null;
 return {
  schedule(){if(pending!==null)return;pending=request(()=>{pending=null;render();});},
  flush(){if(pending!==null){cancel(pending);pending=null;}render();}
 };
}
