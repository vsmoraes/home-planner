/** Device capability decisions are pure and never rely on browser brand. */
export const RENDER_MODES={auto:'Automatic',standard:'Standard',enhanced:'Enhanced',photo:'Photorealistic'};
export function capabilityReport(gl,{mobile=false,memory=0}={}){
 if(gl?.isContextLost?.())gl=null;
 const maxTexture=gl?.getParameter(gl.MAX_TEXTURE_SIZE)||0,maxBuffer=gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE)||0;
 const webgl2=!!gl&&typeof gl.texStorage2D==='function',float=webgl2&&!!gl.getExtension('EXT_color_buffer_float');
 return {webgl:!!gl,webgl2,float,maxTexture,maxBuffer,mobile:!!mobile,memory:Number(memory)||0,photo:float&&maxTexture>=2048&&maxBuffer>=720};
}
export function renderPolicy(cap,mode,quality,samples=24){
 if(!cap?.webgl)return {mode:'unavailable',reason:'WebGL is unavailable on this device.'};
 const weak=cap.mobile||(cap.memory>0&&cap.memory<=4);
 const requested=mode==='auto'?(cap.photo&&!weak?'photo':'enhanced'):mode;
 const effective=requested==='photo'&&!cap.photo?'enhanced':requested;
 const max=Math.min(cap.maxTexture,cap.maxBuffer);
 const scale=Math.min(1,max/quality.width,max/quality.height,weak?1440/quality.height:1);
 // The output always has the chosen dimensions where possible; progressive
 // tracing uses a bounded internal buffer, upscaled when required.
 const limit=weak?720:1440,internalScale=Math.min(scale,limit/quality.height);
 const width=Math.max(1,Math.floor(quality.width*scale)),height=Math.max(1,Math.floor(quality.height*scale));
 return {mode:effective,width,height,traceWidth:Math.max(1,Math.floor(quality.width*internalScale)),traceHeight:Math.max(1,Math.floor(quality.height*internalScale)),samples:Math.max(4,Math.min(weak?32:128,Math.round(Number(samples)||24))),tile:weak?128:256,weak,reason:requested!==effective?'Photorealistic mode requires WebGL 2 floating-point render targets. Enhanced rendering will be used.':scale<1?'Output reduced to the safe device graphics limit.':effective==='photo'&&internalScale<scale?'Path tracing uses a smaller internal buffer and upscales to output size.':''};
}
