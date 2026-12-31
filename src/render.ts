import { program } from "./sim";
// Draws a grown crystal as lit ice. First the sites become smooth fields on the picture, then light is added.

const FIELDS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S, G, R; uniform vec2 px; uniform float view, until, held, melt, far; uniform int plot; uniform vec2 pan; uniform float turn; out vec4 o;
const float H = 0.8660254;
void main(){
  vec2 P = ((gl_FragCoord.xy - .5 * px) / min(px.x, px.y) * 2. - pan) * view;
  P = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * P;
  float reach = min(until, max(far, plot < 0 ? 0. : texelFetch(R, ivec2(plot, 0), 0).r)) + 4.; // a crystal that grows has its tip on the GPU
  float r = length(P); if (r > reach) { o = vec4(0.); return; } // open sky
  float a = abs(atan(P.y, P.x)); a = mod(a, 1.04719755); a = min(a, 1.04719755 - a);
  P = r * vec2(cos(a), sin(a));
  vec2 q = vec2(P.x + P.y / H * .5, P.y / H); ivec2 b = ivec2(floor(q)), lim = textureSize(S, 0) - 1;
  float w = 0., m = 0., mass = 0., when = 0., all = 0., old = 0.;
  for (int j = -2; j <= 3; j++) for (int i = -2; i <= 3; i++) {
    ivec2 s = b + ivec2(i, j); vec2 d = vec2(float(s.x) - float(s.y) * .5, float(s.y) * H) - P; float g = exp(-dot(d, d) * 1.15), v = exp(-dot(d, d) * .32);
    if (s.y < 0) s = ivec2(s.x - s.y, -s.y);
    if (2 * s.y > s.x) s.y = s.x - s.y;
    vec4 t = texelFetch(S, clamp(s, ivec2(0), lim), 0);
    w += g; bool on = t.a > 0. && t.a <= until;
    if (!on && melt > 0.) { // ice of the crystal before the last change: some of it stays, the rest melts back
      vec4 u = texelFetch(G, clamp(s, ivec2(0), lim), 0);
      if (u.a > 0. && u.a <= min(held, until)) { t = u; on = true; } else if (u.a > held && u.a <= melt) { t = u; on = true; old += g; }
    }
    if (on) { m += g; mass += g * min(t.b, 2.2); when += v * t.a; all += v; }
  }
  o = vec4(m / w, mass / w, when / max(all, 1e-4), old / max(m, 1e-4));
}`;

// One crystal on the whole window has its blurs on its own grid of sites, not on blocks of the screen. So nothing in it moves when it is dragged, and it stays sharp close up.
// BAKE: each site as it shows now (ice, thickness, moment, melts). SOFT: that, blurred over 1.6, 2.2 and 3.1 sites, and its thickness. HALO: over 6 sites.
const FOLD = `
ivec2 fold(ivec2 s){ for (int i = 0; i < 6; i++) { if (s.y < 0) s = ivec2(s.x - s.y, -s.y); if (2 * s.y > s.x) s.y = s.x - s.y; else if (s.y >= 0) break; } return s; }`;
const BAKE = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D S, G; uniform float until, held, melt; out vec4 o;
void main(){
  ivec2 s = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(S, s, 0); float old = 0.; bool on = t.a > 0. && t.a <= until;
  if (!on && melt > 0.) { vec4 u = texelFetch(G, s, 0); if (u.a > 0. && u.a <= min(held, until)) { t = u; on = true; } else if (u.a > held && u.a <= melt) { t = u; on = true; old = 1.; } }
  o = on ? vec4(1., min(t.b, 2.2), t.a, old) : vec4(0.);
}`;
const SOFT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D S; uniform float far; out vec4 o;${FOLD}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), lim = textureSize(S, 0) - 1; o = vec4(1., 1., 1., 0.); if (float(c.x) > far + 10. || 2 * c.y > c.x + 6) return; vec4 w = vec4(0.);
  for (int j = -8; j <= 8; j++) for (int i = max(-8, j - 8); i <= min(8, j + 8); i++) {
    float d = float(i * i - i * j + j * j); vec4 g = exp(-d * vec4(.2054, .1033, .0517, .1033)); w += g;
    vec2 t = texelFetch(S, clamp(fold(c + ivec2(i, j)), ivec2(0), lim), 0).rg; o += g * vec4(t.r, t.r, t.r, t.g);
  }
  o /= w; o.rgb = 1. - o.rgb; // kept as what is missing: a half float is finer near 0
}`;
const HALO = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D S; uniform float far; out vec4 o;${FOLD}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), lim = textureSize(S, 0) - 1; o = vec4(0.); if (float(c.x) > far + 26. || 2 * c.y > c.x + 6) return; float w = 0., m = 0.;
  for (int j = -4; j <= 4; j++) for (int i = max(-4, j - 4); i <= min(4, j + 4); i++) { float g = exp(-float(i * i - i * j + j * j) * .1552); w += g; m += g * (1. - texelFetch(S, clamp(fold(c + 3 * ivec2(i, j)), ivec2(0), lim), 0).b); }
  o = vec4(m / w);
}`;
const NEAR = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S, G, L, R; uniform vec2 px, pan; uniform float view, far, turn; uniform int plot;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 soft; layout(location = 2) out vec2 past;
const float H = 0.8660254;
ivec2 fold(ivec2 s){ if (s.y < 0) s = ivec2(s.x - s.y, -s.y); if (2 * s.y > s.x) s.y = s.x - s.y; return s; }
void main(){
  o = vec4(0.); soft = vec4(1., 1., 1., 0.); past = vec2(0.);
  vec2 P = ((gl_FragCoord.xy - .5 * px) / min(px.x, px.y) * 2. - pan) * view; P = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * P;
  float r = length(P); if (r > max(far, plot < 0 ? 0. : texelFetch(R, ivec2(plot, 0), 0).r) + 20.) return; // open sky
  float a = abs(atan(P.y, P.x)); a = mod(a, 1.04719755); a = min(a, 1.04719755 - a); P = r * vec2(cos(a), sin(a));
  vec2 q = vec2(P.x + P.y / H * .5, P.y / H); ivec2 b = ivec2(floor(q)), lim = textureSize(S, 0) - 1;
  float halo = textureLod(L, (q + .5) / vec2(lim + 1), 0.).r; soft.a = halo; if (halo < .0005) return;
  float w = 0., n = 0., m = 0., mass = 0., fine = 0., f = 0., when = 0., all = 0., old = 0.; vec4 near = vec4(0.);
  for (int j = -2; j <= 3; j++) for (int i = -2; i <= 3; i++) {
    ivec2 s = b + ivec2(i, j); vec2 d = vec2(float(s.x) - float(s.y) * .5, float(s.y) * H) - P; float D = dot(d, d); if (D > 6.7) continue; // the reach that these sites cover on every side
    s = clamp(fold(s), ivec2(0), lim); vec4 t = texelFetch(S, s, 0); float k = 1. - D / 6.7, g = exp(-D * 1.15) * k, h = exp(-D * .4) * k; k *= k * exp(-D * .1);
    w += g; f += h; m += g * t.r; mass += g * t.g; fine += h * t.g; when += k * t.b; all += k * t.r; old += g * t.a;
    if (D < 3.) { float e = 1. - D / 3.; e *= e; n += e; near += e * texelFetch(G, s, 0); }
  }
  near /= n; o = vec4(m / w, mass / w, fine / f, near.a); soft.rgb = near.rgb; past = vec2(when / max(all, 1e-4), old / max(m, 1e-4));
}`;

const LIT = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D F, B, T; uniform vec2 px, sun, pan; uniform vec3 spot_; uniform float view, ring, clear, depth, pure; uniform bool glass;
uniform float size, q[24]; uniform vec3 sky0, sky1, ice0, ice1, ice2, edge; out vec4 o;
float site;
#ifdef CLOSE
#define WHEN(p) textureLod(T, (p) / px, 0.).r
#define FINE(p, l) textureLod(F, (p) / px, 0.).b
#define BROAD(p, l) textureLod(F, (p) / px, 0.).a
#define THICK(p) textureLod(F, (p) / px, 0.).g
vec4 field(vec2 p){ return vec4(textureLod(F, p / px, 0.).rg, textureLod(T, p / px, 0.).rg); }
float wide(vec2 p, float l){ vec4 t = textureLod(B, p / px, 0.); l -= log2(site * 2.2); return l < .25 ? 1. - t.r : l < .75 ? 1. - t.g : l < 1.5 ? 1. - t.b : t.a; }
#else
#define WHEN(p) textureLod(F, (p) / px, 0.).b
#define FINE(p, l) textureLod(F, (p) / px, max(0., l - .7)).g
#define BROAD(p, l) textureLod(F, (p) / px, l + 1.).g
#define THICK(p) textureLod(F, (p) / px, 1.).g
vec4 field(vec2 p){ return textureLod(F, p / px, 0.); }
float wide(vec2 p, float l){ // a soft read of a small copy, without squares
  vec2 u = p / px, e = exp2(l) * .5 / px;
  return .25 * (textureLod(F, u + e * vec2(1, 1), l).r + textureLod(F, u + e * vec2(-1, 1), l).r + textureLod(F, u + e * vec2(1, -1), l).r + textureLod(F, u + e * vec2(-1, -1), l).r);
}
#endif
float hash(float x){ return fract(sin(x * 12.9898) * 43758.5453); }
float bump(float x){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }
float level(float now){ float u = clamp(now / size, 0., 1.) * 23.; int i = min(22, int(u)); return mix(q[i], q[i + 1], u - float(i)); }
// Each band of ice remembers the air that it froze in, so a change of weather leaves a step.
float bands(float now){ return .2 * smoothstep(.6, .68, bump(now * .13 + 3.)) - 1.2 * level(now); }
float height(vec2 p, float l){ vec4 t = field(p); float in_ = smoothstep(.3, .8, t.r); return in_ * .3 + 1.5 * FINE(p, l) - .55 * BROAD(p, l) + in_ * (bands(t.b) * .55 + .3 * (1. - smoothstep(4., 9., t.b)) + .14 * smoothstep(12., 14., t.b)) + 1.3 * wide(p, l) + 1.1 * wide(p, l + 1.); }
vec2 way(vec2 p, float k){ vec2 w = vec2(WHEN(p + vec2(k, 0.)) - WHEN(p - vec2(k, 0.)), WHEN(p + vec2(0., k)) - WHEN(p - vec2(0., k))); return w / max(length(w), .4); }
float spot(vec2 u){ vec2 i = floor(u), f = u - i; f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1, 0), vec2(12.9898, 78.233)), dot(i + vec2(0, 1), vec2(12.9898, 78.233)), dot(i + 1., vec2(12.9898, 78.233)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float hair(float v, float at, float wide){ return 1. - smoothstep(wide * .5, wide * .5 + 1., abs(v - at) / max(fwidth(v), 1e-4)); }
// The lamp behind the slide: a soft pool on the sky.
vec3 lamp(vec2 c){ vec2 u = c - vec2(-.12, .16); return mix(sky0, sky1, min(1., smoothstep(-1.2, 1.2, dot(c, normalize(vec2(.35, 1.)))) + .16 * exp(-dot(u, u) * 2.))); }
// Light from below, on black, as Bentley had it. Flat ice is bright. It is dark only where a face bends the light away.
vec3 lantern(vec2 p, vec4 t, float l){
  float k = max(1.5, site * 1.4), w = max(1., site * .7), dark = 0.; vec2 mid = .5 * px + pan * .5 * min(px.x, px.y); // frost and grain stay on the ice when it moves
  vec2 a = way(p + vec2(k, 0.), k), b = way(p - vec2(k, 0.), k), c = way(p + vec2(0., k), k), d = way(p - vec2(0., k), k);
  float solid = smoothstep(.75, 1., t.r), deep = wide(p, l + 1.);
  dark = mix(.25, 1., smoothstep(.74, .92, deep)) * solid * smoothstep(.05, .32, 1. - min(dot(a, b), dot(c, d))) * smoothstep(.8, .95, wide(p, l + .5)); // ribs, where two faces meet
  for (int i = 0; i < 23; i++) dark = max(dark, .9 * smoothstep(.12, .3, abs(q[i + 1] - q[i])) * hair(t.b, (float(i) + .5) / 23. * size, w)); // the air changed here
  dark *= smoothstep(6., 24., t.b); // ribs fade before the seed
  dark = max(dark, .8 * hair(t.b, 7., w)); dark = max(dark, .6 * hair(t.b, 15., w)); // the first small prism
  dark = max(dark, .75 * smoothstep(.6, .8, deep) * hair(deep, .84, w)); // the inner side of a bevel
  vec2 g = vec2(THICK(p + vec2(w, 0.)) - THICK(p - vec2(w, 0.)), THICK(p + vec2(0., w)) - THICK(p - vec2(0., w)));
  dark = max(dark, .42 * smoothstep(.16, .6, length(g)) * solid);
  float grain = hash(dot(floor((p - mid) / max(1., site * .5)), vec2(.7123, 1.317))), v = .98 + .1 * (grain - .5) * (1. - pure);
  // Real ice is uneven: frost, and light that is not the same from side to side. This does not repeat from arm to arm.
  vec2 s = (p - mid) / site; float own = 7. * (q[3] + 2. * q[9] + 3. * q[14] + 5. * q[20]), frost = .4 * spot(s * .04 + own) + .3 * spot(s * .15 + own) + .3 * spot(s * .5); v -= .15 * smoothstep(.25, .85, frost) * solid * (1. - pure); v += .1 * dot(s, vec2(-.6, .8)) / size * (1. - pure);
  dark *= mix(.7 + .6 * spot(s * .2 + 11.), 1., pure);
  v = mix(v, .07, dark); v = mix(v, 1.04, (1. - smoothstep(.7, .97, t.r)) * (.45 + .55 * spot(s * .08 + 21.)));
  return mix(vec3(.9, .94, 1.04), vec3(.985, .99, 1.), smoothstep(.4, .95, v)) * v;
}
void main(){
  vec2 p = gl_FragCoord.xy, c = spot_.xy + (p - .5 * px) / max(px.x, px.y) * 2. * spot_.z;
  site = min(px.x, px.y) * .5 / view;
  vec4 t = field(p);
  float soft = max(fwidth(t.r), .02), ice = smoothstep(.5 - soft, .5 + soft, t.r), l = log2(site * 2.2), e = max(1., site * .55);
  if (t.r < .002 && !CUT) { // open sky, with the soft shadow of the ice
    vec3 sky = lamp(c) * (1. - .064 * dot(c, c)); sky *= 1. - .09 * clamp(wide(p, l + 2.) * .8, 0., 1.);
    o = vec4(sky + (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255., 1.); return;
  }
  vec2 g = vec2(height(p + vec2(e, 0.), l) - height(p - vec2(e, 0.), l), height(p + vec2(0., e), l) - height(p - vec2(0., e), l));
  // A facet leans the way it grew.
  float rk = max(1., site * .9), rib = smoothstep(.05, .32, 1. - min(dot(way(p + vec2(rk, 0.), rk), way(p - vec2(rk, 0.), rk)), dot(way(p + vec2(0., rk), rk), way(p - vec2(0., rk), rk)))) * smoothstep(.85, .98, wide(p, l + .5));
  float k = max(2., site * 1.6); vec2 lean = vec2(WHEN(p + vec2(k, 0.)) - WHEN(p - vec2(k, 0.)), WHEN(p + vec2(0., k)) - WHEN(p - vec2(0., k)));
  lean = lean / max(length(lean), 1.) * smoothstep(.55, .95, t.r);
  vec3 n = normalize(vec3(-g * depth + lean * .32, 1.));
  vec3 back = lamp(c);
  back *= 1. - .16 * dot(c, c) * .4;
  // Color comes from where a face sends the light, as with a colored disc under a microscope.
  float d = dot(n.xy, sun), side = dot(n.xy, vec2(-sun.y, sun.x));
  vec3 body = mix(ice1, d > 0. ? ice2 : ice0, smoothstep(0., 1.05, abs(d)));
  body = mix(body, mix(ice0, ice2, .5 + .5 * side), .25 * smoothstep(.1, .8, abs(side)));
  float thick = smoothstep(.1, 1.3, t.g);
  float line = height(p, l) - .25 * (height(p + vec2(e, e) * 1.6, l) + height(p + vec2(-e, e) * 1.6, l) + height(p + vec2(e, -e) * 1.6, l) + height(p + vec2(-e, -e) * 1.6, l));
  body = mix(body, ice2, clamp(line * 2.2, 0., .8)); body = mix(body, edge, clamp(-line * 2., 0., .6) * smoothstep(.5, 1.6, site));
  // Clear ice shows the lamp, moved by the slope of its face. The steepest faces send the light past the eye, and go dark.
  float tilt = length(n.xy);
  vec3 seen = lamp(c - n.xy * (.7 + 1.3 * thick)) * 1.08, through = mix(seen, body, min(1., clear * 1.05 + .22 * thick + .5 * smoothstep(.08, .45, tilt)));
  float near = smoothstep(.5, 1.6, site); // from far away the dark edges would cover all of a thin arm
  through = mix(through, ice2, .6 * (1. - near) * (1. - smoothstep(.55, .95, wide(p, l + 2.)))); through = mix(through, edge, near * .4 * smoothstep(.6, .95, tilt)); through = mix(through, ice2, .5 * rib);
  float spec = pow(max(dot(n, normalize(vec3(sun * .75, 1.))), 0.), 42.);
  through += spec * 1.1 * max(vec3(0.), 1. - through) * smoothstep(.05, .35, length(n.xy));
  float rim = 1. - smoothstep(.5, .92, t.r);
  through += ice2 * rim * max(d + .25, 0.) * .3; through = mix(through, edge, near * rim * (.3 + .3 * smoothstep(.1, -.4, d)));
  if (glass) through = lantern(p, t, l);
  float halo = wide(p, l + 2.);
  if (pure > 0.) { // an illustration: soft even tones, and shade laid down in pencil strokes that follow each face
    vec2 s = (p - .5 * px - pan * .5 * min(px.x, px.y)) / site, f = way(p, max(2., site * 2.5)); float turn = floor(atan(f.y, f.x) / 1.0471976 + .5) * 1.0471976 + .22; // the strokes and the paper stay with the ice
    vec2 u = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * s, v = mat2(.82, -.57, .57, .82) * u;
    float close = smoothstep(2.5, 7., site), tooth = mix(spot(s * 1.3), spot(s * 3.), close);
    float marks = mix(.6 * spot(u * vec2(1.5, .09)) + .4 * spot(u * vec2(.7, .06) + 9.), .3 * spot(u * vec2(1.5, .09)) + .4 * spot(u * vec2(3.4, .14) + 40.) + .3 * spot(u * vec2(6.5, .3) + 70.), close), cross = spot(v * vec2(mix(1.4, 3.2, close), .1) + 21.);
    float shade = 1. - dot(through, vec3(.3, .5, .2)), lead = smoothstep(.22, .78, marks * .8 + tooth * .2); lead = max(lead, .9 * smoothstep(.45, .8, cross) * smoothstep(.3, .5, shade)); // a second layer of strokes in the shade
    if (glass) through *= 1. - pure * .16 * lead * smoothstep(.8, .3, shade);
    else {
      vec3 paper = mix(ice1, ice2, .5), drawn = mix(paper, through, .42);
      drawn = mix(drawn, edge, clamp((shade - .12) * 1.2, 0., .6) * (.35 + .65 * lead)); drawn = mix(drawn, ice2, .5 * smoothstep(.22, .06, shade) * (.6 + .4 * tooth)); drawn = mix(drawn, ice2, .35 * rib);
      drawn = mix(drawn, ice2, .55 * (1. - smoothstep(.8, .98, t.r))); drawn = mix(drawn, edge, (.42 + .3 * tooth) * (1. - smoothstep(.56, .74, t.r)) * smoothstep(.3, .45, wide(p, l))); // the drawn outline, with a thin light side
      through = mix(through, drawn, pure); back *= 1. - pure * .12 * smoothstep(0., .5, t.r);
    }
  }
  back = mix(back, back * .91, clamp(halo * .8, 0., 1.) * (1. - ice));
  float w = max(fwidth(t.b), .001), lost = max(t.a, ring > 0. ? smoothstep(-w, w, t.b - ring) : 0.);
  vec3 col = mix(back, through, ice * (1. - .58 * lost));
  if (ring > 0.) col = mix(col, vec3(1., .72, .2), (1. - smoothstep(w * .8, w * 2., abs(t.b - ring))) * ice); // the crystal as it was at one moment
  col += (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255.;
  o = vec4(col, ALPHA);
}`;

export type Light = { name: string; sky: [string, string]; ice: [string, string, string]; edge: string; clear: number; depth: number; glass?: boolean };
export const LIGHTS: Light[] = [
  { name: "Dusk", sky: ["#6d86ad", "#b9c6d8"], ice: ["#2f4f8f", "#a9c4e6", "#fff4ea"], edge: "#20345f", clear: .35, depth: .9 },
  { name: "Rose", sky: ["#7d6fa8", "#e3b7b4"], ice: ["#4b3f94", "#d9b6d6", "#fff1de"], edge: "#33265f", clear: .32, depth: .9 },
  { name: "Paper", sky: ["#e6e3dc", "#f3f1ec"], ice: ["#3f6d9c", "#cfdfea", "#ffffff"], edge: "#23415f", clear: .4, depth: .85 },
  { name: "Bentley", sky: ["#070707", "#0b0b0b"], ice: ["#55585c", "#a9adb1", "#fbfbf8"], edge: "#0a0a0a", clear: .5, depth: 1.1, glass: true },
];
// The field: sky first, then each crystal as a small picture with its soft shadow.
const SKY = `#version 300 es
precision highp float; uniform vec2 px; uniform vec3 sky0, sky1; out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy, c = (p - .5 * px) / max(px.x, px.y) * 2., u = c - vec2(-.12, .16);
  vec3 s = mix(sky0, sky1, min(1., smoothstep(-1.2, 1.2, dot(c, normalize(vec2(.35, 1.)))) + .16 * exp(-dot(u, u) * 2.))) * (1. - .064 * dot(c, c));
  o = vec4(s + (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
}`;
const CARD = `#version 300 es
uniform vec2 px; uniform vec4 at; uniform float rot; out vec2 v;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; v = q * .5 + .5; q = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * q; gl_Position = vec4((at.xy + q * at.z) / px * 2. - 1., 0., 1.); }`;
const PASTE = `#version 300 es
precision highp float; uniform sampler2D F; uniform float fade; in vec2 v; out vec4 o;
void main(){ vec4 t = texture(F, v); float a = textureLod(F, v, log2(float(textureSize(F, 0).x)) - 4.5).a; o = vec4(t.rgb, t.a + .1 * min(1., a) * (1. - t.a)) * fade; }`;
/** Ice that can be drawn. `Sim` is one, and so is a crystal in a bed. `tip` is where the GPU keeps the tip of ice that still grows: `radius` can be old then. */
export type Body = { texture: WebGLTexture; ghost: { t: WebGLTexture }; held: number; radius: number; size: number; tip?: { t: WebGLTexture; i: number } };
/** Pixels of a card that were asked for. */
export type Post = { b: WebGLBuffer; s: WebGLSync | null };
export type Card = { t: WebGLTexture; f: WebGLFramebuffer; n: number };

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

/** `pure` goes from 0, real ice, to 1, an illustration of it: the same shape, drawn in another way. `ice` names ice that does not change now, so that a picture of the same ice can use the last fields again. `plain` leaves the fields as `fields()` reads them. */
export type Look = { light: Light; q: number[]; view: number; until?: number; ring?: number; turn?: number; pan?: [number, number]; alpha?: boolean; plain?: boolean; pure?: number; ice?: string; melt?: number; sun?: [number, number]; spot?: [number, number, number] };

export class Painter {
  /** The smooth fields of the last picture: how much ice, and when it froze. */
  fields() { const gl = this.gl, a = new Float32Array(this.w * this.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.FLOAT, a); return a; }
  private fineFloat: boolean; private gl; private a; private b; private cut; private sky; private paste; private tex!: WebGLTexture; private f!: WebGLFramebuffer; private w = 0; private h = 0; private rooms = new Map<string, { tex: WebGLTexture; f: WebGLFramebuffer }>();
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl; this.a = program(gl, FIELDS); const lit = (s: string) => ({ b: program(gl, s.replace("ALPHA", "1.").replace("CUT", "false")), cut: program(gl, s.replace("vec4(col, ALPHA)", "vec4(through * ice, ice)").replace("CUT", "true")) }); ({ b: this.b, cut: this.cut } = lit(LIT));
    this.near = { S: program(gl, NEAR), bake: program(gl, BAKE), soft: program(gl, SOFT), halo: program(gl, HALO), ...lit(LIT.replace("300 es\n", "300 es\n#define CLOSE\n")) };
    this.sky = program(gl, SKY); this.paste = program(gl, PASTE, CARD); this.fineFloat = !!gl.getExtension("OES_texture_float_linear");
  }
  private smooth(w: number, h: number, kind: number) {
    const gl = this.gl, t = gl.createTexture()!, f = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { tex: t, f };
  }
  card(n: number): Card { const { tex, f } = this.smooth(n, n, this.gl.RGBA8); return { t: tex, f, n }; }
  drop(c: Card) { this.gl.deleteTexture(c.t); this.gl.deleteFramebuffer(c.f); }
  /** Draw one crystal, cut out, on its card. */
  fill(c: Card, body: Body, k: Look) { const gl = this.gl; this.draw(body, c.n, c.n, { ...k, alpha: true }, c.f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.generateMipmap(gl.TEXTURE_2D); }
  /** Ask for the pixels of a card. They are there in a later frame, so that nothing waits for the GPU. */
  post(c: Card, p: Post = { b: this.gl.createBuffer()!, s: null }) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p.b); gl.bufferData(gl.PIXEL_PACK_BUFFER, c.n * c.n * 4, gl.STREAM_READ); gl.readPixels(0, 0, c.n, c.n, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    if (p.s) gl.deleteSync(p.s); p.s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return p;
  }
  /** Take the pixels that were asked for. False when they are not there yet. */
  got(p: Post, to: Uint8ClampedArray) {
    const gl = this.gl; if (!p.s || gl.clientWaitSync(p.s, 0, 0) === gl.TIMEOUT_EXPIRED) return false; gl.deleteSync(p.s); p.s = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, to); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return true;
  }
  /** The field: each card at x, y (from the bottom left) with half its width, turned by `rot`. */
  field(w: number, h: number, L: Light, cards: { c: Card; x: number; y: number; half: number; rot: number; fade: number }[]) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(this.sky.p); gl.uniform2f(this.sky.u.px, w, h); gl.uniform3f(this.sky.u.sky0, ...rgb(L.sky[0])); gl.uniform3f(this.sky.u.sky1, ...rgb(L.sky[1])); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const u = this.paste.u; gl.useProgram(this.paste.p); gl.uniform2f(u.px, w, h); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const q of cards) { gl.bindTexture(gl.TEXTURE_2D, q.c.t); gl.uniform4f(u.at, q.x, q.y, q.half, 0); gl.uniform1f(u.rot, q.rot); gl.uniform1f(u.fade, q.fade); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND);
  }
  private near: { S: ReturnType<typeof program>; bake: ReturnType<typeof program>; soft: ReturnType<typeof program>; halo: ReturnType<typeof program>; b: ReturnType<typeof program>; cut: ReturnType<typeof program> };
  private grid: { W: number; H: number; all: { t: WebGLTexture; f: WebGLFramebuffer }[] } | null = null; private wide: { w: number; h: number; t: WebGLTexture[]; f: WebGLFramebuffer } | null = null; private ice = ""; private seen = "";
  private flat(w: number, h: number, kind: number, how: number) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, how); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  /** The fields of the crystal that fills the window. What did not change since the last picture is not made again. */
  private fieldsNear(sim: Body, w: number, h: number, k: Look) {
    const gl = this.gl, { S, bake, soft, halo } = this.near, bind = (i: number, t: WebGLTexture | null) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }; let fresh = false;
    if (!this.grid) { bind(0, sim.texture); const W = Math.ceil(sim.size * 1.3 + 16) + 4, H = (W >> 1) + 1; this.ice = ""; this.grid = { W, H, all: [gl.RGBA32F, gl.RGBA16F, gl.R16F].map((kind, i) => { const t = this.flat(W, H, kind, i === 2 ? gl.LINEAR : gl.NEAREST), f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; }) }; }
    if (!this.wide || this.wide.w !== w || this.wide.h !== h) {
      if (this.wide) { this.wide.t.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(this.wide.f); } const f = gl.createFramebuffer()!, t = [gl.RGBA16F, gl.RGBA16F, this.fineFloat ? gl.RG32F : gl.RG16F].map((kind) => this.flat(w, h, kind, gl.LINEAR));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((q, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q, 0)); gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i)); this.wide = { w, h, t, f }; this.seen = "";
    }
    const { W, H, all } = this.grid, far = Math.min(sim.size + 4, k.until ?? 1e9);
    if (!k.ice || k.ice !== this.ice) {
      gl.viewport(0, 0, W, H); gl.useProgram(bake.p); gl.uniform1i(bake.u.S, 0); gl.uniform1i(bake.u.G, 1); gl.uniform1f(bake.u.until, k.until ?? 1e9); gl.uniform1f(bake.u.held, Math.min(sim.held, 1e9)); gl.uniform1f(bake.u.melt, Math.max(k.melt ?? 0, sim.held && 1e-3)); bind(1, sim.ghost.t); bind(0, sim.texture); gl.bindFramebuffer(gl.FRAMEBUFFER, all[0].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const [i, q] of [[1, soft], [2, halo]] as const) { gl.useProgram(q.p); gl.uniform1i(q.u.S, 0); gl.uniform1f(q.u.far, Math.max(far, k.melt ?? 0)); bind(0, all[i - 1].t); gl.bindFramebuffer(gl.FRAMEBUFFER, all[i].f); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      this.ice = k.ice ?? ""; fresh = true;
    }
    const seen = [k.view, k.pan, k.turn].join(); gl.viewport(0, 0, w, h);
    if (fresh || seen !== this.seen) {
      const u = S.u; gl.useProgram(S.p); [u.S, u.G, u.L, u.R].forEach((q, i) => gl.uniform1i(q, i)); gl.uniform2f(u.px, w, h); gl.uniform1f(u.view, k.view); gl.uniform2f(u.pan, ...(k.pan ?? [0, 0] as [number, number])); gl.uniform1f(u.turn, k.turn ?? Math.PI / 6);
      gl.uniform1f(u.far, Math.max(Math.min(far, Math.max(sim.radius, Math.min(sim.held, sim.size))), k.melt ?? 0)); gl.uniform1i(u.plot, sim.tip?.i ?? -1); bind(3, sim.tip?.t ?? null); bind(2, all[2].t); bind(1, all[1].t); bind(0, all[0].t); gl.bindFramebuffer(gl.FRAMEBUFFER, this.wide.f); gl.drawArrays(gl.TRIANGLES, 0, 3); this.seen = seen;
    }
    this.wide.t.forEach((t, i) => bind(i, t)); gl.activeTexture(gl.TEXTURE0);
  }
  draw(sim: Body, w: number, h: number, k: Look, to: WebGLFramebuffer | null = null) {
    const gl = this.gl, close = !to && !k.plain; let u: Record<string, WebGLUniformLocation>;
    if (close) this.fieldsNear(sim, w, h, k); else {
    if (w !== this.w || h !== this.h) { // small square pictures keep their room, any other size has one
      const small = w === h && w <= 512, key = small ? `${w}` : "big"; let r = this.rooms.get(key);
      if (!r || !small) { if (r) { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.f); } this.rooms.set(key, r = this.smooth(w, h, gl.RGBA16F)); }
      this.tex = r.tex; this.f = r.f; this.w = w; this.h = h;
    }
    gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0);
    u = this.a.u; gl.useProgram(this.a.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.bindTexture(gl.TEXTURE_2D, sim.texture);
    gl.uniform2f(u.px, w, h); gl.uniform1i(u.S, 0); gl.uniform1i(u.G, 1); gl.uniform1i(u.R, 2); gl.uniform1f(u.held, Math.min(sim.held, 1e9)); gl.uniform1f(u.melt, Math.max(k.melt ?? 0, sim.held && 1e-3)); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sim.tip?.t ?? null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sim.ghost.t); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.view, k.view); gl.uniform1f(u.until, k.until ?? 1e9); gl.uniform1f(u.far, Math.max(sim.tip ? 0 : sim.radius, Math.min(sim.held, sim.size), k.melt ?? 0)); gl.uniform1i(u.plot, sim.tip?.i ?? -1); gl.uniform2f(u.pan, ...(k.pan ?? [0, 0] as [number, number])); gl.uniform1f(u.turn, k.turn ?? Math.PI / 6);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    const q = close ? k.alpha ? this.near.cut : this.near.b : k.alpha ? this.cut : this.b; u = q.u; gl.useProgram(q.p); if (close) [u.F, u.B, u.T].forEach((n, i) => gl.uniform1i(n, i)); gl.bindFramebuffer(gl.FRAMEBUFFER, to);
    const L = k.light; gl.uniform2f(u.px, w, h); gl.uniform1f(u.view, k.view); gl.uniform2f(u.pan, ...(k.pan ?? [0, 0] as [number, number])); gl.uniform3f(u.spot_, ...(k.spot ?? [0, 0, 1] as [number, number, number])); gl.uniform2f(u.sun, ...(k.sun ?? [-.6, .8] as [number, number]));
    gl.uniform1f(u.ring, k.ring ?? 0); gl.uniform1f(u.clear, L.clear); gl.uniform1f(u.depth, L.depth); gl.uniform1i(u.glass, L.glass ? 1 : 0); gl.uniform1f(u.pure, k.pure ?? 0); gl.uniform1f(u.size, sim.size); gl.uniform1fv(u["q[0]"], k.q);
    gl.uniform3f(u.sky0, ...rgb(L.sky[0])); gl.uniform3f(u.sky1, ...rgb(L.sky[1])); gl.uniform3f(u.edge, ...rgb(L.edge));
    gl.uniform3f(u.ice0, ...rgb(L.ice[0])); gl.uniform3f(u.ice1, ...rgb(L.ice[1])); gl.uniform3f(u.ice2, ...rgb(L.ice[2]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
