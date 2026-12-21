/** Device capability decisions are pure and never rely on browser brand. */
export const RENDER_MODES={auto:'Automatic',standard:'Standard',enhanced:'Enhanced',photo:'Photorealistic'};
export const PATH_TRACING_PAUSED=true;
export function capabilityReport(gl,{mobile=false,memory=0}={}){
 if(gl?.isContextLost?.())gl=null;
 const maxTexture=gl?.getParameter(gl.MAX_TEXTURE_SIZE)||0,maxBuffer=gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE)||0;
 const webgl2=!!gl&&typeof gl.texStorage2D==='function',float=webgl2&&!!gl.getExtension('EXT_color_buffer_float');
 return {webgl:!!gl&&maxTexture>0&&maxBuffer>0,webgl2,float,maxTexture,maxBuffer,mobile:!!mobile,memory:Number(memory)||0,photo:float&&maxTexture>=2048&&maxBuffer>=720};
}
export function renderPolicy(cap,mode,quality,samples=24){
 if(!cap?.webgl)return {mode:'unavailable',reason:'WebGL is unavailable on this device.'};
 const weak=cap.mobile||(cap.memory>0&&cap.memory<=4);
 // Path tracing is not dispatched until it has passed device-level testing.
 // In particular, do not automatically select it based on a float extension.
 const effective=mode==='standard'?'standard':'enhanced';
 const max=Math.min(cap.maxTexture,cap.maxBuffer);
 const scale=Math.min(1,max/quality.width,max/quality.height,weak?1080/quality.height:1);
 const width=Math.max(1,Math.floor(quality.width*scale)),height=Math.max(1,Math.floor(quality.height*scale));
 const reasons=[];
 if(mode==='photo')reasons.push('Path tracing is temporarily paused for graphics stability. Enhanced rendering will be used.');
 if(scale<1)reasons.push('Output reduced to the safe device graphics limit.');
 return {mode:effective,width,height,traceWidth:width,traceHeight:height,samples:1,tile:weak?128:256,weak,reason:reasons.join(' ')};
}
