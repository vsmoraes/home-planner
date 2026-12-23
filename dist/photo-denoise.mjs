import {FullScreenQuad} from './vendor/postprocessing/Pass.js';
/** Geometry-guided a-trous denoising in linear HDR, before tone mapping.
 * Progressive, bounded passes preserve silhouettes using depth and surface normals. */
export function createPhotoDenoiser(T,renderer,scene,camera,width,height){
 const normal=new T.MeshNormalMaterial({side:T.DoubleSide});
 const guide=new T.WebGLRenderTarget(width,height,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 guide.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
 const target=()=>new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
 const a=target(),b=target();
 const identity=new T.WebGLRenderTarget(width,height,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const vert='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const filter=new T.ShaderMaterial({vertexShader:vert,depthTest:false,depthWrite:false,uniforms:{radiance:{value:null},normals:{value:guide.texture},depth:{value:guide.depthTexture},identity:{value:identity.texture},texel:{value:new T.Vector2(1/width,1/height)},stepSize:{value:1},strength:{value:1},near:{value:camera.near},far:{value:camera.far}},
 fragmentShader:`varying vec2 vUv;uniform sampler2D radiance,normals,depth,identity;uniform vec2 texel;uniform float stepSize,strength,near,far;
 float linearDepth(float d){return near*far/(far-d*(far-near));}
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 void main(){vec3 center=texture2D(radiance,vUv).rgb;vec3 n0=texture2D(normals,vUv).rgb*2.-1.;float d0=linearDepth(texture2D(depth,vUv).r);vec3 id0=texture2D(identity,vUv).rgb;vec3 total=vec3(0.);float weights=0.;
 for(int i=-2;i<=2;i++){for(int j=-2;j<=2;j++){vec2 off=vec2(float(i),float(j));vec2 uv=clamp(vUv+off*texel*stepSize,texel*.5,vec2(1.)-texel*.5);vec3 c=texture2D(radiance,uv).rgb;vec3 n=texture2D(normals,uv).rgb*2.-1.;float d=linearDepth(texture2D(depth,uv).r);
 vec3 id=texture2D(identity,uv).rgb;float idW=length(id-id0)<.002?1.:0.;float spatial=exp(-dot(off,off)*.26);float normalW=pow(clamp(dot(normalize(n0),normalize(n)),0.,1.),24.);float depthW=exp(-abs(d-d0)/max(.012,d0*.012*stepSize));float diff=abs(lum(c)-lum(center));float colorW=exp(-diff/max(.25,strength*max(lum(c),lum(center))));float w=spatial*normalW*depthW*colorW*idW;total+=c*w;weights+=w;}}
 gl_FragColor=vec4(weights>.0001?total/weights:center,1.);}
 `});
 const output=new T.ShaderMaterial({vertexShader:vert,depthTest:false,depthWrite:false,uniforms:{map:{value:null}},fragmentShader:`varying vec2 vUv;uniform sampler2D map;void main(){gl_FragColor=vec4(texture2D(map,vUv).rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const quad=new FullScreenQuad(filter),out=new FullScreenQuad(output);
 const old=scene.overrideMaterial,background=scene.background;const removed=[],guideMaterials=new Map(),swapped=[];
 scene.traverseVisible(o=>{if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.transmission>.5)){o.visible=false;removed.push(o);}});
 try{scene.overrideMaterial=normal;scene.background=new T.Color(0);renderer.setRenderTarget(guide);renderer.clear();renderer.render(scene,camera);
 scene.overrideMaterial=null;
 let serial=0;
 scene.traverseVisible(o=>{if(!o.isMesh)return;const original=o.material;const key=(o.userData.sourceId||o.uuid)+':'+original.uuid;
 let id=guideMaterials.get(key);
 if(!id){serial++;id=new T.MeshBasicMaterial({color:new T.Color().setRGB((serial&255)/255,((serial>>8)&255)/255,((serial>>16)&255)/255),side:T.DoubleSide,toneMapped:false});guideMaterials.set(key,id);}
 swapped.push([o,original]);o.material=id;});
 renderer.setRenderTarget(identity);renderer.clear();renderer.render(scene,camera);
 }
 finally{swapped.forEach(([o,m])=>o.material=m);guideMaterials.forEach(m=>m.dispose());scene.overrideMaterial=old;scene.background=background;removed.forEach(o=>o.visible=true);renderer.setRenderTarget(null);}
 return {draw(tex,denoise=true,samples=16){let source=tex;if(denoise){const passes=samples<32?[[a,1,2.2],[b,2,1.3],[a,4,.7]]:samples<128?[[a,1,1.6],[b,2,.8]]:[[a,1,.8]];for(const [target,step,strength] of passes){filter.uniforms.radiance.value=source;filter.uniforms.stepSize.value=step;filter.uniforms.strength.value=strength;renderer.setRenderTarget(target);quad.render(renderer);source=target.texture;}}renderer.setRenderTarget(null);output.uniforms.map.value=source;out.render(renderer);},dispose(){identity.dispose();guide.dispose();guide.depthTexture?.dispose();normal.dispose();a.dispose();b.dispose();filter.dispose();output.dispose();quad.dispose();out.dispose();}};
}
