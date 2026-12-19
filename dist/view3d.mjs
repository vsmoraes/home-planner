import {sceneGeometry} from './geometry3d.mjs';

/** Browser-only, lazy-loaded renderer. Coordinates are expressed in metres in Three.js. */
export async function makeViewer(host, {status}={}) {
  const [THREE,{OrbitControls}]=await Promise.all([import('three'),import('./vendor/OrbitControls.js')]);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#e8eff1');
  const camera=new THREE.PerspectiveCamera(42,1,.01,10000);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setClearColor(0xe8eff1);
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Read-only 3D floor plan. Drag to orbit, pinch or scroll to zoom, two-finger drag or right mouse to pan.');
  host.replaceChildren(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=false;
  controls.enablePan=true;
  controls.enableZoom=true;
  controls.maxPolarAngle=Math.PI/2-.025;
  controls.minPolarAngle=.03;
  controls.touches.ONE=THREE.TOUCH.ROTATE;
  controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  controls.screenSpacePanning=true;
  controls.rotateSpeed=.75;
  let active=true,modelGroup=new THREE.Group(),last=null,extent=10,aspect=1;
  scene.add(modelGroup,new THREE.HemisphereLight(0xffffff,0x82919a,2.4));
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(6,12,8);scene.add(sun);
  const fill=new THREE.DirectionalLight(0xc9e1eb,.75);fill.position.set(-7,5,-4);scene.add(fill);
  const materials={
    wall:new THREE.MeshStandardMaterial({color:0xe9e6db,roughness:.92}),
    column:new THREE.MeshStandardMaterial({color:0x7d9196,roughness:.83}),
    frame:new THREE.MeshStandardMaterial({color:0x41666e,roughness:.7}),
    glass:new THREE.MeshStandardMaterial({color:0x88cbd4,transparent:true,opacity:.32,depthWrite:false,roughness:.28}),
    door:new THREE.MeshStandardMaterial({color:0xa7794c,roughness:.9}),
    base:new THREE.MeshStandardMaterial({color:0xd6d0c0,roughness:1})
  };
  const outline=new THREE.LineBasicMaterial({color:0x657980,transparent:true,opacity:.34});
  function render(){if(!active)return;renderer.render(scene,camera);}
  controls.addEventListener('change',render);
  function resize(){if(!active)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);aspect=w/h;camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();}
  const ro=new ResizeObserver(resize);ro.observe(host);
  function clear(){modelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isGridHelper){const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m.dispose());}});scene.remove(modelGroup);modelGroup=new THREE.Group();scene.add(modelGroup);}
  function reset(top=false){
    if(!last)return;
    const halfY=extent*.60,vertical=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),distance=halfY/(vertical*Math.min(1,aspect))*1.12;
    controls.target.set(0,last.height/2000,0);
    const v=top?new THREE.Vector3(0,1,.015):new THREE.Vector3(.92,.9,1.05).normalize();
    camera.position.copy(controls.target).addScaledVector(v,distance);
    camera.near=Math.max(.005,extent/10000);camera.far=Math.max(100,extent*100);
    controls.minDistance=Math.max(.08,extent/100);controls.maxDistance=extent*20;
    camera.updateProjectionMatrix();controls.update();render();
  }
  function model(level){
    clear();last=sceneGeometry(level);const {geometry,bounds:b,origin,height}=last;
    extent=Math.max(2,Math.hypot(b.width,b.height,height)/1000);
    const addBox=(o)=>{
      const geo=new THREE.BoxGeometry(o.width/1000,o.height/1000,o.depth/1000);
      const mesh=new THREE.Mesh(geo,materials[o.kind]||materials.wall);
      mesh.position.set((o.x-origin.x)/1000,o.y/1000,(o.z-origin.z)/1000);mesh.rotation.y=o.rotation;
      if(o.kind!=='glass'&&o.kind!=='base'){
        const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo),outline);mesh.add(edges);
      }
      modelGroup.add(mesh);
    };
    if(geometry.length){
      addBox({kind:'base',x:origin.x,z:origin.z,y:-65,width:b.width+300,height:130,depth:b.height+300,rotation:0});
      geometry.forEach(addBox);
    }
    // Reference grid, not a calculated floor polygon.
    const grid=new THREE.GridHelper(Math.max(4,Math.ceil(extent*1.6)),Math.min(40,Math.max(4,Math.ceil(extent*1.6))),0x80969c,0xb7c5c8);
    grid.position.y=-.14;modelGroup.add(grid);
    resize();reset();status?.(geometry.length?'3D view · read only':'No walls or columns yet · return to 2D to begin');
  }
  function zoom(factor){const offset=camera.position.clone().sub(controls.target);const d=THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(offset.setLength(d));controls.update();render();}
  function key(e){if(!active)return;if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.82);}else if(e.key==='-'){e.preventDefault();zoom(1.22);}else if(e.key==='Home'){e.preventDefault();reset();}}
  renderer.domElement.addEventListener('keydown',key);controls.listenToKeyEvents(renderer.domElement);
  function show(){active=true;controls.enabled=true;resize();render();}
  function hide(){active=false;controls.enabled=false;}
  function dispose(){active=false;ro.disconnect();controls.dispose();renderer.domElement.removeEventListener('keydown',key);clear();Object.values(materials).forEach(m=>m.dispose());outline.dispose();renderer.dispose();host.replaceChildren();}
  return {model,reset,zoom,show,hide,dispose};
}
