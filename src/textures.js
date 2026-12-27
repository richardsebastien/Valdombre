// Textures détaillées calculées sur la carte graphique au chargement (aucun fichier image).
import * as THREE from 'three';
export const LAYER = { GRASS: 0, LITTER: 1, ROCK: 2, SAND: 3, SNOW: 4, DIRT: 5, BRICK: 6, WOOD: 7, BARK: 8, CLOTH: 9, METAL: 10, SKIN: 11 };
const GL = `precision highp float; precision highp int; in vec2 vUv; const int L=LAY; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); } vec2 h2(vec2 p){ return vec2(h1(p),h1(p+71.7)); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fb(vec2 u,float per,int o){ float s=0.,a=.5,n=0.; for(int i=0;i<o;i++){ s+=a*vn(u*per+float(i)*13.,per); n+=a; a*=.55; per*=2.; } return s/n; }
vec3 vor(vec2 u,float per){ vec2 p=u*per,i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=mod(i+g,per),o=h2(q); float d=length(g+o-f); if(d<a){ b=a; a=d; id=h1(q+3.7); } else if(d<b) b=d; } return vec3(a,b-a,id); }
float leaf(vec2 u,float per,float len,out float id){ float r=0.; id=0.; vec2 p=u*per,i=floor(p),f=fract(p); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)for(int k=0;k<2;k++){ vec2 g=vec2(x,y),q=mod(i+g,per)+float(k)*37.; vec2 d=f-g-h2(q); float t=h1(q+9.)*6.283; d=mat2(cos(t),-sin(t),sin(t),cos(t))*d; float w=.17*(1.-pow(abs(d.x)/len,2.)); float z=(1.-smoothstep(w*.7,w,abs(d.y)))*step(abs(d.x),len)*(.5+.5*h1(q+5.))*(1.-.25*smoothstep(.03,.0,abs(d.y))); if(z>r){ r=z; id=h1(q+21.); } } return r; }
float blades(vec2 u,out float id){ float r=0.; id=0.; for(int k=0;k<4;k++){ float per=18.+float(k)*5.; vec2 p=u*per,i=floor(p),f=fract(p); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=mod(i+g,per)+float(k)*41.; vec2 d=f-g-h2(q); float t=h1(q+9.)*6.283; d=mat2(cos(t),-sin(t),sin(t),cos(t))*d; d.y+=d.x*d.x*.35; float w=.075*(1.-abs(d.x)/.95); float z=(1.-smoothstep(w*.3,max(w,.001),abs(d.y)))*step(abs(d.x),.95)*(.35+.65*h1(q+5.)); if(z>r){ r=z; id=h1(q+21.);} } } return r; }
float H(vec2 u,out vec3 t){ t=vec3(0.); float id;
#if LAY==0
 { float b=blades(u,id); float s=fb(u,16.,4); t=vec3(b,id,s); return b*.75+s*.3; }
#endif
#if LAY==1
 { float b=leaf(u,9.,.55,id); float s=fb(u,24.,4); float tw=1.-smoothstep(.0,.05,abs(vn(u*5.,5.)-.5)*vn(u*23.,23.)); t=vec3(b,id,s); return max(b*.8,s*.35)+tw*.12; }
#endif
#if LAY==2
 { float w=fb(u,4.,3); vec2 q=u+vec2(w,fb(u+.37,4.,3))*.09; vec3 a=vor(q,5.),b=vor(q+.13,13.); float cr=smoothstep(.0,.12,a.y)*mix(1.,smoothstep(.0,.14,b.y),.55); float n=fb(u,8.,7); t=vec3(cr,a.z,n); return cr*(.45+.35*a.z)+b.x*.12+n*.42+.12*sin((u.y+w*.12)*6.283*9.); }
#endif
#if LAY==3
 { float r=.5+.5*sin((u.y*11.+fb(u,3.,3)*2.4)*6.283); float n=fb(u,64.,3); t=vec3(r,n,0.); return r*.5*fb(u+.4,3.,2)+n*.25; }
#endif
#if LAY==4
 { float n=fb(u,5.,6),g=vn(u*200.,200.); t=vec3(n,g,0.); return n*.9+g*.08; }
#endif
#if LAY==5
 { vec3 a=vor(u,12.),b=vor(u+.31,27.); float n=fb(u,12.,5); float p=smoothstep(.55,.15,a.x)*step(.45,a.z); float q=smoothstep(.5,.15,b.x)*step(.35,b.z); t=vec3(max(p,q*.6),p>.1?a.z:b.z,n); return max(p*.75,q*.4)+n*.35; }
#endif
#if LAY==6
 { vec2 g=u*vec2(4.,8.); float r=floor(g.y); g.x+=mod(r,2.)*.5+h1(vec2(mod(r,8.),3.))*.25; vec2 i=mod(floor(g),vec2(4.,8.)),f=fract(g); vec2 d=min(f,1.-f)*vec2(2.,1.); float n=fb(u,8.,6); float e=min(d.x,d.y)+(n-.5)*.09; float m=smoothstep(.035,.11,e); t=vec3(m,h1(i+2.),n); return m*(.55+.25*h1(i+7.))+n*.3; }
#endif
#if LAY==7
 { float pl=floor(u.x*5.),f=fract(u.x*5.); float sh=h1(vec2(pl,2.)); vec2 q=vec2(u.x*5.,u.y+sh); float g=fb(vec2(u.x,u.y*.125*1.),40.,4); float gr=vn(vec2(u.x*90.,u.y*4.+sh*4.),90.)*.6+vn(vec2(u.x*180.,u.y*8.),180.)*.4; float e=smoothstep(.0,.05,min(f,1.-f)); t=vec3(e,sh,gr); return e*(.5+.2*sh)+gr*.32; }
#endif
#if LAY==8
 { vec2 q=u+vec2(fb(u,6.,3)*.06,0.); vec3 a=vor(q*vec2(1.,.25)+vec2(0.,0.),16.); float n=fb(u,16.,5); float r=smoothstep(.0,.3,a.y); t=vec3(r,a.z,n); return r*.75+n*.35; }
#endif
#if LAY==9
 { vec2 g=u*96.; float w=max(abs(sin(g.x*3.1416))*step(.5,fract((floor(g.x)+floor(g.y))*.5)),abs(sin(g.y*3.1416))*step(fract((floor(g.x)+floor(g.y))*.5),.4)); float n=fb(u,6.,5); t=vec3(w,n,0.); return w*.22+n*.7; }
#endif
#if LAY==10
 { float n=fb(u,10.,6); float s=smoothstep(.018,.0,abs(vn(u*vec2(7.,31.),1e3)-.5))*.35+smoothstep(.02,.0,abs(vn(u*vec2(29.,9.)+7.,1e3)-.5))*.3; vec3 a=vor(u,22.); float dn=smoothstep(.25,.0,a.x)*step(.72,a.z); t=vec3(s,n,dn); return n*.35-s*.25-dn*.35+.5; }
#endif
#if LAY==11
 { vec3 a=vor(u,34.),b=vor(u+.2,9.); float n=fb(u,8.,5); t=vec3(a.y,n,b.y); return smoothstep(0.,.35,a.y)*.35+n*.5+smoothstep(0.,.12,b.y)*.15; }
#endif
}
void main(){ vec3 t,q; float e=1./1024.; float h=H(vUv,t); float hx=H(vUv+vec2(e,0.),q)-H(vUv-vec2(e,0.),q),hy=H(vUv+vec2(0.,e),q)-H(vUv-vec2(0.,e),q); float st=L==2||L==8?11.:L==6?10.:L==4?6.:L==9?5.:L==10?5.:9.; vec3 n=normalize(vec3(-hx*st,-hy*st,1.));
 vec3 c=vec3(.5); float ro=.9;
 if(L==0){ c=mix(vec3(.30,.27,.2),mix(vec3(.38,.52,.24),vec3(.66,.68,.36),t.y),smoothstep(.05,.4,t.x))*(.55+.6*t.x+.25*t.z); ro=.85; }
 if(L==1){ c=mix(vec3(.3,.25,.19)*(.7+.6*t.z),mix(vec3(.62,.40,.2),vec3(.46,.5,.24),step(.55,t.y))*(.6+.7*fract(t.y*7.)),smoothstep(.05,.3,t.x))*(.75+.4*t.x); ro=.82; }
 if(L==2){ c=vec3(.5)*(.55+.55*t.z+.25*t.y)*mix(.45,1.,t.x); ro=.78; }
 if(L==3){ c=vec3(.5,.49,.47)*(.85+.2*t.x+.25*(t.y-.5)); ro=.9; } if(L==4){ c=vec3(.5,.515,.54)*(.9+.2*t.x); ro=.55-.3*step(.93,t.y); }
 if(L==5){ c=mix(vec3(.5,.44,.37)*(.6+.7*t.z),vec3(.52)*(.7+.7*t.y),smoothstep(.1,.4,t.x)); ro=.88; } if(L==6){ c=mix(vec3(.3,.29,.27),vec3(.52)*(.72+.45*t.y),t.x)*(.7+.6*t.z); ro=.85; }
 if(L==7){ c=vec3(.54,.5,.45)*(.55+.35*t.y+.6*t.z)*mix(.3,1.,t.x); ro=.75; } if(L==8){ c=vec3(.52,.5,.47)*mix(.4,1.,t.x)*(.6+.8*t.z); ro=.92; }
 if(L==9){ c=vec3(.5)*(.7+.3*t.x+.5*(t.y-.3)); ro=.95; } if(L==10){ c=vec3(.5)*(.75+.5*t.y)*(1.+t.x*.6)*(1.-t.z*.5); ro=.35+.4*t.y-t.x*.1; } if(L==11){ c=vec3(.5)*(.7+.5*t.y)*mix(.7,1.,smoothstep(0.,.2,t.x)); ro=.6+.2*t.y; }
 oA=vec4(c,clamp(h,0.,1.)); oB=vec4(n.xy*.5+.5,ro,clamp(.35+h*.9,0.,1.)); }`;
export let texA, texB;
export async function bakeTextures(renderer, N = 1024) {
  const rt = new THREE.WebGLArrayRenderTarget(N, N, 12, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const ms = Array.from({ length: 12 }, (_, i) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { LAY: i }, vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: GL.replace('precision highp float; precision highp int;', ''), depthTest: false })), s = new THREE.Scene(), c = new THREE.Camera(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ms); q.frustumCulled = false; s.add(q);
  // compilation en parallèle des douze shaders
  const warm = new THREE.Scene(), pg = new THREE.PlaneGeometry(2, 2); ms.forEach(m => warm.add(new THREE.Mesh(pg, m))); renderer.setRenderTarget(rt, 0); await renderer.compileAsync(warm, c);
  for (let i = 0; i < 12; i++) { q.material = ms[i]; for (const t of rt.textures) t.generateMipmaps = i === 11; renderer.setRenderTarget(rt, i); renderer.render(s, c); } renderer.setRenderTarget(null); ms.forEach(m => m.dispose()); [texA, texB] = rt.textures; return rt;
}

// Atlas de feuillage 2048² : [chêne | bouleau] / [sapin | fougère] (dessiné par tools/foliage.js)
export async function foliageAtlas(url) {
  const im = new Image(); im.src = url; await im.decode(); const N = 2048, Q = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, N, N).data; for (const [ox, oy] of [[0, 0], [Q, 0], [0, Q], [Q, Q]]) { let R = 0, G = 0, B = 0, n = 0; for (let j = 0; j < Q; j += 2) for (let i = 0; i < Q; i += 2) { const k = ((oy + j) * N + ox + i) * 4; if (d[k + 3] > 200) { R += d[k]; G += d[k + 1]; B += d[k + 2]; n++; } } for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const k = ((oy + j) * N + ox + i) * 4; if (d[k + 3] < 40) { d[k] = R / n; d[k + 1] = G / n; d[k + 2] = B / n; } } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; // v croît vers le bas
}
