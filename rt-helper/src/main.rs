//! 喵境荒野 光追助手：把遊戲送來的體素交給顯示卡的光追核心（Vulkan ray query）計算間接光，再經由本機迴路傳回瀏覽器。
//! 只監聽 127.0.0.1，並檢查 Host 與 Origin；不讀寫任何檔案、不連外網。
use std::{collections::HashMap, io::ErrorKind, net::{TcpListener, TcpStream}, time::{Duration, Instant}};
use tungstenite::{handshake::server::{ErrorResponse, Request, Response}, protocol::WebSocketConfig, Error, Message, WebSocket};

const VH: usize = 256;
const PORT: u16 = 47811;
const COL: usize = 16 * 16 * VH;
const MAXB: usize = 16; // 一次最多計算幾個 16³ 區塊
const NEAR: i32 = 6; // 加速結構涵蓋的半徑（以 16 格為單位）

fn i32_at(b: &[u8], o: usize) -> i32 { i32::from_le_bytes(b[o..o + 4].try_into().unwrap()) }
fn f32_at(b: &[u8], o: usize) -> f32 { f32::from_le_bytes(b[o..o + 4].try_into().unwrap()) }

/// 一個 16×16×256 柱：方塊編號、三角形數與底層加速結構
struct Column { ids: Vec<u8>, blas: Option<wgpu::Blas>, dirty: bool }

/// 合併同一平面的外露面；依軸向分三組，著色器由組別得知法線
fn mesh(ids: &[u8]) -> [Vec<f32>; 3] {
    let solid = |x: i32, y: i32, z: i32| x >= 0 && z >= 0 && y >= 0 && x < 16 && z < 16 && y < VH as i32 && ids[((z * 16 + x) as usize) * VH + y as usize] != 0;
    let mut out: [Vec<f32>; 3] = Default::default();
    let dim = [16i32, VH as i32, 16i32];
    for ax in 0..3 {
        let (u, v) = ((ax + 1) % 3, (ax + 2) % 3);
        let (nu, nv) = (dim[u] as usize, dim[v] as usize);
        let mut m = vec![false; nu * nv];
        for p in 0..=dim[ax] {
            for j in 0..nv { for i in 0..nu {
                let mut a = [0i32; 3]; a[u] = i as i32; a[v] = j as i32; a[ax] = p; let mut b = a; b[ax] -= 1;
                m[j * nu + i] = solid(a[0], a[1], a[2]) != solid(b[0], b[1], b[2]);
            } }
            for j in 0..nv { let mut i = 0; while i < nu {
                if !m[j * nu + i] { i += 1; continue; }
                let mut w = 1; while i + w < nu && m[j * nu + i + w] { w += 1; }
                let mut h = 1; while j + h < nv && (0..w).all(|k| m[(j + h) * nu + i + k]) { h += 1; }
                for y in 0..h { for x in 0..w { m[(j + y) * nu + i + x] = false; } }
                let c = |du: usize, dv: usize| { let mut q = [0f32; 3]; q[ax] = p as f32; q[u] = (i + du) as f32; q[v] = (j + dv) as f32; q };
                for q in [c(0, 0), c(w, 0), c(w, h), c(0, 0), c(w, h), c(0, h)] { out[ax].extend_from_slice(&q); }
                i += w;
            } }
        }
        if out[ax].is_empty() { out[ax].extend_from_slice(&[0.0; 9]); } // 每組至少一個退化三角形
    }
    out
}

struct Gpu { name: String, backend: String, hw: bool, dev: wgpu::Device, q: wgpu::Queue, pipe: wgpu::ComputePipeline, bgl: wgpu::BindGroupLayout, par: wgpu::Buffer, vox: wgpu::Buffer, pal: wgpu::Buffer, env: wgpu::Buffer, irr: wgpu::Buffer, out: wgpu::Buffer, read: wgpu::Buffer }

fn gpu(any: bool, list: bool) -> Result<Gpu, String> {
    let mut d = wgpu::InstanceDescriptor::new_without_display_handle(); d.backends = wgpu::Backends::VULKAN;
    let inst = wgpu::Instance::new(d);
    let mut all = pollster::block_on(inst.enumerate_adapters(wgpu::Backends::VULKAN));
    let rank = |a: &wgpu::Adapter| match a.get_info().device_type { wgpu::DeviceType::DiscreteGpu => 0, wgpu::DeviceType::IntegratedGpu => 1, wgpu::DeviceType::VirtualGpu => 2, _ => 3 };
    all.sort_by_key(rank);
    for a in &all { let i = a.get_info(); println!("  顯示卡：{}（{:?}）光追：{}", i.name, i.device_type, if a.features().contains(wgpu::Features::EXPERIMENTAL_RAY_QUERY) { "支援" } else { "不支援" }); }
    if list { std::process::exit(0); }
    let a = all.into_iter().find(|a| a.features().contains(wgpu::Features::EXPERIMENTAL_RAY_QUERY) && (any || rank(a) < 3)).ok_or("找不到支援硬體光線追蹤的顯示卡（需要 GeForce RTX、Radeon RX 6000 或 Arc 以上，並更新驅動程式）")?;
    let info = a.get_info();
    let (dev, q) = pollster::block_on(a.request_device(&wgpu::DeviceDescriptor {
        label: Some("nyanko-rt"), required_features: wgpu::Features::EXPERIMENTAL_RAY_QUERY, required_limits: a.limits(),
        // 安全性：只使用 ray query，輸入大小都先檢查過
        experimental_features: unsafe { wgpu::ExperimentalFeatures::enabled() }, ..Default::default()
    })).map_err(|e| format!("無法開啟顯示卡：{e}"))?;
    let sm = dev.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(include_str!("irr.wgsl").into()) });
    let b = |n, ty| wgpu::BindGroupLayoutEntry { binding: n, visibility: wgpu::ShaderStages::COMPUTE, ty, count: None };
    let st = |ro| wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Storage { read_only: ro }, has_dynamic_offset: false, min_binding_size: None };
    let bgl = dev.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor { label: None, entries: &[
        b(0, wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None }),
        b(1, wgpu::BindingType::AccelerationStructure { vertex_return: false }), b(2, st(true)), b(3, st(true)), b(4, st(true)), b(5, st(false)), b(6, st(false))] });
    let pl = dev.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&bgl)], ..Default::default() });
    let pipe = dev.create_compute_pipeline(&wgpu::ComputePipelineDescriptor { label: None, layout: Some(&pl), module: &sm, entry_point: Some("main"), compilation_options: Default::default(), cache: None });
    use wgpu::BufferUsages as U;
    let mk = |s: usize, u| dev.create_buffer(&wgpu::BufferDescriptor { label: None, size: s as u64, usage: u, mapped_at_creation: false });
    let (par, vox, pal, env) = (mk(128 + 512, U::UNIFORM | U::COPY_DST), mk(256 * 256 * VH, U::STORAGE | U::COPY_DST), mk(256 * 64, U::STORAGE | U::COPY_DST), mk((576 + 128) * 16, U::STORAGE | U::COPY_DST));
    let (irr, out, read) = (mk(128 * 128 * VH * 8, U::STORAGE | U::COPY_DST), mk(MAXB * 32768, U::STORAGE | U::COPY_SRC), mk(MAXB * 32768, U::MAP_READ | U::COPY_DST));
    Ok(Gpu { name: info.name.clone(), backend: format!("{:?}", info.backend), hw: rank(&a) < 3, dev, q, pipe, bgl, par, vox, pal, env, irr, out, read })
}

/// 每次連線的世界狀態
struct World<'a> { g: &'a Gpu, cols: HashMap<(i32, i32), Column>, tlas: wgpu::Tlas, tags: HashMap<(i32, i32, i32), ((i32, i32), u32)>, tick: u32, budget: usize, pal_ok: bool }

impl<'a> World<'a> {
    fn new(g: &'a Gpu) -> Self {
        let tlas = g.dev.create_tlas(&wgpu::CreateTlasDescriptor { label: None, max_instances: ((NEAR * 2 + 1) * (NEAR * 2 + 1)) as u32, flags: wgpu::AccelerationStructureFlags::PREFER_FAST_TRACE, update_mode: wgpu::AccelerationStructureUpdateMode::Build });
        let mut e = g.dev.create_command_encoder(&Default::default()); e.clear_buffer(&g.irr, 0, None); g.q.submit([e.finish()]);
        World { g, cols: HashMap::new(), tlas, tags: HashMap::new(), tick: 0, budget: 4, pal_ok: false }
    }
    fn column(&mut self, b: &[u8]) {
        let (cx, cz, ids) = (i32_at(b, 4), i32_at(b, 8), &b[12..12 + COL]);
        for z in 0..16usize { let o = ((((cz * 16) as usize & 255) + z) * 256 + ((cx * 16) as usize & 255)) * VH; self.g.q.write_buffer(&self.g.vox, o as u64, &ids[z * 16 * VH..(z + 1) * 16 * VH]); }
        let blas = self.cols.remove(&(cx, cz)).and_then(|c| c.blas);
        self.cols.insert((cx, cz), Column { ids: ids.to_vec(), blas, dirty: true });
        for (k, v) in self.tags.iter_mut() { if (v.0 .0 - cx).abs() <= 1 && (v.0 .1 - cz).abs() <= 1 { v.1 = v.1.saturating_sub(40); let _ = k; } } // 變動處優先重算
    }
    /// 計算一批區塊，回傳要送給遊戲的資料
    fn frame(&mut self, b: &[u8]) -> Result<Vec<u8>, String> {
        let g = self.g; self.tick += 1; let t0 = Instant::now();
        let ctr = [i32_at(b, 4), i32_at(b, 8), i32_at(b, 12)]; let nl = (i32_at(b, 16).max(0) as usize).min(64);
        let (cx, cz) = (ctr[0].div_euclid(16), ctr[2].div_euclid(16)); let org = [cx * 16, cz * 16];
        self.cols.retain(|k, _| (k.0 - cx).abs() <= 8 && (k.1 - cz).abs() <= 8);
        // 近處先建加速結構，每批設上限避免卡住
        let mut todo: Vec<_> = self.cols.iter().filter(|(k, c)| c.dirty && (k.0 - cx).abs() <= NEAR && (k.1 - cz).abs() <= NEAR).map(|(k, _)| *k).collect();
        todo.sort_by_key(|k| (k.0 - cx).pow(2) + (k.1 - cz).pow(2)); todo.truncate(24);
        let mut enc = g.dev.create_command_encoder(&Default::default());
        let mut built = Vec::new();
        for k in &todo {
            let m = mesh(&self.cols[k].ids); let sizes: Vec<_> = m.iter().map(|v| wgpu::BlasTriangleGeometrySizeDescriptor { vertex_format: wgpu::VertexFormat::Float32x3, vertex_count: (v.len() / 3) as u32, index_format: None, index_count: None, flags: wgpu::AccelerationStructureGeometryFlags::OPAQUE }).collect();
            let flat = m.concat(); let vb = g.dev.create_buffer(&wgpu::BufferDescriptor { label: None, size: (flat.len() * 4) as u64, usage: wgpu::BufferUsages::BLAS_INPUT | wgpu::BufferUsages::COPY_DST, mapped_at_creation: false }); g.q.write_buffer(&vb, 0, bytemuck::cast_slice(&flat));
            let blas = g.dev.create_blas(&wgpu::CreateBlasDescriptor { label: None, flags: wgpu::AccelerationStructureFlags::PREFER_FAST_TRACE, update_mode: wgpu::AccelerationStructureUpdateMode::Build }, wgpu::BlasGeometrySizeDescriptors::Triangles { descriptors: sizes.clone() });
            built.push((*k, vb, sizes, blas));
        }
        let entries: Vec<_> = built.iter().map(|(_, vb, s, blas)| { let mut f = 0u32; wgpu::BlasBuildEntry { blas, geometry: wgpu::BlasGeometries::TriangleGeometries(s.iter().map(|z| { let first = f; f += z.vertex_count; wgpu::BlasTriangleGeometry { size: z, vertex_buffer: vb, first_vertex: first, vertex_stride: 12, index_buffer: None, first_index: None, transform_buffer: None, transform_buffer_offset: None } }).collect()) } }).collect();
        let mut i = 0usize;
        for z in -NEAR..=NEAR { for x in -NEAR..=NEAR {
            let k = (cx + x, cz + z); let bl = built.iter().find(|q| q.0 == k).map(|q| &q.3).or(self.cols.get(&k).and_then(|c| c.blas.as_ref()));
            self.tlas[i] = bl.map(|b| wgpu::TlasInstance::new(b, [1., 0., 0., (x * 16) as f32, 0., 1., 0., 0., 0., 0., 1., (z * 16) as f32], 0, 255, 0, wgpu::AccelerationStructureInstanceFlags::empty())); i += 1;
        } }
        enc.build_acceleration_structures(entries.iter(), std::iter::once(&self.tlas)); drop(entries);
        for (k, _vb, _, blas) in built { let c = self.cols.get_mut(&k).unwrap(); c.blas = Some(blas); c.dirty = false; }
        // 挑選最久沒更新、又離相機近的區塊
        let cy = ctr[1].div_euclid(16); let mut cand = Vec::new();
        for y in (cy - 1).max(0)..=(cy + 1).min(VH as i32 / 16 - 1) { for z in cz - 3..=cz + 3 { for x in cx - 3..=cx + 3 {
            if !(-1..=1).all(|a| (-1..=1).all(|b| self.cols.get(&(x + a, z + b)).is_some_and(|c| c.blas.is_some()))) { continue; } // 周圍還沒載入就先不算，避免漏光
            let slot = (x & 7, y, z & 7); let e = self.tags.get(&slot).filter(|e| e.0 == (x, z)); let fresh = e.is_none(); let age = e.map_or(1000, |e| self.tick.saturating_sub(e.1)) as f32;
            let d = ((x * 16 + 8 - ctr[0]).pow(2) + (z * 16 + 8 - ctr[2]).pow(2) + (y * 16 + 8 - ctr[1]).pow(2)) as f32; cand.push((age / (1.0 + d.sqrt() / 16.0), x, y, z, fresh));
        } } }
        cand.sort_by(|a, b| b.0.total_cmp(&a.0)); cand.truncate(self.budget.min(MAXB));
        let n = cand.len(); let mut par = vec![0u8; 128 + 512];
        let mut put = |o: usize, v: [u8; 4]| par[o..o + 4].copy_from_slice(&v);
        for (o, v) in [(0, org[0]), (4, 0), (8, org[1]), (12, nl as i32), (16, ctr[0] - org[0]), (20, ctr[1]), (24, ctr[2] - org[1]), (28, self.tick as i32)] { put(o, v.to_le_bytes()); }
        for i in 0..24 { put(32 + i * 4, f32_at(b, 20 + i * 4).to_le_bytes()); } // 太陽、手電筒、環境光
        for (i, c) in cand.iter().enumerate() { for (j, v) in [c.1, c.2, c.3, c.4 as i32].into_iter().enumerate() { put(128 + i * 16 + j * 4, v.to_le_bytes()); } self.tags.insert((c.1 & 7, c.2, c.3 & 7), ((c.1, c.3), self.tick)); }
        g.q.write_buffer(&g.par, 0, &par); g.q.write_buffer(&g.env, 0, &b[116..116 + 576 * 16 + nl * 32]);
        if n > 0 && self.pal_ok {
            let bg = g.dev.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: &g.bgl, entries: &[&g.par, &g.vox, &g.pal, &g.env, &g.irr, &g.out].iter().enumerate().map(|(i, b)| wgpu::BindGroupEntry { binding: if i == 0 { 0 } else { i as u32 + 1 }, resource: b.as_entire_binding() }).chain([wgpu::BindGroupEntry { binding: 1, resource: self.tlas.as_binding() }]).collect::<Vec<_>>() });
            let mut p = enc.begin_compute_pass(&Default::default()); p.set_pipeline(&g.pipe); p.set_bind_group(0, &bg, &[]); p.dispatch_workgroups(4, 4, 4 * n as u32); drop(p);
            enc.copy_buffer_to_buffer(&g.out, 0, &g.read, 0, (n * 32768) as u64);
        }
        g.q.submit([enc.finish()]);
        let n = if self.pal_ok { n } else { 0 };
        let mut r = Vec::with_capacity(16 + n * (12 + 32768)); r.extend_from_slice(&2u32.to_le_bytes()); r.extend_from_slice(&(n as u32).to_le_bytes());
        r.extend_from_slice(&[0; 8]);
        for c in cand.iter().take(n) { for v in [c.1, c.2, c.3] { r.extend_from_slice(&v.to_le_bytes()); } }
        if n > 0 {
            let s = g.read.slice(0..(n * 32768) as u64); s.map_async(wgpu::MapMode::Read, |_| {}); g.dev.poll(wgpu::PollType::Wait { submission_index: None, timeout: Some(Duration::from_secs(5)) }).map_err(|e| format!("{e:?}"))?;
            r.extend_from_slice(&s.get_mapped_range().map_err(|e| format!("{e:?}"))?); g.read.unmap();
        }
        let ms = t0.elapsed().as_secs_f32() * 1000.0; r[8..12].copy_from_slice(&ms.to_le_bytes()); r[12..16].copy_from_slice(&((n * 4096 * 32) as f32).to_le_bytes());
        // 依實際耗時調整每批數量，不跟遊戲搶顯示卡
        if todo.is_empty() { if ms < 4.0 { self.budget = (self.budget + 1).min(MAXB); } else if ms > 8.0 { self.budget = (self.budget - self.budget / 4).max(2).min(self.budget.max(3) - 1); } }
        Ok(r)
    }
}

fn allowed(o: &str) -> bool { let l = |p: &str| o.strip_prefix(p).is_some_and(|r| r.is_empty() || r.starts_with(':')); o == "null" || o == "file://" || o == "app://game" || o == "https://nyanko404.github.io" || l("http://localhost") || l("http://127.0.0.1") }

#[allow(clippy::result_large_err)]
fn accept(s: TcpStream) -> Option<WebSocket<TcpStream>> {
    s.set_nonblocking(false).ok()?; s.set_nodelay(true).ok(); s.set_read_timeout(Some(Duration::from_secs(3))).ok()?;
    let check = |r: &Request, p: Response| -> Result<Response, ErrorResponse> {
        let h = |k| r.headers().get(k).and_then(|v| v.to_str().ok()).unwrap_or("");
        let host = h("host").split(':').next().unwrap_or("").to_string();
        if (host == "127.0.0.1" || host == "localhost") && allowed(h("origin")) { return Ok(p); }
        println!("已拒絕來源：{}", h("origin").chars().filter(|c| !c.is_control()).take(80).collect::<String>()); let mut e = ErrorResponse::new(None); *e.status_mut() = tungstenite::http::StatusCode::FORBIDDEN; Err(e)
    };
    let cfg = WebSocketConfig::default().max_message_size(Some(1 << 20)).max_frame_size(Some(1 << 20));
    let w = tungstenite::accept_hdr_with_config(s, check, Some(cfg)).ok()?; w.get_ref().set_read_timeout(Some(Duration::from_millis(200))).ok()?; Some(w)
}

fn serve(g: &Gpu, l: &TcpListener, mut ws: WebSocket<TcpStream>) -> Option<TcpStream> {
    let mut w = World::new(g); println!("遊戲已連線");
    let esc: String = g.name.chars().filter(|c| *c != '"' && *c != '\\' && !c.is_control()).collect();
    if ws.send(Message::text(format!(r#"{{"v":2,"name":"{esc}","api":"{}","hw":{}}}"#, g.backend, g.hw))).is_err() { return None; }
    loop {
        if let Ok((s, _)) = l.accept() { return Some(s); } // 新分頁接手
        let m = match ws.read() { Ok(m) => m, Err(Error::Io(e)) if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => continue, Err(_) => break };
        let Message::Binary(b) = m else { if m.is_close() { break; } continue };
        if b.len() < 4 { break; }
        // 每種訊息都先核對長度，不符就中斷連線
        match (i32_at(&b, 0), b.len()) {
            (1, n) if n == 4 + 256 * 64 => { g.q.write_buffer(&g.pal, 0, &b[4..]); w.pal_ok = true; }
            (2, n) if n == 12 + COL && (i32_at(&b, 4).unsigned_abs() | i32_at(&b, 8).unsigned_abs()) < 1 << 26 => w.column(&b),
            (3, n) if n == 116 + 576 * 16 + (i32_at(&b, 16).clamp(0, 64) as usize) * 32 && [4, 8, 12].iter().all(|o| i32_at(&b, *o).unsigned_abs() < 1 << 28) => match w.frame(&b) { Ok(r) => if ws.send(Message::binary(r)).is_err() { break; }, Err(e) => { println!("計算失敗：{e}"); break; } },
            _ => { println!("收到不認得的資料，已中斷連線"); break; }
        }
    }
    println!("遊戲已離線，等待下一次連線"); None
}

fn main() {
    #[cfg(windows)] { #[link(name = "kernel32")] extern "system" { fn SetConsoleOutputCP(c: u32) -> i32; } unsafe { SetConsoleOutputCP(65001); } }
    let a: Vec<String> = std::env::args().skip(1).collect(); let has = |k: &str| a.iter().any(|v| v == k);
    println!("喵境荒野 光追助手 {}", env!("CARGO_PKG_VERSION"));
    // 由電腦版遊戲啟動：遊戲結束（標準輸入關閉）就跟著結束
    let child = has("--child"); if child { std::thread::spawn(|| { let _ = std::io::copy(&mut std::io::stdin(), &mut std::io::sink()); std::process::exit(0); }); }
    let hold = |m: &str| -> ! { println!("{m}"); if cfg!(windows) && !child { println!("按 Enter 關閉"); let _ = std::io::stdin().read_line(&mut String::new()); } std::process::exit(1) };
    let l = match TcpListener::bind(("127.0.0.1", PORT)) { Ok(l) => l, Err(_) => hold("光追助手已經在執行，或連接埠 47811 被其他程式占用") };
    let g = match gpu(has("--any-gpu"), has("--list")) { Ok(g) => g, Err(e) => hold(&format!("{e}\n遊戲仍可照常遊玩，會改用著色器計算光線追蹤。")) };
    println!("使用 {}（{}），等待遊戲連線。關閉這個視窗就會停止。", g.name, g.backend);
    #[cfg(windows)] if !has("--no-open") { if let Some(p) = std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.join("wilds.html"))) { if p.exists() { let _ = std::process::Command::new("explorer").arg(p).spawn(); } } }
    let mut next: Option<TcpStream> = None;
    loop {
        let s = match next.take() { Some(s) => s, None => { l.set_nonblocking(false).ok(); match l.accept() { Ok((s, _)) => s, Err(_) => continue } } };
        l.set_nonblocking(true).ok(); if let Some(ws) = accept(s) { next = serve(&g, &l, ws); }
    }
}

#[cfg(test)]
mod t {
    #[test] fn origins() { for o in ["null", "http://localhost:8000", "http://127.0.0.1"] { assert!(super::allowed(o)); } for o in ["", "https://evil.example", "http://localhost.evil.example", "http://127.0.0.1.evil.example"] { assert!(!super::allowed(o)); } }
    #[test] fn one_cube() { let mut v = vec![0u8; super::COL]; v[5 * super::VH + 7] = 1; let m = super::mesh(&v); for a in &m { assert_eq!(a.len(), 2 * 6 * 3); } }
    #[test] fn flat() { let mut v = vec![0u8; super::COL]; for c in 0..256 { for y in 0..10 { v[c * super::VH + y] = 1; } } let m = super::mesh(&v); assert_eq!([m[0].len(), m[1].len(), m[2].len()], [36, 36, 36]); }
}
