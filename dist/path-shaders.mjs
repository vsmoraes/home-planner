export const vertexShader=`
precision highp float;
in vec3 position;
void main(){gl_Position=vec4(position.xy,0.,1.);}
`;
export const traceShader=`
precision highp float;
precision highp int;
uniform sampler2D triangles, nodes, materials, atlas, previous;
uniform vec2 resolution;
uniform int sampleIndex, triangleCount, lightCount;
uniform vec3 cameraPositionWorld, cameraRight, cameraUp, cameraForward;
uniform float lens, exposure;
uniform vec3 skyColor, groundColor, sunColor, sunDirection;
uniform float skyStrength, sunStrength;
uniform vec4 lights[32], lightColors[32];
out vec4 outColor;
uint seed=1u;
float random(){seed=seed*747796405u+2891336453u;uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u;return float((w>>22u)^w)/4294967296.;}
vec4 readData(sampler2D t,int i){int w=textureSize(t,0).x;return texelFetch(t,ivec2(i%w,i/w),0);}
vec3 cosineDir(vec3 n){float a=random()*6.2831853,r=sqrt(random());vec3 u=normalize(cross(abs(n.y)>.9?vec3(1,0,0):vec3(0,1,0),n));return normalize(u*(cos(a)*r)+cross(n,u)*(sin(a)*r)+n*sqrt(max(0.,1.-r*r)));}
bool boxHit(vec3 p,vec3 inv,vec3 mn,vec3 mx,float best){
 vec3 a=(mn-p)*inv,b=(mx-p)*inv,lo=min(a,b),hi=max(a,b);
 return max(max(lo.x,lo.y),max(lo.z,0.))<=min(min(hi.x,hi.y),min(hi.z,best));
}
bool intersectTri(int id,vec3 p,vec3 d,inout float dist,out vec2 bary){
 int i=id*7;vec3 a=readData(triangles,i).xyz,e1=readData(triangles,i+1).xyz-a,e2=readData(triangles,i+2).xyz-a;
 vec3 q=cross(d,e2);float det=dot(e1,q);if(abs(det)<1e-8)return false;
 vec3 s=p-a;float u=dot(s,q)/det;if(u<0.||u>1.)return false;
 vec3 r=cross(s,e1);float v=dot(d,r)/det;if(v<0.||u+v>1.)return false;float t=dot(e2,r)/det;
 if(t<.001||t>=dist)return false;dist=t;bary=vec2(u,v);return true;
}
bool trace(vec3 p,vec3 d,float maxDist,bool shadow,out int hit,out vec2 bary,out float dist){
 hit=-1;dist=maxDist;if(triangleCount==0)return false;int stack[48];int sp=1;stack[0]=0;
 vec3 safe=mix(vec3(1e-8),d,greaterThan(abs(d),vec3(1e-8)));vec3 inv=1./safe;
 for(int k=0;k<4096;k++){
  if(sp<=0)break;int ni=stack[--sp];vec4 a=readData(nodes,ni*2),b=readData(nodes,ni*2+1);
  if(!boxHit(p,inv,a.xyz,b.xyz,dist))continue;
  if(a.w>=0.){if(sp<46){stack[sp++]=int(a.w);stack[sp++]=int(b.w);}continue;}
  int first=-int(a.w)-1;
  for(int j=0;j<6;j++){
   if(j>=int(b.w))break;int id=first+j;
   if(shadow){int m=int(readData(triangles,id*7).w);if(readData(materials,m*3+1).x<.65)continue;}
   vec2 xy;if(intersectTri(id,p,d,dist,xy)){hit=id;bary=xy;if(shadow)return true;}
  }
 }
 return hit>=0;
}
vec3 sky(vec3 d){return mix(groundColor,skyColor,smoothstep(-.4,.7,d.y))*skyStrength;}
vec3 samplePath(vec3 p,vec3 d){
 vec3 result=vec3(0.),weight=vec3(1.);
 for(int bounce=0;bounce<5;bounce++){
  int hit;vec2 bary;float distanceHit;
  if(!trace(p,d,10000.,false,hit,bary,distanceHit)){result+=weight*sky(d);break;}
  int i=hit*7;vec4 a=readData(triangles,i),b=readData(triangles,i+1),c=readData(triangles,i+2),na=readData(triangles,i+3),nb=readData(triangles,i+4),nc=readData(triangles,i+5);
  float w=1.-bary.x-bary.y;vec3 g=normalize(cross(b.xyz-a.xyz,c.xyz-a.xyz)),n=normalize(na.xyz*w+nb.xyz*bary.x+nc.xyz*bary.y);
  if(dot(n,g)<0.)g=-g;if(dot(g,d)>0.)g=-g;if(dot(n,d)>0.)n=-n;
  if(dot(n,g)<.05)n=g;
  int m=int(a.w)*3;vec4 mr=readData(materials,m),params=readData(materials,m+1),tex=readData(materials,m+2);
  vec3 color=mr.rgb;float rough=mr.w,opacity=params.x,metal=params.y;
  vec2 uv=vec2(b.w,c.w)*w+vec2(na.w,nb.w)*bary.x+vec2(nc.w,readData(triangles,i+6).x)*bary.y;
  if(tex.z>0.){vec2 u=fract(uv*params.zw);vec2 xy=tex.xy+(vec2(.02)+u*.96)*tex.z;vec3 albedo=texture(atlas,xy).rgb;color*=pow(albedo,vec3(2.2));}
  vec3 pos=p+d*distanceHit;
  if(opacity<.99&&random()>opacity){weight*=mix(vec3(1.),color,.10);p=pos+d*.003;continue;}
  float diffuse=1.-metal;
  // Next-event estimation: sample one area-like local emitter and the sun.
  int blocker;vec2 unused;float shadowDist;
  if(lightCount>0){
   int li=min(lightCount-1,int(random()*float(lightCount)));vec4 L=lights[li];vec3 jitter=(vec3(random(),random(),random())-.5)*lightColors[li].w;
   vec3 delta=L.xyz+jitter-pos;float len=length(delta);vec3 ld=delta/max(len,.001);float cosL=max(dot(n,ld),0.);
   if(cosL>0.&&dot(g,ld)>0.&&!trace(pos+g*.003,ld,max(.001,len-.01),true,blocker,unused,shadowDist))
    result+=weight*color*diffuse*lightColors[li].rgb*(cosL*L.w*float(lightCount)/(3.14159*max(.18,len*len)));
  }
  vec3 sd=normalize(sunDirection+vec3(random()-.5,random()-.5,random()-.5)*.045);
  float cs=max(dot(n,sd),0.);
  if(sunStrength>0.&&cs>0.&&dot(g,sd)>0.&&!trace(pos+g*.003,sd,10000.,true,blocker,unused,shadowDist))result+=weight*color*diffuse*sunColor*(cs*sunStrength/3.14159);
  // Diffuse bounce or rough reflection; dielectric Fresnel raises grazing reflections.
  float fresnel=.04+.96*pow(1.-max(0.,dot(-d,n)),5.);
  float spec=clamp(mix(fresnel,1.,metal),.04,.98);
  if(random()<spec){vec3 reflected=reflect(d,n);vec3 jitter=cosineDir(reflected);d=normalize(mix(reflected,jitter,rough*rough));weight*=mix(vec3(.92),color,metal);}
  else {d=cosineDir(n);weight*=color;}
  if(dot(d,g)<=0.)d=cosineDir(g);p=pos+g*.003;
  if(bounce>=2){float survive=clamp(max(weight.r,max(weight.g,weight.b)),.15,.95);if(random()>survive)break;weight/=survive;}
 }
 return min(result,vec3(40.));
}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(sampleIndex+1)*26699u;
 vec2 uv=(gl_FragCoord.xy+vec2(random()-.5,random()-.5))/resolution*2.-1.;
 vec3 d=normalize(cameraForward+cameraRight*uv.x*lens*resolution.x/resolution.y+cameraUp*uv.y*lens);
 vec3 value=samplePath(cameraPositionWorld,d);
 vec3 prev=sampleIndex==0?vec3(0.):texelFetch(previous,px,0).rgb;
 outColor=vec4(mix(prev,value,1./float(sampleIndex+1)),1.);
}
`;
export const displayShader=`
precision highp float;
uniform sampler2D image;
uniform vec2 outputSize;
uniform float exposure;
uniform bool denoise;
out vec4 outColor;
vec3 film(vec3 x){x*=exposure;return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2));}
void main(){
 vec2 uv=gl_FragCoord.xy/outputSize,stepSize=1./vec2(textureSize(image,0));
 vec3 c=texture(image,uv).rgb;
 if(denoise){vec3 sum=c*4.;float total=4.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){if(i==0&&j==0)continue;vec3 v=texture(image,uv+vec2(i,j)*stepSize).rgb;float w=exp(-length(v-c)*4.);sum+=v*w;total+=w;}c=sum/total;}
 outColor=vec4(film(c),1.);
}
`;
