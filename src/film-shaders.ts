// Vertex shader: each particle blends between four target shapes (name, sphere, knot, wave)
// by scroll stage, bursts outward mid-transition, drifts, and is pushed away by the cursor.
export const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec3 aA; in vec3 aB; in vec3 aC; in vec3 aD; in vec4 aS;
uniform float uT, uP, uAsp, uSize, uDpr, uIn, uAl; uniform vec2 uM;
out vec4 vC;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main(){
  float s = clamp(uP, 0., 2.9999); float k = floor(s); float f = s - k;
  float st = clamp((f - aS.x*.35)/.65, 0., 1.); float e = st*st*(3. - 2.*st);
  vec3 D = aD; D.y += .10*sin(D.x*5. + uT*1.1)*cos(D.z*4. + uT*.7);
  vec3 P0 = k < .5 ? aA : (k < 1.5 ? aB : aC);
  vec3 P1 = k < .5 ? aB : (k < 1.5 ? aC : D);
  vec3 p = mix(P0, P1, e);
  float burst = sin(e*3.14159);
  vec3 j = aS.yzw - .5;
  p += j*burst*.9;
  float fl = .010 + burst*.05;
  p += vec3(sin(uT*.7 + aS.y*40. + p.y*3.), cos(uT*.6 + aS.z*40. + p.x*3.), sin(uT*.5 + aS.w*40. + p.z*3.))*fl;
  float ii = clamp((uIn - aS.x*.45)/.55, 0., 1.); ii = 1. - pow(1. - ii, 3.);
  p = mix(j*vec3(5., 3., 3.), p, ii);
  float w3 = k < .5 ? e : 1.;
  p.xz = rot(w3*(uP*1.6 + sin(uT*.25)*.35))*p.xz;
  p.yz = rot(w3*.35)*p.yz;
  float z = 3.2/(3.2 - p.z);
  vec2 q = p.xy*z;
  vec2 d = q - uM; float m = exp(-dot(d, d)*16.);
  q += normalize(d + 1e-5)*m*.13;
  gl_Position = vec4(q.x/uAsp, q.y, 0., 1.);
  gl_PointSize = uSize*uDpr*z*(.55 + aS.w*.9);
  vec3 c = .55 + .45*cos(6.2831*(vec3(0., .33, .67) + aS.x*.2 + p.y*.25 + uT*.02));
  vC = vec4(mix(vec3(1.), c, .45), uAl*(.45 + .55*aS.y)*(.7 + .3*z)*ii);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){
  vec2 c = gl_PointCoord - .5; float r = dot(c, c)*4.;
  if (r > 1.) discard;
  o = vec4(vC.rgb, vC.a*exp(-r*3.5)*(1. - r));
}`;
