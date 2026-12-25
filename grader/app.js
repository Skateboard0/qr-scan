/* โปรแกรมตรวจกระดาษคำตอบ (ครู) — ข้อมูลทั้งหมดเก็บในเครื่องนี้ (localStorage + IndexedDB) ไม่ส่งออกไปที่ใด */
(function () {
'use strict';
const CH = ['ก', 'ข', 'ค', 'ง'];
const SETS = { mid: 'กลางภาค', fin: 'ปลายภาค' };
const SHEET_PDF = 'https://drive.google.com/file/d/1dNhB_X2lZUU7FSifaS1piGLrLx-vc6To/view';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- เก็บข้อมูล ----------
const KEY = 'grader.v1';
let DB, LAST = null;
function load() {
  try { LAST = localStorage.getItem(KEY); DB = JSON.parse(LAST) || null; } catch (e) { DB = null; }
  if (!DB || !Array.isArray(DB.quizzes)) DB = { quizzes: [], roster: {} };
  DB.roster = DB.roster || {};
}
function save() {
  try { const t = JSON.stringify(DB); localStorage.setItem(KEY, t); LAST = t; }
  catch (e) { alert('บันทึกไม่ได้: พื้นที่ในเบราว์เซอร์เต็ม ลองสำรองข้อมูลแล้วลบชุดสอบเก่า'); }
}
// เปิดหลายวิชาไว้คนละแท็บ ทุกแท็บใช้ข้อมูลชุดเดียวกัน: อีกแท็บบันทึกแล้วแท็บนี้ต้องอ่านใหม่ก่อน จะได้ไม่เขียนทับ
function sync() {
  let t = LAST; try { t = localStorage.getItem(KEY); } catch (e) { }
  if (t === LAST) return;
  closeDlg(); load(); render();
}
let idb = null;
function idbOpen() {
  if (idb) return idb;
  idb = new Promise((res, rej) => { const r = indexedDB.open('grader-img', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return idb;
}
async function imgPut(k, blob) { try { const d = await idbOpen(); await new Promise((res, rej) => { const t = d.transaction('img', 'readwrite'); t.objectStore('img').put(blob, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { } }
async function imgGet(k) { try { const d = await idbOpen(); return await new Promise(res => { const r = d.transaction('img').objectStore('img').get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
async function imgDel(k) { try { const d = await idbOpen(); d.transaction('img', 'readwrite').objectStore('img').delete(k); } catch (e) { } }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });

// ---------- ชุดเฉลยรายวิชา (ตัวเลือกเพิ่ม) ----------
// รายชื่อวิชามาจาก bank.js · เฉลยอยู่ในกล่องล็อกของหน้าครู (library/teacher/) เปิดด้วยรหัสครู (24 ธ.ค. 2569) · ไฟล์เฉลยที่ครูโหลดเองใช้แทนได้ถ้าไม่เก่ากว่า
const BKEY = 'grader.bank.v1';
const siteList = (Array.isArray(window.GRADER_COURSES) ? window.GRADER_COURSES : []).map(x => ({ code: x[0], name: x[1], level: x[2] }));
const listAll = () => BANK ? BANK.sets : siteList;
let BANK = null, SITE = null;
const BT = 'ป.ตรี'; // เฉลย ป.ตรี อยู่ในกล่องล็อกแยกรายวิชา (library/teacher/btech.js)
const toKey = t => { const a = [...String(t || '')].map(c => CH.indexOf(c)); return a.length && a.length <= 30 && a.every(x => x >= 0) ? Array.from({ length: 30 }, (_, i) => i < a.length ? a[i] : -1) : null; };
function bankParse(d) {
  if (!d || d.type !== 'grader-keybank' || !Array.isArray(d.sets)) return null;
  const sets = d.sets.filter(x => x && x.code && x.name && (toKey(x.mid) || toKey(x.fin))).map(x => ({ code: String(x.code), name: String(x.name), level: String(x.level || 'อื่น ๆ'), mid: toKey(x.mid) ? x.mid : '', fin: toKey(x.fin) ? x.fin : '' }));
  return sets.length ? { type: 'grader-keybank', v: 1, made: String(d.made || ''), sets } : null;
}
function bankLoad() {
  try { BANK = bankParse(JSON.parse(localStorage.getItem(BKEY))); } catch (e) { BANK = null; }
  if (SITE && !(BANK && BANK.made && BANK.made >= SITE.made)) BANK = SITE;
  if (SITE && BANK !== SITE) BANK.sets.push(...SITE.sets.filter(x => x.level === BT && !BANK.sets.some(y => y.code === x.code)));
}
// เปิดกล่องล็อกได้แล้ว: เฉลยอยู่ในหน่วยความจำของหน้านี้เท่านั้น ไม่เขียนลงเครื่อง
function siteUse(d) { SITE = linkParse(d.keys); const m = SITE && bankParse({ type: 'grader-keybank', sets: (d.more || []).map(x => ({ code: x.course[0], name: x.course[1], level: x.course[2], mid: x.mid, fin: x.fin })) }); if (m) SITE.sets.push(...m.sets); if (SITE) SITE.made = d.made || ''; bankLoad(); return !!SITE; }
const LOCKHTML = '<h2>🔒 ใส่รหัสครู</h2><p class="mute" style="margin:0 0 10px">เฉลยของคลังสื่อเปิดได้เฉพาะครูที่มีรหัส</p><div id="tlBox"></div>';
function lockForm(done) { TLock.form($('#tlBox'), d => { if (!siteUse(d)) return alert('เปิดเฉลยไม่สำเร็จ ลองเปิดหน้านี้ใหม่'); done(); }); }
// ถามรหัสก่อนแล้วทำงานต่อ · ครูที่มีเฉลยของตัวเองข้ามไปได้
function needKeys(next) {
  if (BANK && !(COURSE && COURSE.level === BT && !bankGet(COURSE.code))) return next();
  dialog(LOCKHTML + '<div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn" id="tlSkip">ตั้งเฉลยเอง ไม่ใช้รหัส</button><button class="btn" data-close>ยกเลิก</button></div>');
  lockForm(() => { closeDlg(); render(); next(); });
  $('#tlSkip').onclick = () => { closeDlg(); next(); };
}
function bankSave(b) {
  try { localStorage.setItem(BKEY, JSON.stringify(b)); BANK = b; return true; }
  catch (e) { alert('บันทึกชุดเฉลยไม่ได้: พื้นที่ในเบราว์เซอร์เต็ม'); return false; }
}
const bankGet = code => BANK && BANK.sets.find(x => x.code === code) || null;
const courseGet = code => listAll().find(x => x.code === code) || null;
// เปิดจากปุ่มในการ์ดรายวิชาของหน้าคลังสื่อ (?c=รหัสวิชา) = หน้าตรวจของวิชานั้นวิชาเดียว · ไม่มี ?c หรือรหัสไม่รู้จัก = หน้ารวมทุกวิชาเหมือนเดิม
const COURSE = siteList.find(x => x.code === new URLSearchParams(location.search).get('c')) || null;
const homeURL = COURSE && '../library/' + (COURSE.level === BT ? 'btech/#cb' : COURSE.level === 'ปวช.' ? 'pvc/#cv' : '#c') + COURSE.code.slice(-4);
if (COURSE) document.documentElement.dataset.level = COURSE.level === BT ? 'btech' : COURSE.level === 'ปวช.' ? 'pvc' : 'pvs';
const unb64 = t => { const b = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
// เฉลยแบบย่อ ข้อละ 2 บิต เรียงตามรายชื่อใน bank.js ใช้ทั้งในกล่องล็อกและลิงก์สำหรับครูรุ่นก่อน (#k=…)
function linkParse(t) {
  try {
    const b = unb64(t), n = b[0], L = siteList.slice(0, n); if (!n || L.length !== n || b.length !== 5 + n * 15) return null;
    let h = 2166136261; const mix = x => { h = Math.imul(h ^ x, 16777619) >>> 0; };
    L.forEach(x => { for (const c of x.code) mix(c.charCodeAt(0)); }); for (let i = 5; i < b.length; i++) mix(b[i]);
    if (h !== ((b[1] << 24 | b[2] << 16 | b[3] << 8 | b[4]) >>> 0)) return null;
    let p = 0; const take = () => { let o = ''; for (let i = 0; i < 30; i++, p++) o += CH[b[5 + (p >> 2)] >> (6 - 2 * (p & 3)) & 3]; return o; };
    return bankParse({ type: 'grader-keybank', sets: L.map(x => ({ ...x, mid: take(), fin: take() })) });
  } catch (e) { return null; }
}
function bankUnlock() {
  const m = location.hash.match(/^#k=([\w-]+)/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search); // ไม่ทิ้งเฉลยไว้ในช่องที่อยู่
  if (SITE) return; // เปิดล็อกไว้แล้ว
  const b = linkParse(m[1]);
  if (!b) return alert('ลิงก์สำหรับครูไม่ถูกต้องหรือไม่ครบ ลองกดจากลิงก์เดิมอีกครั้ง');
  if (!bankSave(b)) return;
  render();
  dialog(`<h2>พร้อมใช้แล้ว</h2><p>เครื่องนี้เลือกเฉลยได้ ${b.sets.length} วิชา กด “สร้างชุดสอบใหม่” แล้วเลือกวิชาได้เลย</p><p class="mute">ทำครั้งเดียวต่อเครื่อง อย่าส่งลิงก์นี้ให้นักศึกษา</p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn main" data-close>ตกลง</button></div>`);
}
function bankFile(file, done) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    let b = null; try { b = bankParse(JSON.parse(fr.result)); } catch (e) { }
    if (!b) return alert('ไฟล์นี้ไม่ใช่ไฟล์ชุดเฉลยรายวิชา');
    if (bankSave(b)) { alert('โหลดชุดเฉลยแล้ว ' + b.sets.length + ' วิชา'); done(); }
  };
  fr.onerror = () => alert('เปิดไฟล์ไม่ได้ ลองเลือกไฟล์อีกครั้ง');
  fr.readAsText(file);
}
function bankOptions(sel) {
  const L = listAll(), lv = [...new Set(L.map(x => x.level))];
  return `<option value="">เลือกวิชา</option>` + lv.map(l => `<optgroup label="${esc(l)}">${L.filter(x => x.level === l).map(x => `<option value="${esc(x.code)}" ${x.code === sel ? 'selected' : ''}>${esc(x.code)} ${esc(x.name)}</option>`).join('')}</optgroup>`).join('');
}
const WHICH = [['mid', 'กลางภาค'], ['fin', 'ปลายภาค'], ['both', 'ทั้งสองชุด']];
const whichSets = w => w === 'both' ? ['mid', 'fin'] : [w];
function bankDialog() {
  dialog(`<h2>ชุดเฉลยรายวิชา</h2>
   <p class="mute">${BANK ? `เครื่องนี้พร้อมใช้ ${BANK.sets.length} วิชา เลือกวิชาได้ตอนสร้างชุดสอบ` : 'เครื่องนี้ยังไม่ได้เปิดล็อกเฉลย ใส่รหัสครู หรือเลือกไฟล์เฉลยของครูเองข้างล่าง'}</p>
   <p class="mute">${SITE ? 'ถ้าแก้ข้อสอบเอง โหลดไฟล์เฉลยของครูมาใช้แทนในเครื่องนี้ได้' : 'อย่าส่งรหัสหรือไฟล์เฉลยให้นักศึกษา'}</p>
   ${BANK ? '' : '<div id="tlBox" style="margin:12px 0"></div>'}
   <label class="btn big">${BANK ? 'ใช้ไฟล์เฉลยของครูแทน' : 'เลือกไฟล์ชุดเฉลย'}<input type="file" accept=".json,application/json" id="bkFile" hidden></label>
   <div class="row" style="justify-content:flex-end;margin-top:12px">${BANK && BANK !== SITE ? '<button class="btn danger" id="bkDel">ลบออกจากเครื่องนี้</button>' : ''}${SITE ? '<button class="btn" id="tlOut">ล็อกเฉลยในเครื่องนี้</button>' : ''}<button class="btn" data-close>ปิด</button></div>`);
  if ($('#tlBox')) lockForm(() => { closeDlg(); render(); });
  if ($('#tlOut')) $('#tlOut').onclick = async () => { await TLock.forget(); SITE = null; bankLoad(); closeDlg(); render(); };
  $('#bkFile').onchange = e => bankFile(e.target.files[0], () => { closeDlg(); render(); });
  if ($('#bkDel')) $('#bkDel').onclick = () => { if (!confirm('ลบชุดเฉลยรายวิชาออกจากเครื่องนี้? ชุดสอบที่สร้างไว้แล้วไม่หาย')) return; localStorage.removeItem(BKEY); bankLoad(); closeDlg(); render(); };
}

// ---------- ตรวจคะแนน ----------
function keyFor(qz, rec) {
  const k = qz.keys || {};
  const has = s => Array.isArray(k[s]) && k[s].some(x => x >= 0);
  if (rec.set === 'mid' || rec.set === 'fin') { if (has(rec.set)) return { key: k[rec.set], set: rec.set }; }
  const av = ['mid', 'fin'].filter(has);
  if (av.length === 1) return { key: k[av[0]], set: av[0], guessed: rec.set !== av[0] };
  if (av.length === 2) return { key: k.mid, set: 'mid', guessed: true };
  return null;
}
function grade(qz, rec) {
  const kk = keyFor(qz, rec), n = qz.numQ || 30;
  if (!kk) return { score: null, total: null, right: [] };
  let score = 0, total = 0; const right = [];
  for (let q = 0; q < n; q++) {
    const k = kk.key[q]; if (!(k >= 0)) { right.push(null); continue; }
    total++; const ok = rec.ans[q] === k; if (ok) score++; right.push(ok);
  }
  return { score, total, right, set: kk.set, guessed: kk.guessed };
}
const nameOf = sid => DB.roster[sid] || '';
const ansCh = a => a === 9 ? '*' : (a >= 0 ? CH[a] : '-');

// ---------- ลิงก์ผลสอบรายคน ----------
function b64url(str) { const b = new TextEncoder().encode(str); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function studentLink(qz, rec, showKey) {
  const g = grade(qz, rec), n = qz.numQ || 30, kk = keyFor(qz, rec);
  const p = { v: 1, t: qz.name, c: qz.course || '', s: g.set || rec.set || '', i: rec.sid, n: nameOf(rec.sid), p: g.score, m: g.total,
    a: rec.ans.slice(0, n).map(a => a === 9 ? 5 : a + 1).join(''), r: g.right.map(x => x === null ? '-' : x ? '1' : '0').join(''),
    d: new Date(rec.t).toISOString().slice(0, 10) };
  if (showKey && kk) p.k = kk.key.slice(0, n).map(a => a >= 0 ? a + 1 : 0).join('');
  return new URL('r.html', location.href).href.split('#')[0] + '#' + b64url(JSON.stringify(p));
}

// ---------- หน้าจอ ----------
let route = { v: 'home' };
function go(r) { route = r; render(); window.scrollTo(0, 0); }
$('#back').onclick = () => { if (route.v === 'quiz') go({ v: 'home' }); else go({ v: 'home' }); };
function setTitle(t, back) { $('#title').textContent = t; $('#back').hidden = !back; document.title = t + ' · ตรวจกระดาษคำตอบ'; }
const Q = id => DB.quizzes.find(q => q.id === id);

function render() {
  const app = $('#app');
  if (route.v === 'quiz' && Q(route.id)) return renderQuiz(app, Q(route.id));
  if (route.v === 'roster') return renderRoster(app);
  if (route.v === 'help') return renderHelp(app);
  route = { v: 'home' }; renderHome(app);
}

function renderHome(app) {
  setTitle(COURSE ? 'ตรวจข้อสอบ ' + COURSE.name : 'ตรวจกระดาษคำตอบ', false);
  const mine = COURSE ? DB.quizzes.filter(q => q.course === COURSE.code) : DB.quizzes, others = DB.quizzes.length - mine.length;
  const list = mine.slice().sort((a, b) => b.created - a.created).map(qz => {
    const n = qz.records.length, sc = qz.records.map(r => grade(qz, r).score).filter(x => x != null);
    const avg = sc.length ? (sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1) : '–';
    const keys = ['mid', 'fin'].filter(s => qz.keys[s] && qz.keys[s].some(x => x >= 0)).map(s => SETS[s]).join(' · ') || 'ยังไม่ตั้งเฉลย';
    return `<a class="card quiz" data-q="${qz.id}"><div class="t">${esc(qz.name)}</div><div class="mute">${qz.course ? `<span class="code">${esc(qz.course)}</span> · ` : ''}${esc(keys)} · ${qz.numQ} ข้อ</div><div class="mute">ตรวจแล้ว ${n} แผ่น · เฉลี่ย ${avg}</div></a>`;
  }).join('');
  app.innerHTML = COURSE ? `
  <div class="card"><div class="mute"><span class="code">${esc(COURSE.code)}</span> · ${esc(COURSE.level)}</div><h2 style="font-size:23px">${esc(COURSE.name)}</h2>
   <p class="mute" style="margin:0 0 10px">เลือกชุดที่สอบ สร้างแยกหนึ่งชุดต่อห้อง ${BANK && bankGet(COURSE.code) ? 'เฉลยของวิชานี้เติมให้แล้ว' : '🔒 ใช้รหัสครูเพื่อเปิดเฉลย'}</p>
   <div class="grid2"><button class="btn main big" data-new="mid">+ ตรวจกลางภาค</button><button class="btn main big" data-new="fin">+ ตรวจปลายภาค</button></div></div>
  ${list || '<p class="mute" style="text-align:center">วิชานี้ยังไม่มีชุดสอบ</p>'}
  <div class="card"><h2>เครื่องมือ</h2><div class="grid2">
   <button class="btn" id="goRoster">รายชื่อนักศึกษา (${Object.keys(DB.roster).length})</button>
   <a class="btn" href="${SHEET_PDF}" target="_blank" rel="noopener">กระดาษคำตอบ PDF</a>
   <button class="btn" id="bk">สำรองข้อมูลทุกวิชา</button>
   <button class="btn" id="goHelp">วิธีใช้</button>
   <button class="btn" id="goBank">เฉลยของคลังสื่อ ${BANK ? '' : '🔒'}</button>
   <a class="btn" href="./">ชุดสอบทุกวิชา${others ? ` (อีก ${others})` : ''}</a>
   <a class="btn" href="${homeURL}">กลับคลังสื่อ ${esc(COURSE.level)}</a></div>
   <p class="mute" style="margin:10px 0 0">คะแนนและรูปที่สแกนเก็บไว้ในเบราว์เซอร์ของเครื่องนี้เท่านั้น ควรกด “สำรองข้อมูลทุกวิชา” เก็บไฟล์ไว้หลังตรวจเสร็จ</p></div>` : `
  <div class="card"><h2>ชุดสอบ</h2><p class="mute" style="margin:0 0 10px">สร้างชุดสอบหนึ่งชุดต่อการสอบหนึ่งครั้ง ตั้งเฉลย แล้วสแกนกระดาษคำตอบด้วยกล้องมือถือ</p>
   <button class="btn main big" id="newQ">+ สร้างชุดสอบใหม่</button></div>
  ${list || '<p class="mute" style="text-align:center">ยังไม่มีชุดสอบ</p>'}
  <div class="card"><h2>เครื่องมือ</h2><div class="grid2">
   <button class="btn" id="goRoster">รายชื่อนักศึกษา (${Object.keys(DB.roster).length})</button>
   <a class="btn" href="${SHEET_PDF}" target="_blank" rel="noopener">กระดาษคำตอบ PDF</a>
   <button class="btn" id="bk">สำรองข้อมูล</button>
   <label class="btn">นำเข้าข้อมูลสำรอง<input type="file" accept=".json,application/json" id="imp" hidden></label>
   <button class="btn" id="goBank">ชุดเฉลยรายวิชา ${BANK ? `(${BANK.sets.length})` : '🔒'}</button>
   <button class="btn" id="goHelp">วิธีใช้</button>
   <a class="btn" href="../library/">คลังสื่อ ปวส.</a>
   <a class="btn" href="../library/pvc/">คลังสื่อ ปวช.</a>
   <a class="btn" href="../library/btech/">คลังสื่อ ป.ตรี</a></div>
   <p class="mute" style="margin:10px 0 0">คะแนนและรูปที่สแกนเก็บไว้ในเบราว์เซอร์ของเครื่องนี้เท่านั้น ควรกด “สำรองข้อมูล” เก็บไฟล์ไว้หลังตรวจเสร็จ และใช้ไฟล์นี้ย้ายไปเครื่องอื่น</p></div>`;
  app.querySelectorAll('[data-q]').forEach(a => a.onclick = () => go({ v: 'quiz', id: a.dataset.q, tab: 'scan' }));
  app.querySelectorAll('[data-new]').forEach(b => b.onclick = () => needKeys(() => newQuiz(b.dataset.new)));
  if ($('#newQ')) $('#newQ').onclick = () => needKeys(() => newQuiz());
  $('#goRoster').onclick = () => go({ v: 'roster' });
  if ($('#goBank')) $('#goBank').onclick = bankDialog;
  $('#goHelp').onclick = () => go({ v: 'help' });
  $('#bk').onclick = backup;
  if ($('#imp')) $('#imp').onchange = e => restore(e.target.files[0]);
}

function newQuiz(set) {
  const hide = COURSE ? ' style="display:none"' : ''; // หน้าของวิชาเดียว: วิชาและรหัสกำหนดไว้แล้ว
  dialog(`<h2>ชุดสอบใหม่</h2>
   ${COURSE ? `<p style="margin:0 0 8px"><span class="code">${esc(COURSE.code)}</span> ${esc(COURSE.name)}</p>` : ''}
   ${listAll().length ? `<label class="f"${hide}><span>เลือกวิชา (ไม่บังคับ)</span><select id="nqBank">${bankOptions(COURSE ? COURSE.code : '')}</select></label>
   <div id="nqWhich" hidden><div class="seg">${WHICH.map(([k, l], i) => `<button type="button" data-w="${k}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div>
   <p class="mute" id="nqHint" style="margin:6px 0 0"></p></div>` : ''}
   <label class="f"><span>ชื่อชุดสอบ</span><input type="text" id="nqName" placeholder="เช่น สอบกลางภาค การทดสอบวัสดุ ปวส.2/1"></label>
   <label class="f"${hide}><span>รหัสวิชา (ไม่บังคับ)</span><input type="text" id="nqCourse" placeholder="เช่น 30121-2002"></label>
   <label class="f"><span>จำนวนข้อที่ใช้</span><input type="number" id="nqN" value="30" min="1" max="30"></label>
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>ยกเลิก</button><button class="btn main" id="nqOk">สร้าง</button></div>`);
  let which = set || 'mid', auto = '';
  if (listAll().length) {
    // เลือกวิชาแล้วเติมชื่อกับรหัสให้ ถ้าครูพิมพ์ชื่อเองไว้แล้วไม่ทับ
    const fill = () => {
      const b = courseGet($('#nqBank').value); $('#nqWhich').hidden = !b;
      const nm = $('#nqName'), own = nm.value.trim() && nm.value !== auto;
      auto = b ? (which === 'both' ? '' : 'สอบ' + SETS[which] + ' ') + b.name : '';
      if (!own) nm.value = auto;
      if (b) $('#nqCourse').value = b.code;
      $('#nqHint').textContent = !BANK ? 'ยังไม่ได้เปิดล็อกเฉลย ชุดสอบนี้จะยังไม่มีเฉลย ตั้งเองได้ในแท็บเฉลย' : which === 'both' ? 'ระบบเลือกเฉลยตามช่อง “ชุดข้อสอบ” ที่นักศึกษาระบาย ต้องระบายช่องนี้ทุกคน' : 'ใช้เฉลย' + SETS[which] + 'กับทุกแผ่น';
      $('#nqWhich').querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', x.dataset.w === which));
    };
    $('#nqBank').onchange = fill;
    $('#nqWhich').querySelectorAll('[data-w]').forEach(x => x.onclick = () => { which = x.dataset.w; fill(); });
    if (COURSE) fill();
  } else $('#nqName').focus();
  $('#nqOk').onclick = () => {
    const name = $('#nqName').value.trim() || (COURSE ? COURSE.name + ' ' : 'ชุดสอบ ') + new Date().toLocaleDateString('th-TH');
    const n = Math.max(1, Math.min(30, parseInt($('#nqN').value) || 30));
    const qz = { id: uid(), name, course: COURSE ? COURSE.code : $('#nqCourse').value.trim(), numQ: n, created: Date.now(), keys: { mid: Array(30).fill(-1), fin: null }, records: [] };
    const b = BANK && bankGet($('#nqBank').value);
    if (b) { qz.keys = { mid: null, fin: null }; whichSets(which).forEach(s => { qz.keys[s] = toKey(b[s]); }); }
    DB.quizzes.push(qz); save(); closeDlg(); go({ v: 'quiz', id: qz.id, tab: COURSE && b ? 'scan' : 'key' });
  };
}

// ---------- หน้าชุดสอบ ----------
function renderQuiz(app, qz) {
  setTitle(qz.name, true);
  const tab = route.tab || 'scan';
  const T = [['scan', 'สแกน'], ['key', 'เฉลย'], ['res', `คะแนน (${qz.records.length})`], ['send', 'ส่งผลให้นักศึกษา'], ['set', 'ตั้งค่า']];
  app.innerHTML = `<div class="tabs">${T.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="pane"></div>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { route.tab = b.dataset.t; render(); });
  const pane = $('#pane');
  ({ scan: paneScan, key: paneKey, res: paneRes, send: paneSend, set: paneSet })[tab](pane, qz);
}

function paneScan(pane, qz) {
  const hasKey = ['mid', 'fin'].some(s => qz.keys[s] && qz.keys[s].some(x => x >= 0));
  pane.innerHTML = `
  ${hasKey ? '' : '<div class="note" style="margin-bottom:12px">ยังไม่ได้ตั้งเฉลย สแกนเก็บไว้ก่อนได้ คะแนนจะคิดให้เองเมื่อตั้งเฉลยแล้ว</div>'}
  <div class="card"><button class="btn main big" id="openCam">📷 เปิดกล้องสแกน</button>
   <label class="btn big" style="margin-top:8px">🖼️ เลือกรูปถ่ายกระดาษคำตอบ<input type="file" accept="image/*" multiple id="pick" hidden></label>
   <div id="pickOut" class="mute" style="margin-top:8px"></div></div>
  <div class="card"><h2>ถ่ายให้อ่านแม่น</h2><ol class="how">
   <li>วางกระดาษบนพื้นเรียบ แสงสม่ำเสมอ ไม่มีเงามือบัง</li>
   <li>ให้เห็นสี่เหลี่ยมดำครบ 4 มุม และให้กระดาษเต็มจอที่สุด ถ่ายทีละชุด (ครึ่งแผ่น A4) แม่นที่สุด</li>
   <li>ถือนิ่งสักครู่ ระบบอ่านสองครั้งให้ตรงกันแล้วบันทึกเอง มีเสียงและสั่น</li>
   <li>ยกแผ่นออก แล้ววางแผ่นถัดไป สแกนรหัสเดิมซ้ำจะแทนที่ผลเดิม</li></ol></div>`;
  $('#openCam').onclick = () => Scanner.open(qz, { mode: 'grade' });
  $('#pick').onchange = e => scanFiles(qz, e.target.files, $('#pickOut'));
}

function paneKey(pane, qz) {
  const n = qz.numQ;
  const sec = s => {
    const k = qz.keys[s];
    if (!k) return `<div class="card"><h2>เฉลย${SETS[s]}</h2><p class="mute">ใช้เมื่อสอบชุดเดียวกันทั้งกลางภาคและปลายภาค หรือแยกกระดาษตามช่อง “ชุดข้อสอบ”</p><button class="btn" data-add="${s}">+ เพิ่มเฉลย${SETS[s]}</button></div>`;
    const cnt = k.slice(0, n).filter(x => x >= 0).length;
    return `<div class="card"><h2>เฉลย${SETS[s]} <span class="mute">(${cnt}/${n} ข้อ)</span></h2>
     <div class="keygrid">${Array.from({ length: 30 }, (_, q) => `<div class="kq ${q >= n ? 'off' : ''}"><b>${q + 1}</b>${CH.map((c, i) => `<button data-s="${s}" data-q="${q}" data-i="${i}" class="${k[q] === i ? 'on' : ''}">${c}</button>`).join('')}</div>`).join('')}</div>
     <label class="f"><span>หรือพิมพ์เฉลยต่อกัน เช่น กขคงก… (หรือ 1234 / abcd)</span><input type="text" data-type="${s}" value="${k.map(x => x >= 0 ? CH[x] : '-').join('').replace(/-+$/, '')}"></label>
     <div class="row"><button class="btn" data-scankey="${s}">📷 สแกนกระดาษเฉลย</button><button class="btn danger" data-del="${s}">ลบเฉลยชุดนี้</button></div></div>`;
  };
  pane.innerHTML = `<p class="mute" style="margin:0 0 10px">ระบบเลือกเฉลยตามช่อง “ชุดข้อสอบ” ที่นักศึกษาระบาย ถ้ามีเฉลยชุดเดียว ใช้ชุดนั้นกับทุกแผ่น · แก้เฉลยแล้วคะแนนคิดใหม่ให้ทันที</p>
  ${BANK ? `<div class="card"><h2>เลือกจากชุดเฉลยรายวิชา</h2><select id="kbSel" aria-label="เลือกวิชา">${bankOptions(qz.course)}</select>
   <div class="row" style="margin-top:8px">${WHICH.map(([k, l]) => `<button class="btn" data-use="${k}">ใช้เฉลย${l}</button>`).join('')}</div></div>` : '<div class="card"><button class="btn" id="kbLock">🔒 ใส่รหัสครูเพื่อเลือกเฉลยของคลังสื่อ</button></div>'}${sec('mid')}${sec('fin')}`;
  if ($('#kbLock')) $('#kbLock').onclick = () => { dialog(LOCKHTML + '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>ยกเลิก</button></div>'); lockForm(() => { closeDlg(); render(); }); };
  pane.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    const s = b.dataset.s, q = +b.dataset.q, i = +b.dataset.i; qz.keys[s][q] = qz.keys[s][q] === i ? -1 : i; save(); paneKey(pane, qz);
  });
  pane.querySelectorAll('[data-type]').forEach(inp => inp.onchange = () => {
    const s = inp.dataset.type, map = { 'ก': 0, 'ข': 1, 'ค': 2, 'ง': 3, '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3, '-': -1, '0': -1, '_': -1 };
    const arr = [...inp.value.toLowerCase().replace(/[\s,.]/g, '')].map(c => c in map ? map[c] : null).filter(x => x !== null);
    qz.keys[s] = Array.from({ length: 30 }, (_, i) => i < arr.length ? arr[i] : -1); save(); paneKey(pane, qz);
  });
  pane.querySelectorAll('[data-use]').forEach(x => x.onclick = () => {
    const b = bankGet($('#kbSel').value); if (!b) return alert('เลือกวิชาก่อน');
    const ss = whichSets(x.dataset.use), has = ['mid', 'fin'].some(s => qz.keys[s] && qz.keys[s].some(v => v >= 0));
    if (has && !confirm('แทนที่เฉลยเดิมของชุดสอบนี้ด้วยเฉลย ' + b.name + '? คะแนนที่ตรวจแล้วจะคิดใหม่')) return;
    qz.keys = { mid: null, fin: null }; ss.forEach(s => { qz.keys[s] = toKey(b[s]); });
    if (!qz.course) qz.course = b.code;
    save(); paneKey(pane, qz);
  });
  pane.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { qz.keys[b.dataset.add] = Array(30).fill(-1); save(); paneKey(pane, qz); });
  pane.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('ลบเฉลย' + SETS[b.dataset.del] + '?')) { qz.keys[b.dataset.del] = null; save(); paneKey(pane, qz); } });
  pane.querySelectorAll('[data-scankey]').forEach(b => b.onclick = () => Scanner.open(qz, { mode: 'key', set: b.dataset.scankey, done: () => render() }));
}

function stats(qz) {
  const rows = qz.records.map(r => ({ r, g: grade(qz, r) }));
  const sc = rows.map(x => x.g.score).filter(x => x != null);
  const avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null;
  return { rows, sc, avg, max: sc.length ? Math.max(...sc) : null, min: sc.length ? Math.min(...sc) : null };
}
function paneRes(pane, qz) {
  const st = stats(qz), n = qz.numQ;
  if (!qz.records.length) { pane.innerHTML = '<div class="card"><p class="mute" style="margin:0">ยังไม่มีผลสแกน</p></div>'; return; }
  const sort = route.sort || 'sid';
  const rows = st.rows.slice().sort((a, b) => sort === 'score' ? (b.g.score || 0) - (a.g.score || 0) : sort === 'time' ? b.r.t - a.r.t : a.r.sid.localeCompare(b.r.sid));
  // วิเคราะห์รายข้อ
  const item = [];
  for (let q = 0; q < n; q++) { let ok = 0, tot = 0; for (const x of st.rows) { const v = x.g.right[q]; if (v === true) ok++; if (v != null) tot++; } item.push(tot ? ok / tot : null); }
  const tot = st.rows.find(x => x.g.total != null);
  pane.innerHTML = `<div class="stats"><div><b>${qz.records.length}</b><span>แผ่น</span></div><div><b>${st.avg == null ? '–' : st.avg.toFixed(1)}</b><span>เฉลี่ย${tot ? ' / ' + tot.g.total : ''}</span></div><div><b>${st.max ?? '–'}</b><span>สูงสุด</span></div><div><b>${st.min ?? '–'}</b><span>ต่ำสุด</span></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h2>รายคน</h2><div class="seg">${[['sid', 'รหัส'], ['score', 'คะแนน'], ['time', 'ล่าสุด']].map(([k, l]) => `<button data-sort="${k}" class="${sort === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <table><thead><tr><th>รหัส / ชื่อ</th><th>ชุด</th><th style="text-align:right">คะแนน</th></tr></thead><tbody>
  ${rows.map(({ r, g }) => `<tr class="rec" data-u="${r.u}"><td><span class="num">${esc(r.sid || '—')}</span>${!r.idOk ? '<span class="tag bad">ตรวจรหัส</span>' : ''}${r.edited ? '<span class="tag">แก้แล้ว</span>' : ''}<br><span class="mute">${esc(nameOf(r.sid))}</span></td><td>${r.set ? SETS[r.set] || 'ระบายสองช่อง' : '<span class="tag">ไม่ระบาย</span>'}</td><td style="text-align:right"><b class="num" style="font-size:17px">${g.score ?? '–'}</b><span class="mute">/${g.total ?? '–'}</span></td></tr>`).join('')}
  </tbody></table><p class="mute" style="margin:8px 0 0">แตะแถวเพื่อดูรูป แก้คำตอบหรือรหัส หรือลบ</p></div>
  <div class="card"><h2>วิเคราะห์รายข้อ</h2><p class="mute" style="margin:0 0 8px">ร้อยละที่ตอบถูก ข้อสีแดงตอบถูกน้อยกว่า 30% ควรทบทวนข้อสอบหรือเฉลย</p>
  <div class="bars">${item.map((p, q) => `<div class="${p != null && p < 0.3 ? 'low' : ''}">ข้อ ${q + 1}<br><b>${p == null ? '–' : Math.round(p * 100) + '%'}</b><i style="width:${p == null ? 0 : p * 100}%"></i></div>`).join('')}</div></div>`;
  pane.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { route.sort = b.dataset.sort; paneRes(pane, qz); });
  pane.querySelectorAll('[data-u]').forEach(tr => tr.onclick = () => recordDialog(qz, tr.dataset.u, () => paneRes(pane, qz)));
}

async function recordDialog(qz, u, after) {
  const r = qz.records.find(x => x.u === u); if (!r) return;
  const g = grade(qz, r), kk = keyFor(qz, r), n = qz.numQ;
  dialog(`<h2>${esc(r.sid || 'ไม่มีรหัส')} <span class="mute">${esc(nameOf(r.sid))}</span></h2>
   <p style="margin:0 0 8px"><b style="font-size:22px">${g.score ?? '–'}</b> / ${g.total ?? '–'} · ${r.set ? SETS[r.set] || 'ระบายสองช่อง' : 'ไม่ระบายชุดข้อสอบ'}${g.guessed ? ' <span class="tag">ใช้เฉลย' + SETS[g.set] + '</span>' : ''} · <span class="mute">${new Date(r.t).toLocaleString('th-TH')}</span></p>
   <canvas class="sheet" id="rImg" width="630" height="446" hidden></canvas>
   <label class="f"><span>รหัสนักศึกษา</span><input type="text" id="rSid" inputmode="numeric" value="${esc(r.sid)}"></label>
   <label class="f"><span>ชุดข้อสอบ</span><select id="rSet"><option value="">ไม่ระบุ</option><option value="mid" ${r.set === 'mid' ? 'selected' : ''}>กลางภาค</option><option value="fin" ${r.set === 'fin' ? 'selected' : ''}>ปลายภาค</option></select></label>
   <p class="mute" style="margin:6px 0 0">คำตอบ (แตะเพื่อแก้) · เขียว = ถูก · แดง = ผิด · ขอบเขียว = เฉลย</p>
   <div class="ansgrid" id="rAns"></div>
   <div class="row" style="justify-content:space-between;margin-top:10px"><button class="btn danger" id="rDel">ลบผลนี้</button><div class="row"><button class="btn" data-close>ปิด</button><button class="btn main" id="rSave">บันทึก</button></div></div>`);
  const ans = r.ans.slice();
  const drawAns = () => {
    $('#rAns').innerHTML = Array.from({ length: n }, (_, q) => `<div class="kq"><b>${q + 1}</b>${CH.map((c, i) => {
      const mine = ans[q] === i || (ans[q] === 9 && (r.multi && r.multi[q] || []).includes(i)), key = kk && kk.key[q] === i;
      const cls = mine ? (key ? 'ok' : 'bad') : (key ? 'key' : ''); return `<button data-q="${q}" data-i="${i}" class="${cls}">${c}</button>`;
    }).join('')}${ans[q] === 9 ? '<span class="tag bad">หลายวง</span>' : ''}</div>`).join('');
    $('#rAns').querySelectorAll('button').forEach(b => b.onclick = () => { const q = +b.dataset.q, i = +b.dataset.i; ans[q] = ans[q] === i ? -1 : i; drawAns(); });
  };
  drawAns();
  $('#rSave').onclick = () => {
    const sid = $('#rSid').value.replace(/\D/g, '');
    const changed = sid !== r.sid || ans.join() !== r.ans.join() || ($('#rSet').value || null) !== r.set;
    if (changed) {
      const dup = qz.records.find(x => x !== r && x.sid === sid && sid);
      if (dup && !confirm('มีผลของรหัส ' + sid + ' อยู่แล้ว ต้องการแทนที่ผลเดิมหรือไม่?')) return;
      if (dup) { qz.records = qz.records.filter(x => x !== dup); imgDel(dup.u); }
      r.sid = sid; r.ans = ans; r.set = $('#rSet').value || null; r.idOk = /^\d+$/.test(sid); r.edited = true; save();
    }
    closeDlg(); after && after();
  };
  $('#rDel').onclick = () => { if (!confirm('ลบผลของ ' + (r.sid || 'แผ่นนี้') + '?')) return; qz.records = qz.records.filter(x => x !== r); imgDel(r.u); save(); closeDlg(); after && after(); };
  const blob = await imgGet(r.u);
  if (blob) {
    const bmp = await createImageBitmap(blob), c = $('#rImg'); if (!c) return;
    c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d'); x.drawImage(bmp, 0, 0); c.hidden = false;
    const k = bmp.width / OMR.L.W; x.lineWidth = 2;
    for (let q = 0; q < n; q++) for (let i = 0; i < 4; i++) {
      const [X, Y] = OMR.L.ans[q][i], mine = r.ans[q] === i || (r.ans[q] === 9 && (r.multi && r.multi[q] || []).includes(i)), key = kk && kk.key[q] === i;
      if (!mine && !key) continue;
      x.strokeStyle = mine ? (key ? '#1f8a4c' : '#c23a2b') : '#1f8a4c'; x.setLineDash(mine ? [] : [3, 3]);
      x.beginPath(); x.arc(X * k, Y * k, OMR.L.ansR * k * 1.35, 0, 7); x.stroke();
    }
  }
}

function paneSend(pane, qz) {
  const st = stats(qz); route.showKey = !!route.showKey;
  if (!qz.records.length) { pane.innerHTML = '<div class="card"><p class="mute" style="margin:0">ยังไม่มีผลสแกน</p></div>'; return; }
  const rows = st.rows.slice().sort((a, b) => a.r.sid.localeCompare(b.r.sid));
  pane.innerHTML = `<div class="card"><h2>นักศึกษาแต่ละคนดูได้เฉพาะคะแนนตัวเอง</h2>
   <p class="mute" style="margin:0 0 8px">แต่ละคนได้ลิงก์ของตัวเอง ข้อมูลคะแนนอยู่ในลิงก์นั้น ไม่มีหน้ารวมคะแนนทั้งห้อง ส่งลิงก์ทาง LINE ทีละคน หรือพิมพ์ใบแจ้งคะแนนที่มี QR ตัดแจก</p>
   <label class="row" style="gap:8px;margin:6px 0 10px"><input type="checkbox" id="sk" ${route.showKey ? 'checked' : ''} style="width:22px;height:22px"> ให้นักศึกษาเห็นเฉลยที่ถูกด้วย (ไม่ติ๊ก = เห็นแค่ข้อที่ตัวเองถูก/ผิด)</label>
   <div class="grid2"><button class="btn main" id="csv">ดาวน์โหลดคะแนน (Excel/CSV)</button><button class="btn" id="slip">พิมพ์ใบแจ้งคะแนน + QR</button></div></div>
  <div class="card">${rows.map(({ r, g }) => `<div class="stu"><div class="who"><b class="num">${esc(r.sid || '—')}</b><span class="mute">${esc(nameOf(r.sid))}</span></div><b>${g.score ?? '–'}/${g.total ?? '–'}</b><button class="btn" data-copy="${r.u}">คัดลอกลิงก์</button>${navigator.share ? `<button class="btn" data-share="${r.u}">แชร์</button>` : ''}</div>`).join('')}</div>`;
  $('#sk').onchange = e => { route.showKey = e.target.checked; };
  $('#csv').onclick = () => exportCSV(qz, route.showKey);
  $('#slip').onclick = () => printSlips(qz, route.showKey);
  const rec = u => qz.records.find(x => x.u === u);
  pane.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    const r = rec(b.dataset.copy), link = studentLink(qz, r, route.showKey);
    try { await navigator.clipboard.writeText(link); b.textContent = 'คัดลอกแล้ว'; } catch (e) { prompt('คัดลอกลิงก์นี้', link); }
  });
  pane.querySelectorAll('[data-share]').forEach(b => b.onclick = () => {
    const r = rec(b.dataset.share), g = grade(qz, r);
    navigator.share({ title: qz.name, text: `ผลสอบ ${qz.name} รหัส ${r.sid}: ${g.score}/${g.total} คะแนน ดูรายละเอียด`, url: studentLink(qz, r, route.showKey) }).catch(() => { });
  });
}

function paneSet(pane, qz) {
  pane.innerHTML = `<div class="card"><label class="f"><span>ชื่อชุดสอบ</span><input type="text" id="sN" value="${esc(qz.name)}"></label>
   <label class="f"><span>รหัสวิชา</span><input type="text" id="sC" value="${esc(qz.course)}"></label>
   <label class="f"><span>จำนวนข้อที่ใช้ (1–30) ข้อหลังจากนี้ไม่คิดคะแนน</span><input type="number" id="sQ" min="1" max="30" value="${qz.numQ}"></label>
   <button class="btn main" id="sSave">บันทึก</button></div>
   <div class="card"><h2>ลบชุดสอบ</h2><p class="mute">ลบเฉลยและผลสแกนทั้งหมดของชุดนี้ในเครื่องนี้ ควรดาวน์โหลดคะแนนหรือสำรองข้อมูลก่อน</p><button class="btn danger" id="sDel">ลบชุดสอบนี้</button></div>`;
  $('#sSave').onclick = () => { qz.name = $('#sN').value.trim() || qz.name; qz.course = $('#sC').value.trim(); qz.numQ = Math.max(1, Math.min(30, parseInt($('#sQ').value) || 30)); save(); render(); };
  $('#sDel').onclick = () => { if (!confirm('ลบชุดสอบ “' + qz.name + '” และผลสแกน ' + qz.records.length + ' แผ่น?')) return; qz.records.forEach(r => imgDel(r.u)); DB.quizzes = DB.quizzes.filter(x => x !== qz); save(); go({ v: 'home' }); };
}

function renderRoster(app) {
  setTitle('รายชื่อนักศึกษา', true);
  const text = Object.entries(DB.roster).sort().map(([k, v]) => k + '\t' + v).join('\n');
  app.innerHTML = `<div class="card"><h2>รายชื่อ (ใช้กับทุกชุดสอบ)</h2><p class="mute">วางจาก Excel ได้เลย บรรทัดละคน: รหัสนักศึกษา แล้วตามด้วยชื่อ-สกุล (คั่นด้วยแท็บ ช่องว่าง หรือจุลภาค) ไม่ใส่รายชื่อก็ใช้ได้ จะแสดงเฉพาะรหัส</p>
   <textarea id="ros" rows="14" placeholder="67301210001	นายสมชาย ใจดี">${esc(text)}</textarea>
   <div class="row" style="margin-top:8px"><button class="btn main" id="rSave">บันทึกรายชื่อ</button><span class="mute" id="rMsg"></span></div></div>`;
  $('#rSave').onclick = () => {
    const ro = {}; let n = 0;
    for (const line of $('#ros').value.split(/\r?\n/)) { const m = line.trim().match(/^"?(\d{5,13})"?[\s,;]+"?(.+?)"?\s*$/); if (m) { ro[m[1]] = m[2].replace(/[\t,;"]+/g, ' ').trim(); n++; } }
    DB.roster = ro; save(); $('#rMsg').textContent = 'บันทึก ' + n + ' คน';
  };
}

function renderHelp(app) {
  setTitle('วิธีใช้', true);
  app.innerHTML = `<div class="card"><h2>ขั้นตอน</h2><ol class="how">
   <li>พิมพ์ <a href="${SHEET_PDF}" target="_blank" rel="noopener">กระดาษคำตอบ 30 ข้อ</a> (A4 ได้ 2 ชุด ตัดตามเส้นประ) ใช้ได้ทุกวิชา</li>
   <li>เปิดหน้าตรวจของแต่ละวิชาได้จากปุ่ม “ตรวจกระดาษคำตอบวิชานี้” ในหน้าคลังสื่อ ปวส. ปวช. และ ป.ตรี หน้านั้นแสดงเฉพาะชุดสอบของวิชานั้น</li>
   <li>สร้างชุดสอบ ตั้งเฉลยโดยแตะ ก ข ค ง หรือพิมพ์ต่อกัน หรือระบายกระดาษเฉลยหนึ่งแผ่นแล้วกด “สแกนกระดาษเฉลย”</li>
   <li>ข้อสอบในคลังสื่อ ใส่รหัสครู เลือกวิชาตอนสร้างชุดสอบ แล้วเฉลยเติมให้ครบ ไม่ต้องตั้งเฉลยเอง ชุดสอบที่สร้างไว้แล้วไม่ต้องใส่รหัสอีก</li>
   <li>ถ้ามีข้อสอบสองชุด (กลางภาค/ปลายภาค) ใส่เฉลยทั้งสองชุด ระบบเลือกตามช่องที่นักศึกษาระบาย</li>
   <li>แท็บ “สแกน” เปิดกล้อง วางกระดาษทีละแผ่นให้เห็นสี่เหลี่ยมดำ 4 มุม ระบบบันทึกเองเมื่ออ่านได้ตรงกันสองครั้ง</li>
   <li>แท็บ “คะแนน” ดูผล แตะรายคนเพื่อดูรูปและแก้ถ้าอ่านผิด (เช่น นักศึกษาระบายรหัสไม่ครบ)</li>
   <li>แท็บ “ส่งผลให้นักศึกษา” ดาวน์โหลดคะแนนเป็นไฟล์ Excel และส่งลิงก์หรือ QR ให้นักศึกษาแต่ละคนดูคะแนนของตัวเอง</li></ol>
   <h2 style="margin-top:12px">ข้อควรรู้</h2><ol class="how">
   <li>วงที่ระบายสองวงในข้อเดียวนับเป็นผิด ข้อที่ไม่ระบายนับเป็นผิด</li>
   <li>ข้อมูลอยู่ในเบราว์เซอร์ของเครื่องนี้เท่านั้น ถ้าล้างประวัติเบราว์เซอร์ข้อมูลจะหาย สำรองข้อมูลเป็นไฟล์ไว้เสมอ</li>
   <li>ลิงก์ผลสอบของนักศึกษามีคะแนนอยู่ในตัวลิงก์ ใครได้ลิงก์ก็เปิดดูได้ จึงส่งให้เจ้าตัวทีละคน</li>
   <li>ใช้ได้ทั้ง Android (Chrome) และ iPhone (Safari) ต้องอนุญาตให้ใช้กล้อง</li></ol></div>`;
}

// ---------- ส่งออก ----------
function download(name, data, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const fnSafe = s => String(s).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
function exportCSV(qz, showKey) {
  const n = qz.numQ, q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const head = ['ลำดับ', 'รหัสนักศึกษา', 'ชื่อ-สกุล', 'ชุดข้อสอบ', 'คะแนน', 'เต็ม', 'ร้อยละ'].concat(Array.from({ length: n }, (_, i) => 'ข้อ' + (i + 1)), ['เวลาสแกน', 'ลิงก์ดูผลของนักศึกษา']);
  const rows = qz.records.slice().sort((a, b) => a.sid.localeCompare(b.sid)).map((r, i) => {
    const g = grade(qz, r);
    return [i + 1, '="' + r.sid + '"', nameOf(r.sid), r.set ? SETS[r.set] || 'สองช่อง' : '', g.score, g.total, g.total ? (g.score * 100 / g.total).toFixed(1) : '']
      .map((v, j) => j === 1 ? v : q(v)).concat(r.ans.slice(0, n).map(a => q(ansCh(a))), [q(new Date(r.t).toLocaleString('th-TH')), q(studentLink(qz, r, showKey))]).join(',');
  });
  download(fnSafe('คะแนน_' + qz.name) + '.csv', '\ufeff' + head.map(q).join(',') + '\r\n' + rows.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
}
let qrLib = null;
function loadQR() {
  if (window.qrcode) return Promise.resolve();
  if (!qrLib) qrLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  return qrLib;
}
async function printSlips(qz, showKey) {
  try { await loadQR(); } catch (e) { alert('โหลดตัวสร้าง QR ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); return; }
  let pa = $('#printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; $('#app').appendChild(pa); }
  const recs = qz.records.slice().sort((a, b) => a.sid.localeCompare(b.sid));
  pa.innerHTML = `<div class="slips">${recs.map(r => {
    const g = grade(qz, r), qr = qrcode(0, 'L'); qr.addData(studentLink(qz, r, showKey)); qr.make();
    return `<div class="slip"><div class="q">${qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true })}</div><div class="i"><div>${esc(qz.name)}${qz.course ? ' · ' + esc(qz.course) : ''}</div><b class="num">${esc(r.sid)}</b> ${esc(nameOf(r.sid))}<div class="s">${g.score ?? '–'} / ${g.total ?? '–'}</div><div>สแกน QR เพื่อดูรายข้อ</div></div></div>`;
  }).join('')}</div>`;
  setTimeout(() => window.print(), 300);
}
function backup() {
  download('สำรองข้อมูลตรวจข้อสอบ_' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(DB), 'application/json');
}
function restore(file) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const d = JSON.parse(fr.result), kb = bankParse(d);
      if (kb) { if (bankSave(kb)) { alert('ไฟล์นี้คือชุดเฉลยรายวิชา โหลดให้แล้ว ' + kb.sets.length + ' วิชา'); render(); } return; }
      if (!d || !Array.isArray(d.quizzes)) throw 0;
      let add = 0;
      for (const qz of d.quizzes) { if (!qz || !qz.id || !Array.isArray(qz.records)) continue; const ex = Q(qz.id); if (ex && !confirm('มีชุดสอบ “' + ex.name + '” อยู่แล้ว แทนที่ด้วยข้อมูลจากไฟล์?')) continue; DB.quizzes = DB.quizzes.filter(x => x.id !== qz.id); DB.quizzes.push(qz); add++; }
      Object.assign(DB.roster, d.roster || {}); save(); alert('นำเข้า ' + add + ' ชุดสอบ (รูปที่สแกนไม่รวมอยู่ในไฟล์สำรอง)'); render();
    } catch (e) { alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองของโปรแกรมนี้'); }
  };
  fr.readAsText(file);
}

// ---------- กล่องโต้ตอบ ----------
function dialog(html) { const d = $('#dlg'); $('#dlgBody').innerHTML = html; d.querySelectorAll('[data-close]').forEach(b => b.onclick = closeDlg); if (!d.open) d.showModal(); }
function closeDlg() { const d = $('#dlg'); if (d.open) d.close(); }
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) closeDlg(); });

// ---------- บันทึกผลสแกน ----------
function recordFromRead(rd) {
  const multi = {};
  rd.answers.forEach((a, q) => { if (a === 9) { const v = rd.fills.ans.slice(q * 4, q * 4 + 4); multi[q] = v.map((x, i) => x >= rd.T ? i : -1).filter(i => i >= 0); } });
  return { u: uid(), sid: rd.id.replace(/[_?]/g, ''), rawId: rd.id, idOk: rd.idOk, set: rd.set === 'mid' || rd.set === 'fin' ? rd.set : null, ans: rd.answers.slice(), multi, t: Date.now() };
}
function storeRecord(qz, rec, warpImg) {
  qz = Q(qz.id) || qz; // อีกแท็บบันทึกระหว่างสแกน ชุดสอบถูกอ่านใหม่แล้ว
  const dup = rec.sid ? qz.records.find(x => x.sid === rec.sid) : null;
  if (dup) { qz.records = qz.records.filter(x => x !== dup); imgDel(dup.u); }
  qz.records.push(rec); save();
  if (warpImg) {
    const c = document.createElement('canvas'); c.width = warpImg.width; c.height = warpImg.height;
    c.getContext('2d').putImageData(new ImageData(warpImg.data, warpImg.width, warpImg.height), 0, 0);
    c.toBlob(b => b && imgPut(rec.u, b), 'image/jpeg', 0.72);
  }
  return !!dup;
}
async function scanFiles(qz, files, out) {
  out.textContent = 'กำลังอ่าน…'; let ok = 0, fail = [];
  for (const f of files) {
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const s = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, w, h);
      const g = OMR.toGray(x.getImageData(0, 0, w, h).data, w * h), sh = OMR.findSheets(g, w, h);
      if (!sh.length) { fail.push(f.name); continue; }
      for (const s1 of sh) { const rd = OMR.readSheet(g, w, h, s1.H); storeRecord(qz, recordFromRead(rd), OMR.warp(g, w, h, s1.H, 3)); ok++; }
    } catch (e) { fail.push(f.name); }
  }
  out.innerHTML = `อ่านได้ ${ok} แผ่น` + (fail.length ? ` · อ่านไม่ได้ ${fail.length} รูป (${esc(fail.slice(0, 5).join(', '))}) ลองถ่ายใหม่ให้เห็นสี่เหลี่ยมดำครบ 4 มุม` : '') + (ok ? ' · ดูในแท็บ “คะแนน”' : '');
}

// ---------- กล้อง ----------
const Scanner = (() => {
  let qz, opt, stream, track, timer, running = false, cv, cx, last = {}, cooldown = new Map(), saved = 0, emptyFrames = 0, actx;
  const vid = $('#vid'), ov = $('#ov');
  function beep() {
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 1180; g.gain.value = 0.15; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.12); } catch (e) { }
    if (navigator.vibrate) navigator.vibrate(80);
  }
  async function open(q, o) {
    qz = q; opt = o || { mode: 'grade' }; last = {}; cooldown.clear(); saved = 0; emptyFrames = 0;
    $('#camTitle').textContent = opt.mode === 'key' ? 'สแกนกระดาษเฉลย' + SETS[opt.set] : qz.name;
    $('#camCount').textContent = ''; $('#res').classList.remove('on'); $('#hint').textContent = 'กำลังเปิดกล้อง…';
    $('#cam').classList.add('on');
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume && actx.resume(); } catch (e) { }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch (e) {
      $('#hint').textContent = 'เปิดกล้องไม่ได้ ตรวจว่าอนุญาตให้เบราว์เซอร์ใช้กล้อง หรือใช้ “เลือกรูปถ่าย” แทน'; return;
    }
    vid.srcObject = stream; track = stream.getVideoTracks()[0];
    try { await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { }
    try { const cap = track.getCapabilities ? track.getCapabilities() : {}; $('#torch').hidden = !cap.torch; } catch (e) { $('#torch').hidden = true; }
    await vid.play().catch(() => { });
    running = true; $('#hint').textContent = 'วางกระดาษคำตอบให้เห็นสี่เหลี่ยมดำครบทั้ง 4 มุม'; loop();
  }
  function close() {
    running = false; clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
    $('#cam').classList.remove('on'); render();
  }
  $('#camClose').onclick = close;
  let torchOn = false;
  $('#torch').onclick = async () => { torchOn = !torchOn; try { await track.applyConstraints({ advanced: [{ torch: torchOn }] }); } catch (e) { } };
  function drawOverlay(sheets, w, h, color) {
    const r = ov.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    ov.width = r.width * dpr; ov.height = r.height * dpr; const c = ov.getContext('2d'); c.clearRect(0, 0, ov.width, ov.height);
    const s = Math.min(ov.width / w, ov.height / h), ox = (ov.width - w * s) / 2, oy = (ov.height - h * s) / 2;
    c.lineWidth = 4 * dpr; c.strokeStyle = color; c.fillStyle = color;
    for (const sh of sheets) {
      c.beginPath(); sh.corners.forEach((p, i) => { const X = ox + p[0] * s, Y = oy + p[1] * s; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); c.stroke();
      if (sh.rd) for (let q = 0; q < 30; q++) { const a = sh.rd.answers[q]; if (a < 0 || a > 3) continue; const [X, Y] = OMR.L.ans[q][a], p = OMR.apply(sh.H, X, Y); c.beginPath(); c.arc(ox + p[0] * s, oy + p[1] * s, 5 * dpr, 0, 7); c.fill(); }
    }
  }
  const sig = rd => rd.id + '|' + rd.set + '|' + rd.answers.join('');
  function loop() {
    if (!running) return;
    const t0 = performance.now();
    try { tick(); } catch (e) { console.error(e); }
    timer = setTimeout(loop, Math.max(60, 180 - (performance.now() - t0)));
  }
  function tick() {
    const w = vid.videoWidth, h = vid.videoHeight; if (!w || !h) return;
    if (!cv) { cv = document.createElement('canvas'); }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cx = cv.getContext('2d', { willReadFrequently: true }); }
    cx.drawImage(vid, 0, 0, w, h);
    const g = OMR.toGray(cx.getImageData(0, 0, w, h).data, w * h);
    const sheets = OMR.findSheets(g, w, h);
    if (!sheets.length) {
      drawOverlay([], w, h, '#fff');
      if (++emptyFrames >= 3) { cooldown.clear(); last = {}; }
      if (emptyFrames === 3 && !$('#res').classList.contains('on')) $('#hint').textContent = 'วางกระดาษคำตอบให้เห็นสี่เหลี่ยมดำครบทั้ง 4 มุม';
      return;
    }
    emptyFrames = 0;
    const done = [];
    sheets.forEach((sh, k) => {
      sh.rd = OMR.readSheet(g, w, h, sh.H);
      const s = sig(sh.rd), slot = 'k' + k;
      if (cooldown.has(sh.rd.id + '|' + k) || cooldown.has(s)) { sh.state = 'done'; return; }
      if (last[slot] === s) { sh.state = 'ok'; done.push(sh); } else { last[slot] = s; sh.state = 'wait'; }
    });
    drawOverlay(sheets, w, h, done.length ? '#2ecc71' : sheets.every(s => s.state === 'done') ? '#7fd1ff' : '#ffd24a');
    if (!done.length) { $('#hint').textContent = sheets.every(s => s.state === 'done') ? 'บันทึกแล้ว ยกแผ่นออกแล้ววางแผ่นถัดไป' : 'ถือนิ่ง ๆ กำลังอ่าน…'; return; }
    for (const sh of done) {
      const rd = sh.rd; cooldown.set(sig(rd), 1); cooldown.set(rd.id + '|' + sheets.indexOf(sh), 1);
      if (opt.mode === 'key') {
        const key = rd.answers.map(a => a >= 0 && a <= 3 ? a : -1);
        qz.keys[opt.set] = key; save(); beep();
        const cnt = key.filter(x => x >= 0).length;
        showRes(`<div class="sc">เฉลย${SETS[opt.set]}</div><p style="margin:6px 0">อ่านได้ ${cnt} ข้อ: ${esc(key.map(x => x >= 0 ? CH[x] : '-').join('').replace(/-+$/, ''))}</p><button class="btn main" id="kDone">เสร็จ ไปตรวจเฉลย</button>`);
        $('#kDone').onclick = () => { route.tab = 'key'; close(); };
        return;
      }
      const rec = recordFromRead(rd), rep = storeRecord(qz, rec, OMR.warp(g, w, h, sh.H, 3)), gr = grade(qz, rec); saved++; beep();
      $('#camCount').textContent = 'บันทึก ' + saved;
      const warn = [];
      if (!rec.idOk) warn.push('อ่านรหัสไม่ครบ (' + esc(rd.id || 'ว่าง') + ') แก้ได้ในแท็บคะแนน');
      if (!rec.set) warn.push('ไม่ได้ระบายชุดข้อสอบ');
      if (rec.ans.some(a => a === 9)) warn.push('มีข้อระบายหลายวง ' + rec.ans.map((a, q) => a === 9 ? q + 1 : 0).filter(Boolean).join(', '));
      if (rep) warn.push('แทนที่ผลเดิมของรหัสนี้');
      showRes(`<div class="row" style="justify-content:space-between;align-items:flex-end"><div><div class="num" style="font-size:18px">${esc(rec.sid || '—')}</div><div class="mute">${esc(nameOf(rec.sid))}${rec.set ? ' · ' + SETS[rec.set] : ''}</div></div><div class="sc">${gr.score ?? '–'}<small>/${gr.total ?? '–'}</small></div></div>${warn.length ? `<div style="margin-top:6px;color:var(--warn);font-size:14px">${warn.join('<br>')}</div>` : ''}`);
    }
    $('#hint').textContent = 'บันทึกแล้ว ยกแผ่นออกแล้ววางแผ่นถัดไป';
  }
  function showRes(html) { const r = $('#res'); r.innerHTML = html; r.classList.add('on'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) close(); });
  return { open, close };
})();

load();
// ถ้าเครื่องนี้จำไว้หรือเปิดล็อกในแท็บนี้แล้ว ไม่ต้องใส่รหัสซ้ำ
Promise.race([TLock.auto(), new Promise(r => setTimeout(r, 1500))]).catch(() => null).then(d => { if (d) siteUse(d); else bankLoad(); render(); bankUnlock(); });
window.addEventListener('hashchange', bankUnlock);
window.addEventListener('storage', e => { if (e.key === KEY) sync(); else if (e.key === BKEY) { bankLoad(); render(); } });
window.addEventListener('pageshow', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();
