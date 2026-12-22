/* ปุ่ม "โหลดคู่มือทั้งเล่ม" บนหน้าโมเดล 3 มิติชุด ปวช. (m/vNNNN/) · ไฟล์ manual.pdf อยู่โฟลเดอร์เดียวกับหน้าโมเดล */
(function () {
  if (!/\/m\/v\d{4}\//.test(location.pathname)) return;
  var url = 'manual.pdf';
  var LABEL = 'โหลดคู่มือทั้งเล่ม';
  function link(cls) {
    var a = document.createElement('a');
    a.className = cls; a.href = url; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = LABEL; a.title = 'ดาวน์โหลดคู่มือทั้งเล่ม (PDF) ทุกใบงานของวิชานี้';
    return a;
  }
  function add() {
    /* แบบที่ 1: หัวใบงานมีปุ่ม "เปิด PDF" ใส่แถบคู่มือไว้ใต้หัวใบงาน */
    var hs = document.querySelectorAll('.doc-hd');
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i], pdf = h.querySelector('a.btn');
      if (!pdf || (h.nextElementSibling && h.nextElementSibling.hasAttribute('data-manual'))) continue;
      var bar = document.createElement('div');
      bar.setAttribute('data-manual', '1');
      bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 10px;padding:8px 10px;border:1px dashed rgba(127,127,127,.55);border-radius:10px;font-size:.86rem';
      var t = document.createElement('span');
      t.textContent = 'คู่มือทั้งเล่ม · รวมทุกใบงานของวิชานี้';
      var a = link(pdf.className.replace(/\bteal\b/, '').trim());
      a.style.whiteSpace = 'nowrap';
      bar.appendChild(t); bar.appendChild(a);
      h.parentNode.insertBefore(bar, h.nextSibling);
    }
    /* แบบที่ 2: แท็บใบงานมีแถวปุ่ม "เปิด PDF / ดาวน์โหลด" เพิ่มปุ่มต่อท้าย */
    var acts = document.querySelectorAll('#pane-doc .doc-act');
    for (var j = 0; j < acts.length; j++) {
      if (acts[j].querySelector('[data-manual]')) continue;
      var b = link('btn ghost'); b.setAttribute('data-manual', '1');
      acts[j].appendChild(b);
    }
  }
  function start() { add(); new MutationObserver(add).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
