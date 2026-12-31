enable wgpu_ray_query;
// 體素輻照度：每個空氣格朝四面八方發射光線，由顯示卡的光追核心求交
struct Params { org: vec4<i32>, ctr: vec4<i32>, sun: vec4<f32>, sun_e: vec4<f32>, spot: vec4<f32>, spot_d: vec4<f32>, spot_c: vec4<f32>, amb: vec4<f32>, tag: array<vec4<i32>, 32> };
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var tl: acceleration_structure;
@group(0) @binding(2) var<storage, read> vox: array<u32>;
@group(0) @binding(3) var<storage, read> pal: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> env: array<vec4<f32>>; // 0..511 天空 32×16，512..575 雲影 16×16，576.. 燈光
@group(0) @binding(5) var<storage, read_write> irr: array<vec2<u32>>;
@group(0) @binding(6) var<storage, read_write> outp: array<vec2<u32>>;
const VH: i32 = 256;
const B: f32 = 4.0;
var<private> rs: u32;
fn rnd() -> f32 { rs = rs * 747796405u + 2891336453u; let w = ((rs >> ((rs >> 28u) + 4u)) ^ rs) * 277803737u; return f32((w >> 22u) ^ w) * 2.3283064e-10; }
fn id_at(c: vec3<i32>) -> u32 { if (c.y < 0) { return 255u; } if (c.y >= VH) { return 0u; } let i = u32((((c.z & 255) << 8u) | (c.x & 255)) * VH + c.y); return (vox[i >> 2u] >> ((i & 3u) * 8u)) & 255u; }
fn irr_i(c: vec3<i32>) -> u32 { return u32((((c.z & 127) << 7u) | (c.x & 127)) * VH + c.y); }
fn sky(d: vec3<f32>) -> vec3<f32> {
  let u = (atan2(d.z, d.x) * 0.15915494 + 0.5) * 32.0 - 0.5; let v = clamp((0.5 + 0.5 * sign(d.y) * sqrt(abs(d.y))) * 16.0 - 0.5, 0.0, 15.0);
  let x0 = i32(floor(u)); let y0 = i32(floor(v)); let y1 = min(y0 + 1, 15); let fx = u - floor(u); let fy = v - floor(v); let a = u32(x0 & 31); let b = u32((x0 + 1) & 31);
  return mix(mix(env[u32(y0) * 32u + a].rgb, env[u32(y0) * 32u + b].rgb, fx), mix(env[u32(y1) * 32u + a].rgb, env[u32(y1) * 32u + b].rgb, fx), fy);
}
fn cloud(p: vec3<f32>) -> f32 { // p 以相機所在格為原點，涵蓋 ±64 格
  let q = clamp((p.xz - vec2<f32>(P.ctr.xz) + 64.0) / 8.0 - 0.5, vec2<f32>(0.0), vec2<f32>(14.999)); let i = vec2<u32>(floor(q)); let f = fract(q); let k = i.y * 16u + i.x;
  let g = array<u32, 4>(k, k + 1u, k + 16u, k + 17u); var s = array<f32, 4>(); for (var j = 0; j < 4; j++) { s[j] = env[512u + (g[j] >> 2u)][g[j] & 3u]; }
  return mix(mix(s[0], s[1], f.x), mix(s[2], s[3], f.x), f.y);
}
fn blocked(o: vec3<f32>, d: vec3<f32>, t: f32) -> bool { var q: ray_query; rayQueryInitialize(&q, tl, RayDesc(RAY_FLAG_TERMINATE_ON_FIRST_HIT, 255u, 0.001, t, o, d)); rayQueryProceed(&q); return rayQueryGetCommittedIntersection(&q).kind != RAY_QUERY_INTERSECTION_NONE; }
fn irr_at(c: vec3<i32>) -> vec3<f32> { // c 為相對座標
  let r = c - P.ctr.xyz; if (c.y >= 0 && c.y < VH && all(abs(r.xz) < vec2<i32>(56))) { let v = irr[irr_i(c + vec3<i32>(P.org.x, 0, P.org.z))]; let b = unpack2x16float(v.y); if (b.y > 0.5) { return vec3<f32>(unpack2x16float(v.x), b.x); } }
  return P.amb.rgb;
}
fn falloff(l: f32, R: f32) -> f32 { let q = l / R; let k = clamp(1.0 - q * q * q * q, 0.0, 1.0); return k * k; }
fn local(p: vec3<f32>, n: vec3<f32>) -> vec3<f32> {
  var s = vec3<f32>(0.0); if (P.spot.w > 0.0) { var d = P.spot.xyz - p; let l = length(d); d /= max(l, 0.001); let w = l * B; let c = dot(n, d); if (c > 0.0 && w < P.spot.w) { let a = dot(-d, P.spot_d.xyz); let k = smoothstep(0.885, 0.955, a) * 0.8 + smoothstep(0.965, 0.995, a) * 1.1; let e = P.spot_c.rgb * k * falloff(w, P.spot.w) / (w * w * 0.35 + 3.0) * c; if (max(e.x, max(e.y, e.z)) > 0.0004 && !blocked(p + n * 0.01, d, l - 0.2)) { s += e; } } }
  var sum = 0.0; var pk = 0.0; var pe = vec3<f32>(0.0); var pd = vec3<f32>(0.0); var pl = 0.0; let N = u32(P.org.w);
  for (var i = 0u; i < N; i++) { let a = env[576u + i * 2u]; let e0 = env[577u + i * 2u]; var d = a.xyz - p; let l = length(d); let w = l * B; if (w > a.w) { continue; } d /= max(l, 0.001); let c = dot(n, d); if (c <= 0.0) { continue; }
    let e = e0.rgb * c * falloff(w, a.w) / (w * w + 1.0); let q = dot(e, vec3<f32>(0.2126, 0.7152, 0.0722)); if (q <= 1e-5) { continue; } sum += q; if (rnd() * sum <= q) { pk = q; pe = e; pd = d; pl = l; } }
  if (pk > 0.0 && !blocked(p + n * 0.01, pd, max(0.01, pl - 0.75))) { s += pe * (sum / pk); }
  return s;
}
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) g: vec3<u32>) {
  let bi = g.z >> 4u; let t = P.tag[bi]; let l = vec3<i32>(vec3<u32>(g.x, g.y, g.z & 15u)); let w = t.xyz * 16 + l; // x、z 為世界格座標，y 為 0..255
  let o = bi * 4096u + u32(l.y * 256 + l.z * 16 + l.x); let ii = irr_i(w);
  if (id_at(w) != 0u) { outp[o] = vec2<u32>(0u); irr[ii] = vec2<u32>(0u); return; }
  rs = (u32(w.x) * 73856093u) ^ (u32(w.y) * 19349663u) ^ (u32(w.z) * 83492791u) ^ (u32(P.ctr.w) * 2654435761u);
  let c = w - vec3<i32>(P.org.x, 0, P.org.z); let old = irr[ii]; let ob = unpack2x16float(old.y); let fresh = t.w == 1 || ob.y < 0.5; let n = select(32, 64, fresh); let rot = rnd(); var s = vec3<f32>(0.0);
  for (var i = 0; i < n; i++) {
    let z = (f32(i) + rnd()) / f32(n) * 2.0 - 1.0; let a = (f32(i) * 0.61803399 + rot) * 6.2831853; let r = sqrt(max(0.0, 1.0 - z * z)); let d = vec3<f32>(r * cos(a), z, r * sin(a));
    let ro = vec3<f32>(c) + 0.5 + (vec3<f32>(rnd(), rnd(), rnd()) - 0.5) * 0.7;
    var q: ray_query; rayQueryInitialize(&q, tl, RayDesc(RAY_FLAG_NONE, 255u, 0.0005, 70.0, ro, d)); rayQueryProceed(&q); let h = rayQueryGetCommittedIntersection(&q);
    if (h.kind == RAY_QUERY_INTERSECTION_NONE) { s += sky(d); continue; }
    let p = ro + d * h.t; let ax = h.geometry_index; var nn = vec3<f32>(0.0); let sg = sign(d[ax]); nn[ax] = -sg;
    var hc = vec3<i32>(floor(p)); let f = i32(round(p[ax])); hc[ax] = select(f - 1, f, sg > 0.0); let id = id_at(hc + vec3<i32>(P.org.x, 0, P.org.z)); let k = id * 4u + select(0u, 1u, nn.y > 0.5);
    let alb = pal[k].rgb; let em = pal[k + 2u].rgb; var L = irr_at(hc + vec3<i32>(nn)); let nl = dot(nn, P.sun.xyz);
    if (nl > 0.0 && P.sun_e.y > 0.001 && !blocked(p + nn * 0.004, P.sun.xyz, 90.0)) { L += P.sun_e.rgb * nl * cloud(p); }
    L += local(p, nn); s += min(alb * L + em, vec3<f32>(12.0));
  }
  s = min(s / f32(n), vec3<f32>(16.0)); if (!fresh) { s = mix(vec3<f32>(unpack2x16float(old.x), ob.x), s, 0.3); }
  let v = vec2<u32>(pack2x16float(s.rg), pack2x16float(vec2<f32>(s.b, 1.0))); irr[ii] = v; outp[o] = v;
}
