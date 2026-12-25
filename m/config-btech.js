/* คลังสื่อ ป.ตรี: ที่อยู่ Apps Script ของสมุดคะแนน แยกตามวิชา (ว่าง = ยังไม่เปิด แล็บจะให้คัดลอกรหัสผลงานแทน) */
(function () {
  var E = {
    b2106: 'https://script.google.com/macros/s/AKfycbwST0fzyogJ8uE5vq3IJLYS-znGRhcxGNG3hi3aYC6BwBDD5jpMCa2r_7973X_9EADa/exec',
    b2202: '',
    b2204: '',
    b2105: '',
    b2101: '',
    b2102: '',
    b2103: '',
    b2104: '',
    b2205: '',
    b2107: '',
    b2201: '',
    b2203: '',
    b3001: '',
    b3002: ''
  };
  var m = location.pathname.match(/\/m\/(b\d{4})\//);
  window.M3DB = { endpoint: (m && E[m[1]]) || '' };
})();
