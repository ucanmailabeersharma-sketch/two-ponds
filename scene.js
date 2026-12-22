// The meadow, the water and the fish, drawn by one WebGL shader. Decoration only:
// the game works without it. Every fish shown swimming is the same in both ponds,
// so the picture never hints at which pond is better.
const FRAG = `precision highp float;
uniform vec2 res; uniform float time; uniform vec4 pond[2]; uniform vec4 ring[6]; uniform vec2 mouse;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
float shore(vec2 p,vec4 o,float id){vec2 d=(p-o.xy)/o.zw;float a=atan(d.y,d.x);
 float w=.055*sin(a*2.+id*2.4+.6)+.04*sin(a*3.-id*1.7)+.018*sin(a*7.+id*3.);
 return (length(d)-1.-w)*min(o.z,o.w);}
float fish(vec2 p,vec2 c,float ang,float s,float ph){p-=c;float ca=cos(ang),sa=sin(ang);
 p=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y)/s;p.y+=.13*sin(p.x*3.2+ph)*(1.-smoothstep(-1.,.9,p.x));
 float body=length(vec2(p.x*.92,p.y*(2.9+1.1*smoothstep(.2,-.9,p.x))))-.78;
 vec2 t=p-vec2(-1.02,0);float tail=max(abs(t.y)-(.07-t.x*.62),abs(t.x+.12)-.24);
 vec2 f=p-vec2(.18,0);float fin=length(vec2(f.x*2.+abs(f.y)*1.6,abs(f.y)-.28)*vec2(1.6,2.6))-.33;
 return min(min(body,tail),fin)*s;}
void main(){
 vec2 p=gl_FragCoord.xy/res.y;float px=1./res.y;float asp=res.x/res.y;
 float d0=shore(p,pond[0],0.),d1=shore(p,pond[1],1.);float d=min(d0,d1);
 vec4 o=d0<d1?pond[0]:pond[1];float id=d0<d1?0.:1.;
 // meadow: cool shade at the bottom, dawn light across the top right
 float g=fbm(p*vec2(9.,7.)),blade=fbm(vec2(p.x*90.+g*6.,p.y*26.));
 float lit=smoothstep(-.2,1.5,p.x/asp*.7+p.y);
 vec3 col=mix(vec3(.075,.175,.15),vec3(.33,.45,.27),lit*.85+.22*(g-.5));
 col*=.8+.42*blade;col=mix(col,vec3(.72,.62,.38),.16*lit*smoothstep(.5,.85,g));
 // small flowers, kept away from the water
 vec2 cell=floor(p*26.),fp=fract(p*26.)-.5;float h=hash(cell);
 if(h>.955&&d>.03){float r=length(fp-vec2(h*40.-floor(h*40.)-.5,hash(cell+3.)-.5)*.5);
  col=mix(col,mix(vec3(.93,.9,.84),vec3(.72,.63,.86),hash(cell+9.)),smoothstep(.11,.07,r));}
 // reeds and wet bank
 float edge=d+.012*(fbm(p*34.)-.5);
 col=mix(col,vec3(.10,.15,.11),.75*smoothstep(.045,.0,edge));
 col=mix(col,vec3(.55,.50,.36),smoothstep(.013,.008,edge)*.8);
 if(edge<.004){
  vec2 n=vec2(0);
  n+=.5*vec2(noise(p*15.+time*.25)-.5,noise(p*15.+40.-time*.22)-.5);
  n+=.35*vec2(noise(p*34.-time*.4)-.5,noise(p*34.+9.+time*.35)-.5);
  float crest=0.;
  for(int i=0;i<6;i++){float t=time-ring[i].z;if(t>0.&&t<3.5&&ring[i].w>0.){vec2 v=p-ring[i].xy;float l=length(v)+1e-4;
   float front=t*.17;float e=exp(-pow((l-front*.6)/(.02+front*.33),2.))*exp(-t*1.25)*ring[i].w;
   float w=sin(l*190.-t*24.)*e;n+=v/l*w*1.5;crest+=w*e;}}
  vec2 mv=p-mouse;float ml=length(mv);n+=mv/(ml+1e-3)*.35*sin(ml*120.-time*7.)*exp(-ml*16.);
  float deep=smoothstep(0.,-.42*min(o.z,o.w)*1.9,d);
  float sky=clamp((p.y-o.y)/o.w*.42+.5+(p.x-o.x)/o.z*.14+n.y*.26+n.x*.1,0.,1.);
  vec3 water=mix(vec3(.05,.27,.32),vec3(.27,.56,.58),smoothstep(0.,.5,sky));
  water=mix(water,vec3(.96,.72,.55),smoothstep(.45,1.05,sky)*.92);
  water=mix(water*1.05,water*.82,deep*.6);
  // koi under the surface
  for(int i=0;i<4;i++){float k=float(i);float a=time*(.10+.021*k)*(k>1.5?-1.:1.)+k*1.9+id*2.2;float rr=.30+.115*k;
   vec2 c=o.xy+o.zw*rr*vec2(cos(a),sin(a*1.0+.3*sin(a)));vec2 dir=o.zw*vec2(-sin(a),cos(a))*(k>1.5?-1.:1.);
   float s=.030+.006*mod(k*1.7,2.);vec2 q=p+n*.012;float an=atan(dir.y,dir.x);
   float sh=fish(q+vec2(-.012,.016),c,an,s,time*4.+k*2.);water=mix(water,water*.55,.55*smoothstep(.007,-.004,sh));
   float f=fish(q,c,an,s,time*4.+k*2.);
   vec3 fc=k<.5?vec3(.90,.39,.17):k<1.5?vec3(.95,.90,.82):k<2.5?vec3(.86,.44,.20):vec3(.20,.25,.27);
   if(k>.5&&k<1.5)fc=mix(fc,vec3(.88,.36,.16),smoothstep(.45,.6,noise((q-c)*70.+k*9.)));
   water=mix(water,mix(fc,water,.24),smoothstep(px,-px,f));}
  // lily pads
  for(int i=0;i<5;i++){float k=float(i);float a=k*1.13+id*2.1+.5;float rr=.70+.13*sin(k*5.+id);
   vec2 c=o.xy+o.zw*rr*vec2(cos(a),sin(a))+.002*vec2(sin(time*.5+k),cos(time*.4+k));vec2 v=p-c;float r=.018+.009*fract(k*.37+id*.5);
   float an=atan(v.y,v.x)-k*2.;an=atan(sin(an),cos(an));float pad=max(length(v)-r,(.20-abs(an))*length(v));
   water=mix(water,water*.6,.5*smoothstep(.006,-.002,length(v+vec2(-.004,.006))-r));
   vec3 pc=mix(vec3(.20,.42,.25),vec3(.45,.60,.33),.5+.5*sin(an*9.)*.35+v.y/r*.35);
   water=mix(water,pc,smoothstep(px,-px,pad));
   if(k<1.5){vec2 b=v-vec2(.004,.004);float ba=atan(b.y,b.x);float pet=length(b)-r*(.34+.16*cos(ba*7.));
    water=mix(water,mix(vec3(.98,.86,.88),vec3(.93,.60,.68),length(b)/r*1.6),smoothstep(px,-px,pet));
    water=mix(water,vec3(.97,.78,.32),smoothstep(px,-px,length(b)-r*.12));}}
  water+=.35*max(crest,0.);water+=.10*smoothstep(.36,.5,abs(n.x+n.y));
  water*=1.-.35*smoothstep(-.02,.0,d);
  col=mix(col,water,smoothstep(.004,-.001,edge));}
 vec2 u=gl_FragCoord.xy/res-.5;col*=1.-.42*dot(u,u);
 gl_FragColor=vec4(col,1.);}`;

export function layout(w, h) {
  // Pond centers and radii in units of screen height, measured from bottom left.
  const a = w / h, rx = Math.min(a * 0.215, 0.44), ry = Math.min(0.31, rx * 1.7);
  const y = a < 0.8 ? 0.5 : 0.55, dx = Math.min(a * 0.25, 0.5);
  return [[a / 2 - dx, y, rx, ry], [a / 2 + dx, y + 0.012, rx, ry]];
}

export function startScene(canvas, still) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { document.body.classList.add('no-webgl'); return { ring() {}, sleep() {} }; }
  const make = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n);
  const at = { res: u('res'), time: u('time'), pond: u('pond'), ring: u('ring'), mouse: u('mouse') };
  const rings = new Float32Array(24); let next = 0, mouse = [-9, -9], asleep = false, queued = false;
  const t0 = performance.now(), now = () => 20 + (performance.now() - t0) / 1000;
  const size = () => {
    const s = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.9e6 / (canvas.clientWidth * canvas.clientHeight || 1)));
    canvas.width = Math.round(canvas.clientWidth * s); canvas.height = Math.round(canvas.clientHeight * s);
    gl.viewport(0, 0, canvas.width, canvas.height); draw();
  };
  const paint = () => {
    gl.uniform2f(at.res, canvas.width, canvas.height); gl.uniform1f(at.time, still ? 20 : now());
    gl.uniform4fv(at.pond, layout(canvas.width, canvas.height).flat()); gl.uniform4fv(at.ring, rings);
    gl.uniform2f(at.mouse, ...mouse); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  function draw() {
    if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; if (asleep) return; paint(); if (!still && !document.hidden) draw(); });
  }
  addEventListener('resize', size); document.addEventListener('visibilitychange', draw);
  if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = [e.clientX / innerHeight, 1 - e.clientY / innerHeight]; });
  canvas.addEventListener('webglcontextlost', () => document.body.classList.add('no-webgl'));
  size();
  return {
    ring(x, y, strength) { rings.set([x / innerHeight, 1 - y / innerHeight, now(), strength], next * 4); next = (next + 1) % 6; draw(); },
    sleep(v) { asleep = v; if (!v) draw(); },
  };
}
