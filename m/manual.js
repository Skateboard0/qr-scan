/* ปุ่ม "โหลดคู่มือทั้งเล่ม" บนหน้าโมเดล 3 มิติทุกใบงาน
 * รหัสไฟล์ Google Drive ของคู่มือนักศึกษาแต่ละวิชา (ไฟล์เดียวกับปุ่มคู่มือในหน้าคลังสื่อ)
 * ใส่เฉพาะคู่มือนักศึกษา ห้ามใส่ไฟล์เฉลยหรือต้นฉบับ */
(function () {
  var MANUAL = {
    '0001': '1t5VtNOSeQtaUGewokB8DjU9qwgmecgcE',   // คู่มือใบงาน PDF 34 หน้า
    '0002': '1xjp1r5naKn4IE8PIPfI30gmWuAIv2xFG',   // คู่มือใบงาน PDF 34 หน้า
    '0003': '1wWP1sRquKw12wOFZcFdmB6_mMnL-kxbH',   // คู่มือใบงาน PDF 35 หน้า
    '0004': '1a6v-7eHx8sUXiwrR_pURsgukPkMTKclH',   // คู่มือใบงาน PDF 37 หน้า
    '0005': '1PJuoD9t6Jd1BSMfrDBAk9RogepqY1vIL',   // คู่มือใบงาน PDF 35 หน้า
    '1005': '1k4gcURnPnfJcZbg6blN6bAG7CkgeaZ3f',   // คู่มือใบงาน PDF 35 หน้า · มี QR
    '1014': '1D_di7WrZ4BHQY_Ph1lyJSLv0FwAt3moa',   // คู่มือใบงาน PDF 34 หน้า
    '1015': '1GvqHK9pa7LfAvy0fmkVO_1Y20rBKCctu',   // คู่มือใบงาน PDF 34 หน้า
    '2001': '1Sjvi1c573mAsVPI7RMCrFUH5Qmcm3vCf',   // คู่มือใบงาน PDF 34 หน้า
    '2002': '19EGQeu8ckcALGSG6WW5-4kmtfzdCj1zM',   // คู่มือปฏิบัติการ PDF 49 หน้า
    '2003': '15bx9GdiqxGgtLxCbO_lQkOjIW0mfHpnG',   // คู่มือปฏิบัติการ PDF 52 หน้า
    '2004': '1aPPFL1kFizzWK4v3RWewpG_uIXILGM5X',   // คู่มือปฏิบัติการ PDF 56 หน้า
    '2005': '17oyvzLiKk8fReEcFgUw2Vf70rW9I_KuC',   // คู่มือใบงาน PDF 36 หน้า
    '2006': '1J0IAEm_9LMGILpLEhoBa3jEfhC1cH-dm',   // คู่มือใบงาน PDF 35 หน้า
    '2007': '1KodmsIT14yRSoDiVzgIgNUd0VrwrwnSj',   // คู่มือใบงาน PDF 34 หน้า
    '2008': '1AskWyrY0-jW_x34LRnq7yehYOt20FWMU',   // คู่มือใบงาน PDF 55 หน้า
    '2009': '17CYFAOCaivB6R5_WRuFjYuYEoJI7ZCp2',   // คู่มือใบงาน PDF 35 หน้า
    '2010': '1UiEbXtkz0C-PXzhQrLYHA-YHTVPKzHhH',   // คู่มือใบงาน PDF 35 หน้า
    '2011': '1yr4u02k3x9SlsqRAFNMibZZBDCldTBpM',   // คู่มือใบงาน PDF 34 หน้า
    '2012': '1ZCTrSVBAz6dS1IF8gMUTjzwhww42Vu53',   // คู่มือใบงาน PDF 34 หน้า
    '2014': '1r8jCbp8XBUuAzp7zVSlctYBPSHzRaZFt',   // คู่มือใบงาน PDF 35 หน้า
    '2015': '1kisy792VeVAFORgVXxsr4oKTzVRVVEIS',   // คู่มือปฏิบัติการ PDF 42 หน้า
    '2016': '1-MJeBuwIVZxT-JAieAYRpCqmgVmaSR20',   // คู่มือใบงาน PDF 34 หน้า
    '2017': '1YmnlGWtrMgrC1lZAyFS7dukb1En0H3-K',   // คู่มือใบงาน PDF 60 หน้า
    '2018': '1hcxOBTQ84OhVw_4Q4tU43ibz0jE0Rzoo',   // คู่มือใบงาน PDF 34 หน้า
    '2019': '1T2pTk-H9K67wBDXmoXIw7mLN17f3urvh',   // คู่มือใบงาน PDF 34 หน้า
    '2020': '16Z-StUzZ6CzU91BnRE7j9qVm-PmyT_-5',   // คู่มือใบงาน PDF 34 หน้า
    '2021': '1HbcpjJ6A8xe19hc9kO90TIixAgRV5pl2',   // คู่มือใบงาน PDF 34 หน้า
    '2022': '19dbsuw1BKuZvVksHMg8mOqwfxk51xL_D',   // คู่มือใบงาน PDF 34 หน้า
    '2023': '1iqoC6UYM8mo0OBAOSd0vmS3b2ZVoHVnq',   // คู่มือใบงาน PDF 34 หน้า
    '2024': '1H6dauMAdKTlHevUgJ8v0dRKxBqfHMDnq',   // คู่มือใบงาน PDF 34 หน้า
    '2025': '1PCIcVz4YNPapZpQ6VxW00-Y2W6lZeCjc',   // คู่มือใบงาน PDF 35 หน้า
  };
  var m = location.pathname.match(/\/m\/(\d{4})\//);
  var id = m && MANUAL[m[1]];
  if (!id) return;
  var url = 'https://drive.google.com/uc?export=download&id=' + id;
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
