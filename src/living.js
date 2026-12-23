/* Gently animates a still picture: trees sway, water ripples, grass moves in the wind.
   Each scene supplies GLSL that bends the lookup position `q` (in picture pixels) and may tint `col`. */
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || location.search.includes('still');
const HEAD = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec2 S;uniform float t,m,r,o;
float wind(float x,float f){return sin(t*.55+x*f)+.35*sin(t*.93+x*f*2.6);}
// k: 0 at the trunk .. 1 at the top
vec2 sway(vec2 p,float k,float f,float a){k=clamp(k,0.,1.);return vec2(pow(k,1.25)*a*wind(p.x,f)+min(k*4.,1.)*a*.11*sin(p.x*.11+p.y*.07+t*1.3),min(k*4.,1.)*a*.09*sin(p.x*.09-p.y*.05+t*1.1));}
// d: px below the waterline, h: water height
vec2 ripple(vec2 p,float d,float h,float a){float z=d/h,g=smoothstep(0.,h*.22,d)*(.4+z);
  float w=sin(d*.30/(.5+z)-t*.75)+.6*sin(d*.17+p.x*.006+t*.5)+.35*sin(p.x*.02-t*.35);
  return g*a*vec2(5.5*w+3.*wind(p.x,.0035),2.6*sin(p.x*.013+p.y*.03+t*.7));}
float glint(vec2 p,float d,float h){float z=d/h,u=d/(.25+z);
  float g=sin(u*.62-t*1.1+2.*sin(p.x*.006+t*.3))*sin(p.x*.021/(.4+z)+t*.45+u*.4)*sin(p.x*.009-t*.25+u*.13);return smoothstep(.2,.9,g)*smoothstep(0.,.12,z);}
float box(float a,float b,float e,float x){return smoothstep(a-e,a+e,x)*(1.-smoothstep(b-e,b+e,x));}
`;
const SCENES = {
  // 2576 x 769, waterline 448
  hero: { size: [2576, 769], body: `float y=v.y*r,x=v.x*2576.;const float W=448.;
    x=x<1060.+o?x*1060./(1060.+o):x<2020.+o?x-o:2020.+(x-2020.-o)*556./(556.-o); // move the grove right by o
    if(y>W)y=W+(y-W)*(769.-W)/(r-W);                                             // shallower water on short windows
    vec2 q=vec2(x,y);
    if(y<W)q+=m*sway(q,(mix(298.,385.,smoothstep(1370.,1430.,x))-y)/300.,.0035,8.);
    else{q+=m*ripple(q,y-W,321.,.85);q.y=clamp(q.y,W,767.);}
    vec4 col=texture2D(s,q/S);
    if(y>W)col.rgb+=m*glint(vec2(x,y),y-W,321.)*vec3(.035,.045,.05);` },
  // the island photo: curved shore, modern house stays still, and so do the mosaic tiles on its edge
  island: { size: [1138, 1173], body: `vec2 q=v*S;float x=q.x,y=q.y;
    float W=mix(738.,789.,box(82.,1066.,16.,x)),keep=min(1.,max(smoothstep(48.,110.,x),1.-smoothstep(440.,520.,y)))*(1.-smoothstep(1085.,1130.,y)*(1.-smoothstep(620.,680.,x)));
    if(y<W){float b=mix(735.,560.,box(315.,722.,38.,x));q+=m*keep*sway(q,(b-y)/320.,.006,7.);}
    else{q+=m*keep*ripple(q,y-W,385.,.8);q.y=max(q.y,W);}
    vec4 col=texture2D(s,q/S);
    if(y>W)col.rgb+=m*keep*glint(vec2(x,y),y-W,385.)*vec3(.05,.06,.065);` },
  // the grove in the closing card
  soft: { size: [1181, 613], body: `vec2 q=v*S;float x=q.x,y=q.y;const float W=384.;
    float keep=(1.-smoothstep(555.,582.,y))*(1.-smoothstep(1070.,1110.,x));
    if(y<W){float b=mix(345.,258.,box(250.,480.,30.,x));q+=m*sway(q,(b-y)/260.,.007,5.5);}
    else{float boat=smoothstep(.75,1.3,length((q-vec2(267.,435.))/vec2(80.,48.)));q+=m*keep*boat*ripple(q,y-W,229.,.7);q.y=max(q.y,W);}
    vec4 col=texture2D(s,q/S);` },
  // the footer meadow (reference px)
  field: { size: [1061, 213], body: `vec2 q=v*S;float x=q.x,y=q.y,z=clamp((y-28.)/185.,0.,1.);
    float dog=smoothstep(.8,1.35,length((q-vec2(561.,131.))/vec2(36.,30.)));
    float gust=sin(t*.8+x*.012-z*5.)+.5*sin(t*1.35+x*.03+z*9.);
    q.x+=m*dog*z*(1.5*gust+.5*sin(t*2.1+x*.35+y*.5));
    q.y+=m*dog*z*.5*sin(t*1.7+x*.22-y*.3);
    q.y=min(q.y,212.);
    vec4 col=texture2D(s,q/S);
    col.rgb*=1.+m*smoothstep(0.,.25,z)*.07*sin(t*.6+x*.009-z*4.);` },
};

export function living(img, kind, opt = {}) {
  if (!img) return;
  if (!img.complete || !img.naturalWidth) return img.addEventListener('load', () => living(img, kind, opt), { once: true });
  const { size: [w, h], body } = SCENES[kind];
  const cv = document.createElement('canvas'); cv.className = 'live'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { premultipliedAlpha: true }); if (!gl) return;
  const p = gl.createProgram();
  const add = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(kind, gl.getShaderInfoLog(o)); gl.attachShader(p, o); };
  add(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}');
  add(gl.FRAGMENT_SHADER, HEAD + 'void main(){' + body + 'gl_FragColor=col;}');
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  const U = n => gl.getUniformLocation(p, n), T = U('t'), R = U('r'), O = U('o');
  gl.uniform1f(U('m'), still ? 0 : 1); gl.uniform2f(U('S'), w, h);
  const draw = () => { gl.uniform1f(T, still ? 0 : performance.now() / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  img.after(cv);
  const size = () => {
    if (!cv.clientWidth) return;
    const k = Math.min(devicePixelRatio || 1, 2, 2688 / cv.clientWidth);
    cv.width = cv.clientWidth * k; cv.height = cv.clientHeight * k; gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(O, opt.shift?.() ?? 0); gl.uniform1f(R, cv.clientHeight / cv.clientWidth * w); draw();
  };
  new ResizeObserver(size).observe(cv); size(); img.classList.add('lit');
  cv.addEventListener('webglcontextlost', () => { cv.remove(); img.classList.remove('lit'); });
  if (still) return;
  let on = false; const loop = () => { if (on) { draw(); requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) loop(); }).observe(cv);
}
