// Pipeline de rendu : uniformes partagés, éclairage enrichi des matériaux, passes plein écran, résolution dynamique.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { baked } from './world.js';
import { texA, texB } from './textures.js';

const U = v => ({ value: v }), C = () => new THREE.Color();
export const shared = { time: U(0), noise: U(null), noiseS: U(null), player: U(new THREE.Vector3()), wind: U(1), shH: U(null), tA: U(null), tB: U(null), top: U(C()), hor: U(C()), sunC: U(C()), sunDir: U(new THREE.Vector3(0, 1, 0)), lightDir: U(new THREE.Vector3(0, 1, 0)), li: U(1), night: U(0), rain: U(0), wet: U(0), mood: U(0), storm: U(0), cloud: U(0.5), flash: U(0), hm: U(null), carte: U(new THREE.Vector3(-2048, -2048, 4096)), aurore: U(0), tD: U(null), res: U(new THREE.Vector2(1, 1)), nf: U(new THREE.Vector2(0.1, 5200)) };
export const WORLD = `
uniform sampler2D uNoise,uShH; uniform highp sampler2DArray tA,tB; uniform float uTime,uCloud,uWet,uMood,uNight; uniform vec3 uTop,uHor,uSunC,uLightDir,uCarte;
float gAO=1.; float gLeaf=0.;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float cloudSh(vec2 p){ float n=texture2D(uNoise,p*.00085+uTime*.0011).r*.65+texture2D(uNoise,p*.0031+uTime*.0014).a*.35; return mix(1.,.38,smoothstep(.62-uCloud*.25,.8-uCloud*.22,n)); }
float sunVis(vec3 w){ float hs=texture2D(uShH,(w.xz-uCarte.xy)/uCarte.z).r; return smoothstep(hs-2.2,hs+2.2,w.y)*cloudSh(w.xz); }
vec3 skyGrad(vec3 r){ return mix(uHor,uTop,1.-exp(-max(r.y,0.)*4.2)); }
vec3 envSky(vec3 r,float ro){ vec3 g=uHor*vec3(.22,.21,.17); return mix(g,skyGrad(r),smoothstep(-.25-ro*.5,.12+ro*.5,r.y)); }
`;
// Bloc des lumières directionnelles : 0 = soleil/lune (cascade proche), 1 = cascade lointaine (sans lumière)
{
  const k = 'lights_fragment_begin', s = THREE.ShaderChunk[k], a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < 0) throw new Error('Version de Three.js inattendue');
  THREE.ShaderChunk[k] = s.slice(0, a) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && defined( FXLIT )
  { DirectionalLight dl=directionalLights[0]; getDirectionalLightInfo(dl,directLight); vec3 wP=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition; float sv=sunVis(wP);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    if(receiveShadow&&sv>.01){ vec2 q=abs(vDirectionalShadowCoord[0].xy-.5); float e=max(q.x,q.y),s0=1.,s1=1.; DirectionalLightShadow d0=directionalLightShadows[0],d1=directionalLightShadows[1];
      if(e<.49) s0=getShadow(directionalShadowMap[0],d0.shadowMapSize,d0.shadowIntensity,d0.shadowBias,d0.shadowRadius,vDirectionalShadowCoord[0]);
      if(e>.42){ s1=getShadow(directionalShadowMap[1],d1.shadowMapSize,d1.shadowIntensity,d1.shadowBias,d1.shadowRadius,vDirectionalShadowCoord[1]); vec2 r=abs(vDirectionalShadowCoord[1].xy-.5); s1=mix(s1,1.,smoothstep(.42,.49,max(r.x,r.y))); }
      sv*=mix(s0,s1,smoothstep(.42,.49,e)); }
  #endif
    directLight.color*=sv;
  #ifdef LEAF
    float ndl=dot(normal,directLight.direction); float bk=pow(saturate(dot(-geometryViewDir,directLight.direction)),5.)*1.1+.22*saturate(-ndl+.2);
    reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*RECIPROCAL_PI*(mix(saturate(ndl),saturate((ndl+.35)/1.35),gLeaf)+gLeaf*bk*vec3(1.25,1.3,.55));
  #else
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  #endif
  }
#endif
` + s.slice(b) + `
#ifdef FXLIT
  irradiance*=gAO;
  #ifdef RE_IndirectSpecular
    { vec3 rW=(vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz; radiance+=envSky(rW,material.roughness)*gAO; }
  #endif
#endif
`;
}
export const TRI = `
vec4 tri4(sampler2DArray t,vec3 p,vec3 n,float l){ vec3 a=pow(abs(n),vec3(5.)); a/=a.x+a.y+a.z; vec4 r=vec4(0.); if(a.x>.03) r+=texture(t,vec3(p.zy,l))*a.x; if(a.y>.03) r+=texture(t,vec3(p.xz,l))*a.y; if(a.z>.03) r+=texture(t,vec3(p.xy,l))*a.z; return r; }
vec4 triN(vec3 p,vec3 n,float l,out vec3 b){ vec3 a=pow(abs(n),vec3(5.)); a/=a.x+a.y+a.z; vec4 r=vec4(0.); b=vec3(0.); vec4 s; if(a.x>.03){ s=texture(tB,vec3(p.zy,l)); b+=vec3(0.,s.y*2.-1.,s.x*2.-1.)*a.x; r+=s*a.x; } if(a.y>.03){ s=texture(tB,vec3(p.xz,l)); b+=vec3(s.x*2.-1.,0.,s.y*2.-1.)*a.y; r+=s*a.y; } if(a.z>.03){ s=texture(tB,vec3(p.xy,l)); b+=vec3(s.x*2.-1.,s.y*2.-1.,0.)*a.z; r+=s*a.z; } return r; }
`;
// Branche les uniformes partagés et l'éclairage enrichi sur un matériau standard/lambert
export function fx(m, key, { vs = s => s, fs = s => s, uni = {}, def = {} } = {}) {
  m.defines = { ...(m.defines || {}), FXLIT: 1, ...def };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: shared.noise, uShH: shared.shH, tA: shared.tA, tB: shared.tB, uTime: shared.time, uCloud: shared.cloud, uWet: shared.wet, uMood: shared.mood, uNight: shared.night, uTop: shared.top, uHor: shared.hor, uSunC: shared.sunC, uLightDir: shared.lightDir, uCarte: shared.carte, uWind: shared.wind, uPl: shared.player }, uni);
    s.vertexShader = vs(s.vertexShader).replace('#include <common>', '#include <common>\nuniform float uTime,uWind; uniform vec3 uPl; uniform sampler2D uNoise;'); s.fragmentShader = fs(s.fragmentShader).replace('#include <common>', '#include <common>\n' + WORLD);
  }; m.customProgramCacheKey = () => key; return m;
}
// Objets transparents : passe séparée, test de profondeur doux dans le shader
export const SOFT = 'uniform highp sampler2D tD; uniform vec2 uRes,uNF; float softVis(float vz,float k){ float d=texture2D(tD,gl_FragCoord.xy/uRes).r; float z=uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d); return clamp((z-vz)/k,0.,1.); }\n';
export const softU = () => ({ tD: shared.tD, uRes: shared.res, uNF: shared.nf });
export function soft(o, order = 1) { o.traverse(q => { q.layers.set(1); q.renderOrder = order; }); return o; }

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, uniforms, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...o }));
const LIN = 'uniform vec2 uNF; float lin(float d){ return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d); }\n';
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export class Pipeline {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera }); this.scale = 1; this.q = null; this.gpu = 0; this.grade = { hurt: 0, slow: 0 }; renderer.autoClear = true; renderer.info.autoReset = false;
    const gl = renderer.getContext(); this.gl = gl; this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.pend = [];
    // Hauteur d'ombre du relief : en dessous, le soleil est caché par une montagne
    this.shRT = RT(1024, 1024, { format: THREE.RedFormat }); shared.shH.value = this.shRT.texture; shared.hm.value = baked.tex; shared.tA.value = texA; shared.tB.value = texB;
    // Bruit des nuages agrandi en bicubique : étiré sur le ciel, le bruit d'origine laissait voir sa grille
    const nS = RT(2048, 2048, { format: THREE.RGFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); shared.noiseS.value = nS.texture;
    const pN = pass('varying vec2 vUv; uniform sampler2D n; void main(){ vec2 p=vUv*512.-.5,i=floor(p),f=p-i; vec2 a=f*f,b=a*f; vec2 w0=(1.-3.*f+3.*a-b)/6.,w1=(4.-6.*a+3.*b)/6.,w2=(1.+3.*f+3.*a-3.*b)/6.,w3=b/6.; vec2 o=vec2(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ float wx=x==0?w0.x:x==1?w1.x:x==2?w2.x:w3.x, wy=y==0?w0.y:y==1?w1.y:y==2?w2.y:w3.y; o+=texelFetch(n,ivec2(mod(i+vec2(x,y)-1.,512.)),0).ra*wx*wy; } gl_FragColor=vec4(o,0.,1.); }', { n: shared.noise }); renderer.setRenderTarget(nS); pN.render(renderer); renderer.setRenderTarget(null);
    this.pSh = pass('varying vec2 vUv; uniform sampler2D hm; uniform vec3 L,uCarte; void main(){ vec2 d=normalize(L.xz); float tn=L.y/max(length(L.xz),.02); float m=-60.,t=14.; for(int i=0;i<44;i++){ m=max(m,texture2D(hm,vUv+d*t/uCarte.z).r-tn*t); t*=1.105; t+=3.; } gl_FragColor=vec4(m,0.,0.,1.); }', { hm: shared.hm, L: shared.lightDir, uCarte: shared.carte });
    const cu = this.cu = { nf: shared.nf, iP: U(new THREE.Matrix4()), P: U(new THREE.Matrix4()), camW: U(new THREE.Matrix4()), cam: U(new THREE.Vector3()) };
    // L'arme tenue en main (alpha nul) ne reçoit ni ne projette d'occlusion ; l'herbe toute proche est traitée comme le reste
    this.pAO = pass(`varying vec2 vUv; uniform highp sampler2D tD; uniform sampler2D tC; uniform mat4 iP,P; uniform vec2 px; ${LIN}
      // Calé au centre des pixels : la demi-résolution tombe sinon entre quatre pixels, et l'arrondi trace des lignes à l'écran
      vec2 sn(vec2 u){ vec2 R=vec2(textureSize(tD,0)); return (floor(u*R+.01)+.5)/R; }
      vec3 vp(vec2 u){ u=sn(u); float z=lin(texture2D(tD,u).r); vec4 q=iP*vec4(u*2.-1.,1.,1.); return q.xyz/-q.z*z; }
      void main(){ float d=texture2D(tD,vUv).r; vec3 p=vp(vUv); float z=-p.z; if(d>=1.||z>220.||(z<1.8&&texture2D(tC,vUv).a<.5)){ gl_FragColor=vec4(1.,z,0.,1.); return; }
        vec3 a=vp(vUv+vec2(px.x,0.))-p,b=p-vp(vUv-vec2(px.x,0.)),c=vp(vUv+vec2(0.,px.y))-p,e=p-vp(vUv-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
        float R=mix(.5,2.6,smoothstep(1.,40.,z)); float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float rs=min(R*P[1][1]*.5/z,.16),o=0.; float asp=P[0][0]/P[1][1];
        for(int i=0;i<12;i++){ float f=(float(i)+.6)/12.,t=float(i)*2.3999632+ph; vec2 u=vUv+vec2(cos(t)*asp,sin(t))*rs*f; if(z<1.8&&texture2D(tC,u).a<.5) continue; vec3 v=vp(u)-p; float l2=dot(v,v); o+=max(dot(v,n)-.012*z*.4-.004,0.)/(l2+.02*R)*(1.-smoothstep(R*R*.6,R*R*2.2,l2)); }
        gl_FragColor=vec4(pow(clamp(1.-o*R*.21,0.,1.),1.25),z,0.,1.); }`, { tD: shared.tD, tC: U(null), iP: cu.iP, P: cu.P, px: U(new THREE.Vector2()), uNF: shared.nf });
    const blur = d => pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture2D(t,vUv).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=texture2D(t,vUv+px*float(i)*vec2(${d})).rg; float k=exp(-abs(q.g-c.g)*6./(c.g*.12+.1)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: U(null), px: U(new THREE.Vector2()) });
    this.pB1 = blur('1.,0.'); this.pB2 = blur('0.,1.');
    this.pC = pass(`varying vec2 vUv; uniform sampler2D tC,tAO,hm; uniform highp sampler2D tD; uniform mat4 iP,P,camW; uniform vec3 cam; uniform float fd,li,mist,ssr,uRain; ${LIN} ${WORLD.replace('uniform highp sampler2DArray tA,tB;', '')}
      uniform vec3 uSun; mat3 iV3; vec3 toV(vec3 w){ return transpose(iV3)*(w-cam); }
      vec3 fogC(vec3 v){ float s=max(dot(v,uSun),0.); return uHor+uSunC*(pow(s,6.)*.13+pow(s,40.)*.2)*(1.-uRain*.8)*smoothstep(-.1,.08,uSun.y); }
      vec3 fogA(vec3 c,vec3 P0,float dist,vec3 v){ float f=1.-exp(-fd*fd*dist*dist); float h=exp(-max(P0.y,0.)*.028)*(1.-exp(-dist*.0035))*mist*(.55+.9*texture2D(uNoise,P0.xz*.0021+uTime*.002).r); return mix(c,fogC(v),clamp(1.-(1.-f)*(1.-h),0.,1.)); }
      void main(){ iV3=mat3(camW); vec4 q=iP*vec4(vUv*2.-1.,1.,1.); vec3 rv=q.xyz/-q.z; vec3 ray=iV3*rv; float rl=length(ray); vec3 V=ray/rl; float d=texture2D(tD,vUv).r; float z=lin(d); vec3 c=texture2D(tC,vUv).rgb; bool sky=d>=1.; vec3 Pw=cam+ray*z;
        if(!sky){ float ao=texture2D(tAO,vUv).r; c*=mix(vec3(.3,.27,.26)+vec3(.7,.73,.74)*ao,vec3(1.),smoothstep(120.,220.,z)); }
        float tw=ray.y<0.?-cam.y/ray.y:1e9; bool wat=cam.y>0.&&(tw<z||(sky&&tw<1e6)); float dist=z*rl;
        if(wat){ vec3 w=cam+ray*tw; float wd=tw*rl; float fw=1./(1.+wd*.012);
          vec2 g=vec2(0.); float a=.55; vec2 dr=vec2(1.,.35); float sc=.012; for(int i=0;i<4;i++){ g+=(texture2D(uNoise,w.xz*sc+dr*uTime*(.006+float(i)*.004)).gb-.5)*a*mix(1.,fw,float(i)*.33); dr=vec2(-dr.y,dr.x)*1.15+.13; sc*=2.35; a*=.8; } g*=.85+uRain*.8+uMood*.6; vec3 n=normalize(vec3(-g.x,1.,-g.y));
          float thick=sky?200.:(z-tw)*rl; vec2 ru=vUv+g*vec2(.055,.075)*min(thick*.35,1.)/(1.+wd*.02); float rz=lin(texture2D(tD,ru).r); if(rz<tw) { ru=vUv; rz=z; } float dep=max((rz-tw)*rl,0.); vec3 under=texture2D(tC,ru).rgb; if(texture2D(tD,ru).r>=1.) { dep=200.; }
          vec3 bp=cam+ray*rz; float vert=min(max(-bp.y,0.),40.); float day=clamp(li*.3,.03,1.05); float sv=sunVis(vec3(w.x,.5,w.z)); day*=mix(.35,1.,sv);
          vec3 ab=exp(-vec3(.42,.12,.095)*min(dep,60.)*.8); float ca=pow(max(0.,1.-abs(texture2D(uNoise,bp.xz*.12+uTime*.03).r-texture2D(uNoise,bp.xz*.12-uTime*.025+.4).a)*5.),3.)*exp(-vert*.5); under*=1.+ca*1.3*day;
          vec3 deep=mix(vec3(.004,.05,.075),vec3(.02,.19,.19),exp(-vert*.12))*day; vec3 body=under*ab+deep*(1.-ab);
          vec3 R=reflect(V,n); R.y=abs(R.y)+.01; vec3 rf=skyGrad(R);
          if(ssr>.5&&wd<900.){ vec3 o=toV(w),dv=normalize(transpose(iV3)*R); float st=.12+wd*.035,tt=st*ign(gl_FragCoord.xy)+.05; for(int i=0;i<18;i++){ vec3 s=o+dv*tt; if(s.z>-.1) break; vec4 cp=P*vec4(s,1.); vec2 u=cp.xy/cp.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break; float sd=texture2D(tD,u).r,sz=lin(sd); if(sd<1.&&sz<-s.z&&-s.z-sz<st*3.+tt*.25){ vec2 ed=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(1.),vec2(.88),u); rf=mix(rf,texture2D(tC,u).rgb,ed.x*ed.y); break; } tt+=st; st*=1.28; } }
          float F=.02+.98*pow(1.-max(dot(n,-V),0.),5.); c=mix(body,rf,F); vec3 hv=normalize(uLightDir-V); float nh=max(dot(n,hv),0.); c+=uSunC*li*sv*(pow(nh,900.)*7.+pow(nh,120.)*.12)*(1.-uRain*.9);
          float fn=texture2D(uNoise,w.xz*.06+uTime*.012).r*.6+texture2D(uNoise,w.xz*.21-uTime*.017).a*.55; float vb=vert+(fn-.5)*.5+sin(uTime*.8+w.x*.06+w.z*.05)*.16; float fo=smoothstep(.85,.0,vb)*smoothstep(.42,.72,fn+.22*smoothstep(.5,.0,vb)); float cr=smoothstep(.62,.9,length(g)*1.4)*smoothstep(.5,.75,fn)*.5; fo=max(fo,cr*fw)*(w.z<-4000.?.12:1.); c=mix(c,vec3(.82,.88,.92)*(day+.02),fo*.85);
          Pw=w; dist=wd; sky=false; }
        if(!sky) c=fogA(c,Pw,dist,V); gl_FragColor=vec4(min(c,vec3(60.)),1.); }`, { tC: U(null), tAO: U(null), tD: shared.tD, hm: shared.hm, ...cu, uNF: shared.nf, uNoise: shared.noise, uShH: shared.shH, uTime: shared.time, uCloud: shared.cloud, uWet: shared.wet, uMood: shared.mood, uNight: shared.night, uTop: shared.top, uHor: shared.hor, uSunC: shared.sunC, uLightDir: shared.lightDir, uCarte: shared.carte, uSun: shared.sunDir, uRain: shared.rain, li: shared.li, fd: U(0.0004), mist: U(0.3), ssr: U(1) });
    this.pR = pass(`varying vec2 vUv; uniform highp sampler2D tD; uniform sampler2D tC; uniform vec2 s; uniform float a; void main(){ vec2 d=(s-vUv)/26.; vec2 u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583)))); float w=1.; vec3 o=vec3(0.); for(int i=0;i<26;i++){ if(texture2D(tD,u).r>=1.) o+=min(texture2D(tC,u).rgb,vec3(3.))*w; u+=d; w*=.94; } float r=length((s-vUv)*vec2(1.7,1.)); gl_FragColor=vec4(o/26.*a*smoothstep(1.3,.0,r),1.); }`, { tD: shared.tD, tC: U(null), s: U(new THREE.Vector2()), a: U(1) });
    this.pF = pass(`varying vec2 vUv; uniform sampler2D t,tR; uniform vec2 px; uniform float mood,storm,hurt,slow,sh,time,ex,flash,night;
      vec3 aces(vec3 c){ c*=ex/.6; c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081; c=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      void main(){ vec2 k=vUv-.5; float r2=dot(k,k); float ca=(.0006+mood*.0014+hurt*.006+slow*.004)*r2*4.; vec3 c=texture2D(t,vUv).rgb; if(ca>.0005){ c.r=texture2D(t,vUv+k*ca).r; c.b=texture2D(t,vUv-k*ca).b; }
        vec3 n=texture2D(t,vUv+vec2(0.,px.y)).rgb,s=texture2D(t,vUv-vec2(0.,px.y)).rgb,e=texture2D(t,vUv+vec2(px.x,0.)).rgb,w=texture2D(t,vUv-vec2(px.x,0.)).rgb; vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w))); c=clamp(c+(c*4.-n-s-e-w)*sh,mn,mx);
        vec2 rp=.8/vec2(textureSize(tR,0)); c+=texture2D(tR,vUv).rgb*.28+(texture2D(tR,vUv+rp).rgb+texture2D(tR,vUv-rp).rgb+texture2D(tR,vUv+vec2(rp.x,-rp.y)).rgb+texture2D(tR,vUv+vec2(-rp.x,rp.y)).rgb)*.18; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.09-mood*.36-slow*.45); vec3 cm=mix(vec3(.36,.24,.52),vec3(1.16,.98,.86),smoothstep(0.,.75,l)); vec3 cs=mix(vec3(.55,.12,.16),vec3(1.2,.92,.8),smoothstep(0.,.8,l)); c=mix(c,c*mix(cm,cs,storm)*1.06,mood*.6);
        c=mix(c,c*c*(3.-2.*c),.12+mood*.25); c*=1.-r2*(.55+mood*.95+hurt*.6); c+=vec3(.35,.02,.02)*hurt*r2*2.2; c=pow(max(c,0.),vec3(1./2.2)); vec3 h3=fract(vec3(gl_FragCoord.xyx+fract(time*7.31)*vec3(91.7,47.3,91.7))*.1031); h3+=dot(h3,h3.yzx+33.33); float g=fract((h3.x+h3.y)*h3.z)-.5; gl_FragColor=vec4(c+g*(.014+mood*.014),1.); }`, { t: U(null), tR: U(null), px: U(new THREE.Vector2()), mood: shared.mood, storm: shared.storm, flash: shared.flash, night: shared.night, hurt: U(0), slow: U(0), sh: U(0.12), time: shared.time, ex: U(0.95) });
  }
  setSize(w, h, q) { // taille de sortie en pixels réels
    this.w = w; this.h = h; this.q = q; this.alloc();
  }
  alloc() {
    const { q } = this, f = this.scale === 1, w = f ? this.w : Math.round(this.w * this.scale / 2) * 2, h = f ? this.h : Math.round(this.h * this.scale / 2) * 2; this.rw = w; this.rh = h; for (const k of ['A', 'B', 'ao1', 'ao2', 'ray']) this[k]?.dispose(); this.depth?.dispose();
    this.depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.A = RT(w, h, { samples: q.aa, depthBuffer: true, depthTexture: this.depth }); this.B = RT(w, h); this.ao1 = RT(w / 2, h / 2, { format: THREE.RGFormat }); this.ao2 = RT(w / 2, h / 2, { format: THREE.RGFormat }); this.ray = RT(w / 6, h / 6); shared.tD.value = this.depth; shared.res.value.set(w, h);
    if (!this.bloom) this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.34, 0.6, 1.15); this.bloom.setSize(w / 2, h / 2);
  }
  render(full = true) {
    const { renderer: r, camera: c, scene, q } = this, u = this.cu; r.info.reset(); const p = this.w / this.rw;
    let query = null; if (this.tq && this.pend.length < 4) { query = this.gl.createQuery(); this.gl.beginQuery(this.tq.TIME_ELAPSED_EXT, query); }
    c.updateMatrixWorld(); shared.nf.value.set(c.near, c.far); u.iP.value.copy(c.projectionMatrixInverse); u.P.value.copy(c.projectionMatrix); u.camW.value.copy(c.matrixWorld); u.cam.value.setFromMatrixPosition(c.matrixWorld);
    this.f = (this.f || 0) + 1; if (this.f % 6 === 1 || shared.relief) { shared.relief = false; r.setRenderTarget(this.shRT); this.pSh.render(r); }
    c.layers.set(0); r.setRenderTarget(this.A); r.render(scene, c); r.shadowMap.autoUpdate = false;
    const run = (P, t, un = {}) => { for (const k in un) P.material.uniforms[k].value = un[k]; r.setRenderTarget(t); P.render(r); };
    if (q.ao) { this.pAO.material.uniforms.px.value.set(1 / this.rw, 1 / this.rh); run(this.pAO, this.ao1, { tC: this.A.texture }); for (const [P, a, b] of [[this.pB1, this.ao1, this.ao2], [this.pB2, this.ao2, this.ao1]]) { P.material.uniforms.px.value.set(2 / this.rw, 2 / this.rh); run(P, b, { t: a.texture }); } } else { r.setRenderTarget(this.ao1); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(0, 1); }
    run(this.pC, this.B, { tC: this.A.texture, tAO: this.ao1.texture, ssr: q.ssr });
    r.autoClear = false; c.layers.set(1); r.setRenderTarget(this.B); r.render(scene, c); c.layers.set(0);
    const s = this.sv ??= new THREE.Vector3(); s.copy(shared.sunDir.value).multiplyScalar(1000).add(c.position).project(c); const f = this.fw ??= new THREE.Vector3(); c.getWorldDirection(f); const vis = Math.max(0, f.dot(shared.sunDir.value)) * Math.max(0, Math.min(1, shared.sunDir.value.y * 8 + 0.6)) * (1 - shared.rain.value * 0.8);
    this.pR.material.uniforms.s.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); if (vis > 0.02) run(this.pR, this.ray, { tC: this.B.texture, a: vis * vis * (0.3 + shared.mood.value * 0.2) }); else { r.setRenderTarget(this.ray); r.setClearColor(0, 1); r.clear(); }
    if (q.bloom) this.bloom.render(r, null, this.B, 0, false); r.autoClear = true;
    this.pF.material.uniforms.px.value.set(1 / this.rw, 1 / this.rh); run(this.pF, null, { t: this.B.texture, tR: this.ray.texture, hurt: this.grade.hurt, slow: this.grade.slow, sh: 0.1 + (1 - this.scale) * 0.35 }); r.shadowMap.autoUpdate = true;
    if (query) { this.gl.endQuery(this.tq.TIME_ELAPSED_EXT); this.pend.push(query); }
    while (this.pend.length && this.gl.getQueryParameter(this.pend[0], this.gl.QUERY_RESULT_AVAILABLE)) { const o = this.pend.shift(), v = this.gl.getQueryParameter(o, this.gl.QUERY_RESULT) / 1e6; this.gl.deleteQuery(o); if (!this.gl.getParameter(this.tq.GPU_DISJOINT_EXT) && v > 0 && v < 500) { this.gpu = this.gpu ? this.gpu * 0.93 + v * 0.07 : v; this.last = v; } }
  }
  // Résolution dynamique : garde le temps GPU sous le budget de 60 i/s
  adapt(dt, on, floor = 0.6) {
    if (!on) { if (this.scale !== 1) { this.scale = 1; this.alloc(); } return; } this.cool = (this.cool ?? 2) - dt; if (this.cool > 0 || !this.gpu) return; const g = this.gpu, hi = 12.2; let s = this.scale; if (g > hi) s = Math.max(floor, s * Math.sqrt(hi * 0.9 / g)); else if (g < hi * 0.74 && s < 1) s = Math.min(1, s * Math.min(1.12, Math.sqrt(hi * 0.88 / g))); s = Math.round(s * 25) / 25; if (Math.abs(s - this.scale) > 0.03 || (s === 1 && this.scale < 1)) { this.scale = s; this.alloc(); this.gpu = 0; this.cool = 1.5; }
  }
}
