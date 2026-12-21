"""Optional headless OpenGL ES shader compilation and tiny path-tracing smoke.
Requires Linux EGL/GLES/Mesa; no browser, network or GPU service required.
Run from the project root: python3 scripts/path-shader-smoke.py
"""
import os,ctypes as C,sys,subprocess,json
sources=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import * as s from './dist/path-shaders.mjs'; console.log(JSON.stringify(s))"],text=True))
os.environ['EGL_PLATFORM']='surfaceless'
os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
e=C.CDLL('libEGL.so.1'); g=C.CDLL('libGLESv2.so.2')
def f(lib,n,restype,*types):
 x=getattr(lib,n);x.restype=restype;x.argtypes=types;return x
I=C.c_int;P=C.c_void_p;U=C.c_uint
d=f(e,'eglGetDisplay',P,P)(None)
major=I();minor=I()
ok=f(e,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I))(d,C.byref(major),C.byref(minor))
print('EGL init',ok,major.value,minor.value)
if not ok:sys.exit(1)
f(e,'eglBindAPI',U,U)(0x30A0)
attrib=(I*13)(0x3024,8,0x3023,8,0x3022,8,0x3033,1,0x3040,0x40,0x3025,0,0x3038)
conf=P();num=I()
assert f(e,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,attrib,C.byref(conf),1,C.byref(num)) and num.value
at=(I*5)(0x3057,8,0x3056,8,0x3038);surf=f(e,'eglCreatePbufferSurface',P,P,P,C.POINTER(I))(d,conf,at)
ctx=f(e,'eglCreateContext',P,P,P,P,C.POINTER(I))(d,conf,None,(I*3)(0x3098,3,0x3038))
assert ctx and f(e,'eglMakeCurrent',U,P,P,P,P)(d,surf,surf,ctx)
print(f(g,'glGetString',C.c_char_p,U)(0x1F02))
cs=f(g,'glCreateShader',U,U);ss=f(g,'glShaderSource',None,U,I,C.POINTER(C.c_char_p),C.POINTER(I));comp=f(g,'glCompileShader',None,U);get=f(g,'glGetShaderiv',None,U,U,C.POINTER(I));log=f(g,'glGetShaderInfoLog',None,U,I,C.POINTER(I),C.c_char_p)
def shader(name,ty):
 src=('#version 300 es\n'+sources[name]).encode();s=cs(ty);ss(s,1,C.byref(C.c_char_p(src)),None);comp(s);status=I();get(s,0x8B81,C.byref(status));buf=C.create_string_buffer(8192);log(s,len(buf),None,buf);print(name,status.value,buf.value.decode());assert status.value;return s
v=shader('vertexShader',0x8B31)
programs={}
for name in ['traceShader','displayShader']:
 frag=shader(name,0x8B30);p=f(g,'glCreateProgram',U)();a=f(g,'glAttachShader',None,U,U);a(p,v);a(p,frag);f(g,'glLinkProgram',None,U)(p);s=I();f(g,'glGetProgramiv',None,U,U,C.POINTER(I))(p,0x8B82,C.byref(s));buf=C.create_string_buffer(8192);f(g,'glGetProgramInfoLog',None,U,I,C.POINTER(I),C.c_char_p)(p,len(buf),None,buf);print('link',s.value,buf.value.decode());assert s.value;programs[name]=p
# Render a single red triangle floating in blue environment. The center must
# receive red reflected/direct light while an unobstructed corner sees blue.
program=programs['traceShader'];f(g,'glUseProgram',None,U)(program)
getu=f(g,'glGetUniformLocation',I,U,C.c_char_p)
def ui(name,v):f(g,'glUniform1i',None,I,I)(getu(program,name.encode()),v)
def uf(name,v):f(g,'glUniform1f',None,I,C.c_float)(getu(program,name.encode()),v)
def u2(name,a,b):f(g,'glUniform2f',None,I,C.c_float,C.c_float)(getu(program,name.encode()),a,b)
def u3(name,a,b,c):f(g,'glUniform3f',None,I,C.c_float,C.c_float,C.c_float)(getu(program,name.encode()),a,b,c)
def data_texture(unit,w,h,values):
 tex=U();f(g,'glGenTextures',None,I,C.POINTER(U))(1,C.byref(tex));f(g,'glActiveTexture',None,U)(0x84C0+unit)
 f(g,'glBindTexture',None,U,U)(0x0DE1,tex.value)
 param=f(g,'glTexParameteri',None,U,U,I)
 for key in [0x2801,0x2800]:param(0x0DE1,key,0x2600)
 for key in [0x2802,0x2803]:param(0x0DE1,key,0x812F)
 a=(C.c_float*(w*h*4))(*values) if values is not None else None
 f(g,'glTexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x8814,w,h,0,0x1908,0x1406,a)
 return tex.value
tri=[-.7,-.7,-2,0,.7,-.7,-2,0,0,.7,-2,0,0,0,1,1,0,0,1,0,0,0,1,.5,1,0,0,0]
node=[-.7,-.7,-2,-1,.7,.7,-2,1]
material=[.8,.05,.03,.9,1,0,1,1,0,0,0,0]
for unit,(name,w,h,values) in enumerate([('triangles',7,1,tri),('nodes',2,1,node),('materials',3,1,material),('atlas',1,1,[1,1,1,1]),('previous',8,8,[0]*256)]):
 data_texture(unit,w,h,values);ui(name,unit)
out=data_texture(5,8,8,None);fb=U();f(g,'glGenFramebuffers',None,I,C.POINTER(U))(1,C.byref(fb));f(g,'glBindFramebuffer',None,U,U)(0x8D40,fb.value)
f(g,'glFramebufferTexture2D',None,U,U,U,U,I)(0x8D40,0x8CE0,0x0DE1,out,0)
assert f(g,'glCheckFramebufferStatus',U,U)(0x8D40)==0x8CD5
u2('resolution',8,8);ui('sampleIndex',0);ui('triangleCount',1);ui('lightCount',0);uf('lens',.65);uf('skyStrength',1);uf('sunStrength',3);u3('cameraPositionWorld',0,0,0);u3('cameraRight',1,0,0);u3('cameraUp',0,1,0);u3('cameraForward',0,0,-1);u3('skyColor',.04,.10,.9);u3('groundColor',.04,.10,.9);u3('sunColor',1,1,1);u3('sunDirection',0,0,1)
vao=U();f(g,'glGenVertexArrays',None,I,C.POINTER(U))(1,C.byref(vao));f(g,'glBindVertexArray',None,U)(vao.value)
buf=U();f(g,'glGenBuffers',None,I,C.POINTER(U))(1,C.byref(buf));f(g,'glBindBuffer',None,U,U)(0x8892,buf.value)
v=(C.c_float*9)(-1,-1,0,3,-1,0,-1,3,0);f(g,'glBufferData',None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(v),v,0x88E4)
loc=f(g,'glGetAttribLocation',I,U,C.c_char_p)(program,b'position');f(g,'glEnableVertexAttribArray',None,U)(loc);f(g,'glVertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(loc,3,0x1406,0,0,None)
f(g,'glViewport',None,I,I,I,I)(0,0,8,8);f(g,'glDrawArrays',None,U,I,I)(4,0,3)
pixels=(C.c_float*256)();f(g,'glReadPixels',None,I,I,I,I,U,U,P)(0,0,8,8,0x1908,0x1406,pixels);err=f(g,'glGetError',U)();assert err==0,hex(err)
center=list(pixels[(3*8+4)*4:(3*8+4)*4+3]);corner=list(pixels[:3]);print('Path-traced center:',center,'sky corner:',corner)
assert center[0]>corner[0]*8 and corner[2]>corner[0]*2
print('Path tracing shader smoke passed.')
