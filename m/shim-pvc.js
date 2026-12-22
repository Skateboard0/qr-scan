/* ตัวแทน google.script.run สำหรับหน้าโมเดลที่ย้ายมาอยู่บน GitHub Pages
 * ส่งคำขอไปที่ Apps Script ตัวกลาง (ตั้งที่อยู่ใน m/config.js) แล้วคืนผลแบบเดียวกับ google.script.run */
(function () {
  if (typeof google !== 'undefined' && google.script && google.script.run) return; // เปิดผ่าน Apps Script เดิม ใช้ของจริง
  var m = location.pathname.match(/\/m\/(v\d{4})\//);
  var course = m ? m[1] : '';
  function call(fn, args, ok, fail) {
    var ep = (window.M3D && window.M3D.endpoint) || '';
    var bad = function (msg) { if (fail) fail(new Error(msg)); };
    if (!ep) { setTimeout(function () { bad('ระบบบันทึกคะแนนยังไม่เปิดใช้ ติดต่อครูผู้สอน'); }, 0); return; }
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
