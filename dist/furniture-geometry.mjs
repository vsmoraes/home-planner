/** Shared unit meshes for live scenes and catalog rendering. All geometry is original. */
export function createFurnitureGeometries(T,{detail=false}={}){
 const roundbox=new T.BoxGeometry(1,1,1,...Array(3).fill(detail?12:6)),pos=roundbox.attributes.position;
 const v=new T.Vector3(),c=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i);c.copy(v).clampScalar(-.37,.37);
  v.sub(c).normalize().multiplyScalar(.13).add(c);pos.setXYZ(i,v.x,v.y,v.z);
 }roundbox.computeVertexNormals();
 function vessel(profile,power=1){
  const pos=[],indices=[],n=detail?72:48;
  for(const [r,y] of profile)for(let i=0;i<=n;i++){
   const a=2*Math.PI*i/n,cos=Math.cos(a),sin=Math.sin(a);
   pos.push(r*Math.sign(cos)*Math.abs(cos)**power,y,r*Math.sign(sin)*Math.abs(sin)**power);
  }
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<n;i++){
   const a=j*(n+1)+i,b=a+n+1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 const basin=[[.001,-.48],[.28,-.48],[.37,-.43],[.46,-.20],[.50,.40],[.50,.49],[.44,.50],[.41,.38],[.35,-.10],[.26,-.32],[.001,-.32]];
 const bath=[[.001,-.5],[.32,-.5],[.40,-.42],[.46,-.1],[.50,.42],[.49,.50],[.44,.50],[.42,.42],[.37,-.16],[.27,-.35],[.001,-.35]];
 const tapPath=new T.CatmullRomCurve3([new T.Vector3(0,-.43,-.31),new T.Vector3(0,.29,-.31),new T.Vector3(0,.39,-.10),new T.Vector3(0,.35,.25),new T.Vector3(0,.17,.40)]);
 const tap=new T.TubeGeometry(tapPath,detail?48:24,.065,detail?16:10,false);
 // Unit geometry for a circular door facing +Z.
 const disc=new T.CylinderGeometry(.5,.5,1,detail?64:32);disc.rotateX(Math.PI/2);
 return {box:new T.BoxGeometry(1,1,1),roundbox,cylinder:new T.CylinderGeometry(.5,.5,1,detail?56:28),sphere:new T.SphereGeometry(.5,detail?32:16,detail?24:12),
  disc,tap,bowl:vessel(basin),rectbowl:vessel(basin,.32),toiletbowl:vessel(bath),ovalbath:vessel(bath,.65),
  ring:vessel([[.50,-.5],[.50,.35],[.47,.5],[.36,.5],[.34,.25],[.34,-.5],[.50,-.5]]),
  shade:vessel([[.50,-.5],[.31,.5],[.26,.5],[.46,-.5],[.50,-.5]]),
  vase:vessel([[.001,-.5],[.26,-.5],[.42,-.34],[.5,-.05],[.43,.2],[.24,.36],[.23,.5],[.18,.5],[.19,.33],[.34,.16],[.35,-.15],[.001,-.35]]),
  basket:vessel([[.001,-.5],[.35,-.5],[.48,.42],[.5,.5],[.45,.5],[.40,.42],[.29,-.38],[.001,-.38]])};
}
