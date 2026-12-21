/* ตัวอ่านกระดาษคำตอบปรนัย 30 ข้อ (แผนกวิชาโยธา)
   ทำงานกับภาพขาวดำ (Uint8Array) ไม่ต้องใช้ไลบรารีภายนอก ใช้ได้ทั้งในเบราว์เซอร์และ Node
   พิกัดทั้งหมดเป็นมิลลิเมตรจากมุมซ้ายบนของกระดาษคำตอบ 1 ชุด (210 × 148.5 มม.) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.OMR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- แบบฟอร์ม ----------
  const L = {
    W: 210, H: 148.5, MK: 7,
    // จุดศูนย์กลางสี่เหลี่ยมดำ: ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง
    markers: [[9.5, 9.5], [200.5, 9.5], [200.5, 139], [9.5, 139]],
    idR: 1.75, setR: 1.75, ansR: 2.5,
    idPitch: [4.3, 4.5], ansPitch: [7.6, 8.3],
    id: [], set: [[22, 106.5], [44, 106.5]], ans: []
  };
  for (let c = 0; c < 11; c++) { const col = []; for (let d = 0; d < 10; d++) col.push([+(20.5 + 4.3 * c).toFixed(2), +(53.4 + 4.5 * d).toFixed(2)]); L.id.push(col); }
  for (let q = 0; q < 30; q++) { const row = []; for (let i = 0; i < 4; i++) row.push([+(85.5 + 40 * Math.floor(q / 10) + 7.6 * i).toFixed(2), +(51.6 + 8.3 * (q % 10)).toFixed(2)]); L.ans.push(row); }

  // ---------- เรขาคณิต ----------
  function solve(A, b) { // Gauss-Jordan, A n×n
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  // H: จาก (X,Y) มม. ไปเป็น (u,v) พิกเซล
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [X, Y] = src[i], [u, v] = dst[i];
      A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); b.push(u);
      A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); b.push(v);
    }
    const h = solve(A, b); if (!h) return null; h.push(1); return h;
  }
  function apply(H, X, Y) { const w = H[6] * X + H[7] * Y + H[8]; return [(H[0] * X + H[1] * Y + H[2]) / w, (H[3] * X + H[4] * Y + H[5]) / w]; }
  function scaleH(H, f) { const G = H.slice(); for (let i = 0; i < 6; i++) G[i] *= f; return G; }

  // ---------- ภาพ ----------
  function toGray(rgba, n) { const g = new Uint8Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return g; }
  function downscale(g, w, h, maxW) {
    const f = Math.max(1, Math.max(w, h) / maxW), sw = Math.round(w / f), sh = Math.round(h / f), out = new Uint8Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      const y0 = Math.floor(y * f), y1 = Math.max(y0 + 1, Math.min(h, Math.floor((y + 1) * f)));
      for (let x = 0; x < sw; x++) {
        const x0 = Math.floor(x * f), x1 = Math.max(x0 + 1, Math.min(w, Math.floor((x + 1) * f)));
        let s = 0; for (let yy = y0; yy < y1; yy++) { const o = yy * w; for (let xx = x0; xx < x1; xx++) s += g[o + xx]; }
        out[y * sw + x] = s / ((y1 - y0) * (x1 - x0));
      }
    }
    return { g: out, w: sw, h: sh, f: w / sw };
  }
  function sample(img, u, v) {
    const { g, w, h } = img;
    if (u < 0) u = 0; if (v < 0) v = 0; if (u > w - 1.001) u = w - 1.001; if (v > h - 1.001) v = h - 1.001;
    const x = u | 0, y = v | 0, fx = u - x, fy = v - y, o = y * w + x;
    return (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + w] * (1 - fx) + g[o + w + 1] * fx) * fy;
  }
  function median(a) { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[s.length >> 1]; }

  // ---------- หาสี่เหลี่ยมดำ ----------
  function blobs(img) {
    const { g, w, h } = img, n = w * h;
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    const R = Math.max(6, Math.round(Math.max(w, h) / 14)), bin = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1);
        const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
        const m = s / ((y1 - y0) * (x1 - x0));
        if (g[y * w + x] < m * 0.72 && g[y * w + x] < 200) bin[y * w + x] = 1;
      }
    }
    const lab = new Int32Array(n), stack = new Int32Array(n), pix = new Int32Array(n), out = [];
    let id = 0;
    for (let p = 0; p < n; p++) {
      if (!bin[p] || lab[p]) continue;
      id++; let sp = 0, np = 0; stack[sp++] = p; lab[p] = id;
      let A = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, minx = w, maxx = 0, miny = h, maxy = 0;
      while (sp) {
        const q = stack[--sp], x = q % w, y = (q - x) / w; pix[np++] = q;
        A++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && bin[q - 1] && !lab[q - 1]) { lab[q - 1] = id; stack[sp++] = q - 1; }
        if (x < w - 1 && bin[q + 1] && !lab[q + 1]) { lab[q + 1] = id; stack[sp++] = q + 1; }
        if (y > 0 && bin[q - w] && !lab[q - w]) { lab[q - w] = id; stack[sp++] = q - w; }
        if (y < h - 1 && bin[q + w] && !lab[q + w]) { lab[q + w] = id; stack[sp++] = q + w; }
      }
      if (A < 16 || A > n * 0.02) continue;
      const bw = maxx - minx + 1, bh = maxy - miny + 1;
      if (minx === 0 || miny === 0 || maxx === w - 1 || maxy === h - 1) continue;
      const cx = sx / A, cy = sy / A, vxx = sxx / A - cx * cx, vyy = syy / A - cy * cy, vxy = sxy / A - cx * cy;
      const tr = vxx + vyy, det = vxx * vyy - vxy * vxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
      const l1 = tr / 2 + disc, l2 = Math.max(1e-6, tr / 2 - disc);
      if (l1 / l2 > 3.2) continue;                 // ยาวเกินไป
      const inertia = tr / A;                       // สี่เหลี่ยมทึบ ≈ 0.167, วงกลมทึบ ≈ 0.159, วงแหวน/ตัวอักษร มากกว่ามาก
      if (inertia < 0.13 || inertia > 0.24) continue;
      if (A / (bw * bh) < 0.45) continue;
      let md = 0; for (let i = 0; i < np; i++) { const x = pix[i] % w, y = (pix[i] - x) / w, d = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (d > md) md = d; }
      out.push({ x: cx + 0.5, y: cy + 0.5, a: A, sq: Math.sqrt(md) / Math.sqrt(A) });
    }
    return out;
  }

  function orderQuad(pts) {
    const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4, cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;
    return pts.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  }
  const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function quadArea(q) { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; s += a.x * b.y - b.x * a.y; } return Math.abs(s) / 2; }
  function convex(q) { let sg = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (Math.abs(z) < 1e-9) return false; const s = Math.sign(z); if (sg && s !== sg) return false; sg = s; } return true; }

  // คะแนนว่ามีวงกลมคำตอบอยู่จริงตามตำแหน่งที่คาด (ใช้ยืนยันกระดาษและทิศทาง)
  function ringScore(img, H, step) {
    const r = L.ansR, cs = [];
    for (let q = 0; q < 30; q += step) for (let i = 0; i < 4; i++) {
      const [X, Y] = L.ans[q][i]; let ring = 0, out = 0;
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a); let m = 255;
        for (const f of [0.85, 1, 1.15]) { const p = apply(H, X + ca * r * f, Y + sa * r * f); const s = sample(img, p[0], p[1]); if (s < m) m = s; }
        ring += m; const p2 = apply(H, X + ca * r * 1.55, Y + sa * r * 1.55); out += sample(img, p2[0], p2[1]);
      }
      cs.push((out - ring) / 12);
    }
    const pos = cs.filter(c => c > 6).length / cs.length;
    return { med: median(cs), pos };
  }

  // หากระดาษคำตอบในภาพ (คืนได้ 0–2 ชุด เช่นถ่ายทั้งแผ่น A4)
  function findSheets(gray, w, h, opt) {
    opt = opt || {};
    const sm = downscale(gray, w, h, opt.maxW || 800), full = { g: gray, w, h };
    let cand = blobs(sm);
    const wt = b => b.a * (b.sq > 0.63 ? 1 : 0.35);
    cand.sort((a, b) => wt(b) - wt(a)); cand = cand.slice(0, 22);
    const quads = [], n = cand.length, minArea = sm.w * sm.h * 0.06;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
      const pts = [cand[a], cand[b], cand[c], cand[d]];
      let amin = Infinity, amax = 0; for (const p of pts) { if (p.a < amin) amin = p.a; if (p.a > amax) amax = p.a; }
      if (amax / amin > 4) continue;
      const q = orderQuad(pts); if (!convex(q)) continue;
      const ar = quadArea(q); if (ar < minArea) continue;
      const s = [D(q[0], q[1]), D(q[1], q[2]), D(q[2], q[3]), D(q[3], q[0])];
      if (Math.max(s[0], s[2]) / Math.min(s[0], s[2]) > 2.2 || Math.max(s[1], s[3]) / Math.min(s[1], s[3]) > 2.2) continue;
      const e02 = (s[0] + s[2]) / 2, e13 = (s[1] + s[3]) / 2, asp = Math.max(e02, e13) / Math.min(e02, e13);
      if (asp > 2.2) continue;
      // ขนาดสี่เหลี่ยมดำเทียบกับกรอบ: ด้าน 7 มม. ต่อระยะ 191 × 129.5 มม.
      const expA = ar * (L.MK * L.MK) / (191 * 129.5), meanA = (pts[0].a + pts[1].a + pts[2].a + pts[3].a) / 4;
      const rel = meanA / expA; if (rel < 0.4 || rel > 2) continue;
      quads.push({ q, long: e02 >= e13 ? 0 : 1, score: Math.abs(Math.log(asp / 1.475)) * 2 + Math.abs(Math.log(rel)) + pts.filter(p => p.sq < 0.63).length * 0.8 + Math.log(amax / amin) * 0.5 });
    }
    quads.sort((x, y) => x.score - y.score);
    const ok = [], cands = [];
    for (const Q of quads.slice(0, 50)) {
      // ลำดับมุม: ด้านยาวคือ ซ้ายบน→ขวาบน ลองสองทิศ (กลับหัว 180°)
      let best = null;
      for (let st = 0; st < 4; st++) {
        const d2 = [0, 1, 2, 3].map(i => { const p = Q.q[(st + i) % 4]; return [p.x, p.y]; });
        const Hs = homography(L.markers, d2); if (!Hs) continue;
        // ต้องไม่ใช่ภาพสะท้อน
        const p0 = apply(Hs, 0, 0), px = apply(Hs, 10, 0), py = apply(Hs, 0, 10);
        if ((px[0] - p0[0]) * (py[1] - p0[1]) - (px[1] - p0[1]) * (py[0] - p0[0]) <= 0) continue;
        const rs = ringScore(full, scaleH(Hs, sm.f), 2);
        if (!best || rs.med > best.rs.med) best = { Hs, rs, dst: d2 };
      }
      if (best && best.rs.pos >= 0.8) best.rs = ringScore(full, scaleH(best.Hs, sm.f), 1);
      if (opt.debug && best) console.log("quad", best.dst.map(p => p.map(Math.round).join(",")).join(" "), best.rs);
      if (!best || best.rs.pos < 0.85 || best.rs.med < 8) continue;
      best.cx = best.dst.reduce((s, p) => s + p[0], 0) / 4; best.cy = best.dst.reduce((s, p) => s + p[1], 0) / 4;
      cands.push(best);
    }
    cands.sort((a, b) => b.rs.med - a.rs.med);
    for (const c of cands) {
      if (ok.some(o => inside(o.dst, c.cx, c.cy) || inside(c.dst, o.cx, o.cy))) continue;
      ok.push(c); if (ok.length === 2) break;
    }
    // เรียงบนลงล่างในภาพ
    ok.sort((a, b) => (a.dst[0][1] + a.dst[2][1]) - (b.dst[0][1] + b.dst[2][1]));
    return ok.map(o => ({ H: scaleH(o.Hs, sm.f), corners: o.dst.map(p => [p[0] * sm.f, p[1] * sm.f]), quality: o.rs.med, pos: o.rs.pos.toFixed(2), small: sm }));
  }
  function inside(poly, x, y) { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

  // ---------- อ่านวงที่ระบาย ----------
  const DISK = (() => { const p = []; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 9.5) p.push([i / 3, j / 3]); return p; })();
  function ringAt(img, H, X, Y, r) {
    let s = 0;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a); let m = 255;
      for (const f of [0.85, 1, 1.15]) { const p = apply(H, X + ca * r * f, Y + sa * r * f); const v = sample(img, p[0], p[1]); if (v < m) m = v; }
      s += m;
    }
    return s / 12;
  }
  function gapAt(img, H, X, Y, px, py) {
    let s = 0;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = apply(H, X + a * px / 2, Y + b * py / 2); s += sample(img, p[0], p[1]); }
    return s / 4;
  }
  function innerAt(img, H, X, Y, r) {
    let s = 0; const rr = r * 0.6;
    for (const [a, b] of DISK) { const p = apply(H, X + a * rr, Y + b * rr); s += sample(img, p[0], p[1]); }
    return s / DISK.length;
  }
  // หาเลื่อนตำแหน่งกลุ่มวง (มม.) ให้ตรงขอบวงมากที่สุด
  function fitShift(img, H, pts, r, pitch, range) {
    let best = { dx: 0, dy: 0, s: -1e9 };
    const step = 0.25, sub = pts.length > 40 ? pts.filter((_, i) => i % 2 === 0) : pts;
    for (let dy = -range; dy <= range + 1e-9; dy += step) for (let dx = -range; dx <= range + 1e-9; dx += step) {
      let s = 0;
      for (const [X, Y] of sub) s += gapAt(img, H, X + dx, Y + dy, pitch[0], pitch[1]) - ringAt(img, H, X + dx, Y + dy, r);
      s -= (Math.abs(dx) + Math.abs(dy)) * 0.5 * sub.length; // เอนเอียงไปทางไม่เลื่อน
      if (s > best.s) best = { dx, dy, s };
    }
    return best;
  }
  function otsu(vals) {
    const bins = new Float64Array(101); for (const v of vals) bins[Math.max(0, Math.min(100, Math.round(v * 100)))]++;
    const N = vals.length; let sum = 0; for (let i = 0; i <= 100; i++) sum += i * bins[i];
    let wB = 0, sB = 0, best = 0, t = 40;
    for (let i = 0; i <= 100; i++) { wB += bins[i]; if (!wB) continue; const wF = N - wB; if (!wF) break; sB += i * bins[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; t = i; } }
    return t / 100;
  }

  function readSheet(gray, w, h, H) {
    const img = { g: gray, w, h };
    // ค่าดำอ้างอิงจากสี่เหลี่ยมดำ
    const blk = [];
    for (const [X, Y] of L.markers) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const p = apply(H, X + i, Y + j); blk.push(sample(img, p[0], p[1])); }
    const B = median(blk);
    const idPts = [].concat(...L.id), sIdShift = fitShift(img, H, idPts, L.idR, L.idPitch, 1.5);
    const cols = [0, 1, 2].map(k => fitShift(img, H, [].concat(...L.ans.slice(k * 10, k * 10 + 10)), L.ansR, L.ansPitch, 1.75));
    function fills(pts, r, pitch, sh) {
      const inner = pts.map(([X, Y]) => innerAt(img, H, X + sh.dx, Y + sh.dy, r));
      const gaps = pts.map(([X, Y]) => gapAt(img, H, X + sh.dx, Y + sh.dy, pitch[0], pitch[1]));
      return inner.map((v, i) => { const W = Math.max(gaps[i], median(gaps)); return Math.max(0, Math.min(1, (W - v) / Math.max(30, W - B))); });
    }
    const idF = fills(idPts, L.idR, L.idPitch, sIdShift);
    const setF = fills(L.set, L.setR, [8, 8], sIdShift);
    const ansF = [];
    for (let k = 0; k < 3; k++) ansF.push(...fills([].concat(...L.ans.slice(k * 10, k * 10 + 10)), L.ansR, L.ansPitch, cols[k]));
    // เกณฑ์ระบาย
    const T = Math.max(0.3, Math.min(0.55, otsu(ansF.concat(idF))));
    const answers = [], conf = [];
    for (let q = 0; q < 30; q++) {
      const v = ansF.slice(q * 4, q * 4 + 4), mx = Math.max(...v), marked = [];
      const sv = v.slice().sort((a, b) => b - a);
      v.forEach((x, i) => { if (x >= T && x >= mx * 0.55 && (x >= 0.38 || x === mx)) marked.push(i); });
      if (!marked.length && mx >= 0.22 && mx >= sv[1] * 2.5 + 0.05) marked.push(v.indexOf(mx));
      if (!marked.length) answers.push(-1); else if (marked.length > 1) answers.push(9); else answers.push(marked[0]);
      const s = v.slice().sort((a, b) => b - a); conf.push(s[0] - s[1]);
    }
    let id = '', idOk = true;
    for (let c = 0; c < 11; c++) {
      const v = idF.slice(c * 10, c * 10 + 10), mx = Math.max(...v), m = [];
      v.forEach((x, i) => { if (x >= T && x >= mx * 0.72) m.push(i); });
      if (m.length === 1) id += m[0]; else if (!m.length) id += '_'; else { id += '?'; idOk = false; }
    }
    id = id.replace(/_+$/, '');
    if (/[_?]/.test(id) || !id.length) idOk = false;
    let set = null; const sm = Math.max(...setF);
    if (sm >= T) { const o = setF.filter(x => x >= T && x >= sm * 0.72).length; set = o > 1 ? 'both' : (setF[0] >= setF[1] ? 'mid' : 'fin'); }
    return { id, idOk, set, answers, conf, T, fills: { id: idF, set: setF, ans: ansF }, shifts: { id: sIdShift, ans: cols }, black: B };
  }

  // วาดภาพกระดาษที่ตัดเอียงแล้ว (สำหรับเก็บเป็นหลักฐาน) ขนาด pxmm พิกเซลต่อมม.
  function warp(gray, w, h, H, pxmm) {
    const img = { g: gray, w, h }, W = Math.round(L.W * pxmm), Hh = Math.round(L.H * pxmm), out = new Uint8ClampedArray(W * Hh * 4);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const p = apply(H, (x + 0.5) / pxmm, (y + 0.5) / pxmm), v = sample(img, p[0], p[1]), o = (y * W + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
    }
    return { data: out, width: W, height: Hh };
  }

  return { L, homography, apply, toGray, downscale, blobs, findSheets, readSheet, warp, ringScore };
});
