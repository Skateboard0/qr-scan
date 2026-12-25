/* ตัวแทน google.script.run สำหรับหน้าโมเดลที่ย้ายมาอยู่บน GitHub Pages
 * ส่งคำขอไปที่ Apps Script ตัวกลาง (ตั้งที่อยู่ใน m/config-btech.js) แล้วคืนผลแบบเดียวกับ google.script.run */
(function () {
  if (typeof google !== 'undefined' && google.script && google.script.run) return; // เปิดผ่าน Apps Script เดิม ใช้ของจริง
  var m = location.pathname.match(/\/m\/(b\d{4})\//);
  var course = m ? m[1] : '';
  function call(fn, args, ok, fail) {
    var ep = (window.M3DB && window.M3DB.endpoint) || '';
    var bad = function (msg) { if (fail) fail(new Error(msg)); };
    if (!ep) { setTimeout(function () { bad('ระบบบันทึกคะแนนยังไม่เปิดใช้ ติดต่ออาจารย์ผู้สอน'); }, 0); return; }
    fetch(ep, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ course: course, fn: fn, args: args })
    }).then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok) { if (ok) ok(j.result); } else bad((j && j.error) || 'ส่งข้อมูลไม่สำเร็จ'); })
      .catch(function () { bad('เชื่อมต่อระบบบันทึกคะแนนไม่ได้ ลองใหม่อีกครั้ง'); });
  }
  function runner(ok, fail) {
    return new Proxy({}, {
      get: function (_, k) {
        if (k === 'withSuccessHandler') return function (h) { return runner(h, fail); };
        if (k === 'withFailureHandler') return function (h) { return runner(ok, h); };
        if (k === 'withUserObject') return function () { return runner(ok, fail); };
        if (typeof k !== 'string') return undefined;
        return function () { call(k, Array.prototype.slice.call(arguments), ok, fail); };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = { run: runner(null, null) };
})();

/* ===== ตัวช่วยจอสัมผัส (ใช้ร่วมทุกหน้าโมเดล) =====
 * 1) ปุ่ม ± ข้างช่องกรอก: แป้นตัวเลขของ iPhone และ Samsung ไม่มีเครื่องหมายลบ
 * 2) ปุ่ม − / + ข้างแถบเลื่อนที่ละเอียดเกินนิ้ว (เกิน 100 ขั้น) กดค้างเพื่อเลื่อนต่อเนื่อง
 * 3) วงมุมมองในกล้อง (วิชาสำรวจ) ไม่ทับแถบปุ่มซูม */
(function () {
  if (window.__touchHelp) return; window.__touchHelp = 1;
  var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  function css() {
    var s = document.createElement('style');
    s.textContent = '@media (max-width:940px){.stage3d .scope{bottom:62px}}' +
      '.th-pm{position:absolute;z-index:40;min-width:44px;height:36px;border:0;border-radius:9px;background:#1f6f78;color:#fff;font:700 1.05rem system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.3);touch-action:manipulation}' +
      '.th-row{display:flex;gap:6px;align-items:center}.th-row input[type=range]{flex:1;min-width:0}' +
      '.th-row button{flex:none;width:40px;height:36px;border:1.5px solid #d9cbb2;border-radius:10px;background:#f8f1e6;color:#23272b;font:700 1.1rem system-ui,sans-serif;touch-action:manipulation;user-select:none;-webkit-user-select:none}';
    document.head.appendChild(s);
  }
  function fire(e, t) { e.dispatchEvent(new Event(t, { bubbles: true })); }
  /* ± */
  var pm = null, cur = null;
  function hide() { if (pm) pm.style.display = 'none'; cur = null; }
  function place() {
    if (!cur || !pm) return; var r = cur.getBoundingClientRect(), w = document.documentElement.clientWidth || innerWidth;
    pm.style.left = Math.max(4, Math.min(w - 48, r.right - 44)) + (window.pageXOffset || 0) + 'px';
    pm.style.top = r.top - 40 + (window.pageYOffset || 0) + 'px'; pm.style.display = 'block';
  }
  function isNum(e) { return e && e.tagName === 'INPUT' && e.getAttribute('inputmode') === 'decimal' && !e.disabled; }
  if (touch) {
    document.addEventListener('focusin', function (ev) {
      if (!isNum(ev.target)) { hide(); return; }
      cur = ev.target;
      if (!pm) {
        pm = document.createElement('button'); pm.type = 'button'; pm.className = 'th-pm'; pm.textContent = '±'; pm.setAttribute('aria-label', 'สลับเครื่องหมายลบ');
        pm.addEventListener('pointerdown', function (e) { e.preventDefault(); });
        pm.addEventListener('mousedown', function (e) { e.preventDefault(); });
        pm.addEventListener('click', function () { if (!cur) return; var v = cur.value.replace(/^\s*[-−]/, ''); cur.value = v === cur.value ? '-' + v : v; fire(cur, 'input'); cur.focus({ preventScroll: true }); });
        document.body.appendChild(pm);
      }
      place();
    });
    document.addEventListener('focusout', function () { setTimeout(function () { if (!isNum(document.activeElement)) hide(); }, 150); });
    addEventListener('resize', place);
  }
  /* − / + */
  function stepper(r) {
    if (r.__th) return; r.__th = 1;
    var s = +r.step || 1, n = (r.max - r.min) / s; if (!(n > 100)) return;
    var row = document.createElement('div'); row.className = 'th-row'; r.parentNode.insertBefore(row, r);
    function mk(t, d, l) {
      var b = document.createElement('button'), tm = null; b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l);
      function go() { var v = Math.round((+r.value + d * s - r.min) / s) * s + +r.min; v = Math.max(+r.min, Math.min(+r.max, +v.toFixed(8))); if (v !== +r.value) { r.value = v; fire(r, 'input'); fire(r, 'change'); } }
      function stop() { clearTimeout(tm); clearInterval(tm); tm = null; }
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); stop(); go(); tm = setTimeout(function () { tm = setInterval(go, 60); }, 400); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (k) { b.addEventListener(k, stop); });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      return b;
    }
    row.appendChild(mk('−', -1, 'ลดทีละขั้น')); row.appendChild(r); row.appendChild(mk('+', 1, 'เพิ่มทีละขั้น'));
  }
  function scan() { var l = document.querySelectorAll('.stage3d ~ * input[type=range], #panel input[type=range]'); for (var i = 0; i < l.length; i++) stepper(l[i]); }
  function start() { css(); scan(); new MutationObserver(scan).observe(document.getElementById('panel') || document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
