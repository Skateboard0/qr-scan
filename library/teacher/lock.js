/* กล่องล็อกของหน้าครู: ลิงก์ข้อสอบ เฉลย และเฉลยปรนัย เข้ารหัสไว้ใน data.js เปิดได้ด้วยรหัสครูเท่านั้น
   รหัส → PBKDF2-SHA256 → เปิดกุญแจส่วนตัว (AES-GCM) → ECDH P-256 → เปิดข้อมูล (AES-GCM) · รหัสไม่อยู่ในไฟล์ใดของเว็บ */
(function () {
'use strict';
const S = window.crypto && crypto.subtle, te = new TextEncoder(), EC = { name: 'ECDH', namedCurve: 'P-256' };
const un = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[\s\-‐-―_]+/g, '');
const ITER = 1500000, SK = 'tlock.s', DAY = 864e5;
function lock() { // TLOCK1.<กุญแจสาธารณะ>.<salt>.<iv>.<กุญแจส่วนตัวที่ล็อกด้วยรหัส>
  const D = window.TEACHER_LOCK, p = D && String(D.lock).split('.'); if (!p || p[0] !== 'TLOCK1' || p.length !== 5) return null;
  return { pub: p[1], salt: un(p[2]), iv: un(p[3]), key: un(p[4]), eph: un(D.eph), div: un(D.iv), ct: un(D.ct) };
}
// กล่องล็อกรายวิชาที่เพิ่มทีหลัง (btech.js) ใช้กุญแจสาธารณะเดียวกัน จึงเปิดด้วยรหัสครูเดิม · กล่องใดเสียหรือโหลดไม่ได้ วิชาอื่นยังเปิดได้
async function more(k, pub) {
  const M = window.TEACHER_MORE || {}, R = await Promise.all(Object.keys(M).sort().map(async c => {
    try {
      const d = JSON.parse(new TextDecoder().decode(await unseal(k, un(M[c].eph), un(M[c].iv), un(M[c].ct), 'teacher-more.v1', pub + '|' + c)));
      return d.course[0] === c && (d.course[4].length === 8 || !d.course[4].length) ? d : null;
    } catch (e) { console.warn('เปิดกล่องวิชาไม่ได้', c); return null; }
  }));
  return R.filter(Boolean);
}
const priv = b => S.importKey('pkcs8', b, EC, false, ['deriveBits']);
async function unseal(k, ephRaw, iv, ct, info, aad) {
  const eph = await S.importKey('raw', ephRaw, EC, false, []), z = await S.deriveBits({ name: 'ECDH', public: eph }, k, 256);
  const h = await S.importKey('raw', z, 'HKDF', false, ['deriveKey']);
  const a = await S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: ephRaw, info: te.encode(info) }, h, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return S.decrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, a, ct);
}
async function read(L, k) {
  const d = JSON.parse(new TextDecoder().decode(await unseal(k, L.eph, L.div, L.ct, 'teacher-lock.v1', L.pub)));
  d.more = await more(k, L.pub);
  return d;
}
// จำเครื่องนี้: เก็บกุญแจแบบคัดลอกออกไม่ได้ใน IndexedDB ไม่เก็บตัวรหัส
function db(mode, f) {
  return new Promise((res, rej) => {
    const o = indexedDB.open('teacher-lock', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => rej(o.error);
    o.onsuccess = () => { const d = o.result, t = d.transaction('k', mode), r = f(t.objectStore('k')); t.oncomplete = () => { d.close(); res(r && r.result); }; t.onerror = t.onabort = () => { d.close(); rej(t.error); }; };
  });
}
async function forget() { try { sessionStorage.removeItem(SK); } catch (e) { } try { await db('readwrite', s => s.delete('k')); } catch (e) { } }
async function open(code, remember) {
  const L = lock(); if (!S) throw new Error('เบราว์เซอร์นี้เปิดล็อกไม่ได้ ลองเปิดด้วย Chrome หรือ Safari รุ่นใหม่');
  if (!L) throw new Error('โหลดข้อมูลไม่ครบ ลองเปิดหน้านี้ใหม่');
  const w = await S.importKey('raw', te.encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
  const a = await S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: L.salt, iterations: ITER }, w, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let raw; try { raw = await S.decrypt({ name: 'AES-GCM', iv: L.iv, additionalData: te.encode(L.pub) }, a, L.key); } catch (e) { throw new Error('รหัสไม่ถูกต้อง'); }
  const k = await priv(raw), data = await read(L, k);
  await forget();
  try { if (remember) await db('readwrite', s => s.put({ pub: L.pub, key: k, until: Date.now() + 90 * DAY }, 'k')); else sessionStorage.setItem(SK, JSON.stringify({ pub: L.pub, k: b64(raw) })); } catch (e) { }
  return data;
}
async function auto() {
  const L = lock(); if (!S || !L) return null;
  try { const s = JSON.parse(sessionStorage.getItem(SK)); if (s && s.pub === L.pub) return await read(L, await priv(un(s.k))); } catch (e) { }
  try { const r = await db('readonly', s => s.get('k')); if (r && r.pub === L.pub && r.until > Date.now()) return await read(L, r.key); if (r) await forget(); } catch (e) { }
  return null;
}
// ช่องใส่รหัส ใช้ร่วมกันทั้งหน้าครูและหน้าตรวจข้อสอบ
function form(el, done) {
  el.innerHTML = '<form class="tl"><label class="tl-l" for="tlCode">รหัสครู</label><div class="tl-r"><input id="tlCode" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><button type="button" class="btn" data-eye>ดูรหัส</button></div>' +
    '<label class="tl-c"><input type="checkbox" data-rem> จำเครื่องนี้ไว้ 90 วัน (เฉพาะเครื่องของครูเอง)</label><button class="btn main" type="submit">เปิดล็อก</button><p class="tl-m" role="alert"></p></form>';
  const f = el.firstChild, i = f.querySelector('#tlCode'), b = f.querySelector('[type=submit]'), m = f.querySelector('.tl-m');
  f.querySelector('[data-eye]').onclick = e => { i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'ดูรหัส' : 'ซ่อนรหัส'; };
  f.onsubmit = async e => {
    e.preventDefault(); if (b.disabled) return; b.disabled = true; b.textContent = 'กำลังเปิด…'; m.textContent = '';
    try { const d = await open(i.value, f.querySelector('[data-rem]').checked); i.value = ''; done(d); }
    catch (x) { m.textContent = x.message; b.disabled = false; b.textContent = 'เปิดล็อก'; i.select(); }
  };
}
window.TLock = { open, auto, forget, form, norm };
})();
