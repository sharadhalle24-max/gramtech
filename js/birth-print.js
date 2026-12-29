/* Shared Official Marathi A4 Birth Form Renderer (Form 1 & Form 2)
   Used by birth-form.html (preview) AND index.html (admin view & print) */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[ch]);
  }

  function formatDisplayDate(iso) {
    if (!iso) return '___ / ___ / 20__';
    const [y, m, d] = String(iso).split('-');
    if (!y || !m || !d) return iso;
    return `${d} / ${m} / ${y}`;
  }

  function todayDisplay(dateStr) {
    const dt = dateStr ? new Date(dateStr) : new Date();
    const p = (x) => String(x).padStart(2, '0');
    return `${p(dt.getDate())} / ${p(dt.getMonth() + 1)} / ${dt.getFullYear()}`;
  }

  function digitCells(str, count) {
    const clean = String(str || '').replace(/\D/g, '');
    let html = '';
    for (let k = 0; k < count; k++) {
      html += `<div class="digit-cell">${esc(clean[k] || '')}</div>`;
    }
    return html;
  }

  function dobDigits(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).split('-');
    if (!y || !m || !d) return '';
    return `${d}${m}${y}`;
  }

  function renderOfficialBirthHtml(formType, d, opts = {}) {
    const refNo = opts.refNo || '';
    const dateLine = todayDisplay(opts.createdAt);
    const refHtml = refNo ? `<div class="a4-ref">अर्ज क्र.: ${esc(refNo)}</div>` : '';

    if (formType === 'digital_cert') {
      return `
        ${refHtml}
        <div class="a4-date">दिनांक : ${dateLine}</div>
        <div class="a4-to">
          <strong>प्रति,</strong>
          <div class="indent">मा. ग्रामपंचायत अधिकारी तथा निबंधक,<br/>जन्म व मृत्यू नोंदणी,<br/><strong>ग्रामपंचायत कार्यालय लोणी,</strong> ता. उदगीर जि. लातूर</div>
        </div>
        <div class="a4-subject">विषय : जन्म नोंदणीचे डिजिटल प्रमाणपत्र मिळण्याबाबत...</div>
        <p class="a4-body">
          <strong>महोदय,</strong><br/>
          मी, <span class="a4-blank">${esc(d.applicantName)}</span>, राहणार <strong>लोणी</strong>, आपणांस विनंती करतो / करते की, खाली नमूद केलेल्या व्यक्तीच्या जन्माची नोंद आपल्या ग्रामपंचायतीमध्ये झालेली आहे. सदर नोंदीचे डिजिटल प्रमाणपत्र मला वैयक्तिक कामासाठी आवश्यक आहे.
        </p>

        <div class="a4-sec-title">• नोंदणी तपशील :-</div>
        <table class="a4-table">
          <thead><tr><th class="col-sr">अ.क्र.</th><th class="col-lbl">तपशील</th><th>माहिती</th></tr></thead>
          <tbody>
            <tr><td class="col-sr">1</td><td class="col-lbl">व्यक्तीचे नाव</td><td class="a4-val">${esc(d.personName)}</td></tr>
            <tr><td class="col-sr">2</td><td class="col-lbl">जन्म दिनांक</td><td class="a4-val">${esc(formatDisplayDate(d.dob))}</td></tr>
            <tr><td class="col-sr">3</td><td class="col-lbl">जन्म ठिकाण</td><td class="a4-val">${esc(d.birthPlace || 'लोणी')}</td></tr>
            <tr><td class="col-sr">4</td><td class="col-lbl">नोंदणी क्रमांक (असल्यास)</td><td class="a4-val">${esc(d.regNo || '—')}</td></tr>
            <tr><td class="col-sr">5</td><td class="col-lbl">वडिलांचे नाव</td><td class="a4-val">${esc(d.fatherName)}</td></tr>
            <tr><td class="col-sr">6</td><td class="col-lbl">आईचे नाव</td><td class="a4-val">${esc(d.motherName)}</td></tr>
          </tbody>
        </table>

        <div class="a4-sec-title">• अर्जदाराचा तपशील :-</div>
        <table class="a4-table">
          <thead><tr><th class="col-sr">अ.क्र.</th><th class="col-lbl">तपशील</th><th>माहिती</th></tr></thead>
          <tbody>
            <tr><td class="col-sr">1</td><td class="col-lbl">नाव</td><td class="a4-val">${esc(d.applicantName)}</td></tr>
            <tr><td class="col-sr">2</td><td class="col-lbl">मोबाईल क्रमांक</td><td class="a4-val">${esc(d.applicantMobile)}</td></tr>
            <tr><td class="col-sr">3</td><td class="col-lbl">आधार क्रमांक</td><td class="a4-val">${esc(d.applicantAadhar)}</td></tr>
            <tr><td class="col-sr">4</td><td class="col-lbl">पत्ता</td><td class="a4-val">${esc(d.applicantAddress || 'मु.पो.लोणी ता.उदगीर जि.लातूर')}</td></tr>
            <tr><td class="col-sr">5</td><td class="col-lbl">दाखला ज्या नावाने दिला जाणार आहे त्याच्याशी अर्जदाराचे नाते</td><td class="a4-val">${esc(d.relation)}</td></tr>
          </tbody>
        </table>

        <p class="a4-body">तरी कृपया मला डिजिटल प्रमाणपत्र देण्यात यावे, ही विनंती.</p>
        <p class="a4-tip">
          <strong>*टीप :</strong> अर्जात नमूद केलेली माहिती व सोबत सादर केलेली कागदपत्रे खरी व बरोबर आहेत. त्यामध्ये कोणतीही माहिती असत्य, चुकीची अथवा दिशाभूल करणारी आढळून आल्यास, त्यासाठी मी स्वतः संपूर्णपणे जबाबदार राहीन व नियमानुसार होणाऱ्या कारवाईस पात्र राहीन, याची मला पूर्ण जाणीव आहे.
        </p>

        <div class="a4-signs">
          <div class="a4-sign-box">निबंधक सही व शिक्का</div>
          <div class="a4-sign-box">आपला विश्वासू<div class="a4-sign-sub">${esc(d.applicantName)}</div></div>
        </div>
      `;
    }

    return `
      ${refHtml}
      <div class="a4-date">दिनांक : ${dateLine}</div>
      <div class="a4-to">
        <strong>प्रति,</strong>
        <div class="indent">मा. ग्रामपंचायत अधिकारी तथा निबंधक,<br/>जन्म व मृत्यू नोंदणी,<br/><strong>ग्रामपंचायत कार्यालय लोणी,</strong> ता. उदगीर जि. लातूर</div>
      </div>
      <div class="a4-subject">विषय : जन्म नोंदणी प्रमाण पत्र मिळणे बाबत / बाळाचे नाव समाविष्ट करणे बाबत.</div>
      <p class="a4-body">
        <strong>महोदय,</strong><br/>
        मी, <span class="a4-blank">${esc(d.fatherNameMr)}</span> राहणार <strong>लोणी</strong>, लिहून देतो/देते की मला (लिंग : <strong>${esc(d.babyGender)}</strong>) अपत्य प्राप्ती झाले आहे. त्या अनुषंगाने बाळाचे नाव जन्म अहवालामध्ये / नोंदीमध्ये समाविष्ट करणे बाबत अर्ज सादर करीत आहे. अर्ज सादर करीत असताना सदर नावामध्ये किंवा नोंदणीतील इतर कोणत्याही माहितीमध्ये भविष्यात कोणताही बदल केला जाणार नाही. याची मला पूर्णतः जाणीव असून खाली नमूद केलेली माहिती अंतिम म्हणून ग्राह्य धरण्यात यावी ही विनंती.
      </p>

      <table class="a4-digit-table">
        <tbody>
          <tr>
            <td colspan="2" class="lbl-main">जन्म दिनांक (DDMMYYYY)</td>
            <td class="digit-grid digit-grid-8">${digitCells(dobDigits(d.dob), 8)}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">जन्म ठिकाण</td>
            <td class="a4-val" style="text-align:center">${esc(d.birthPlace || 'लोणी')}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">बाळाचे लिंग</td>
            <td class="a4-val">मुलगा / मुलगी / तृतीय : &nbsp; <u>${esc(d.babyGender)}</u></td>
          </tr>
          <tr>
            <td rowspan="2" class="lbl-main">बाळाचे नाव</td>
            <td class="lbl-sub">(मराठी मधून)</td>
            <td class="a4-val">${esc(d.babyNameMr)}</td>
          </tr>
          <tr>
            <td class="lbl-sub">(In English)</td>
            <td class="a4-val">${esc(d.babyNameEn)}</td>
          </tr>
          <tr>
            <td rowspan="2" class="lbl-main">वडिलांचे पूर्ण नाव</td>
            <td class="lbl-sub">(मराठी मधून)</td>
            <td class="a4-val">${esc(d.fatherNameMr)}</td>
          </tr>
          <tr>
            <td class="lbl-sub">(In English)</td>
            <td class="a4-val">${esc(d.fatherNameEn)}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">वडिलांचा आधार क्र.</td>
            <td class="digit-grid digit-grid-12">${digitCells(d.fatherAadhar, 12)}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">वडिलांचा संपर्क क्र.</td>
            <td class="digit-grid digit-grid-10">${digitCells(d.fatherMobile, 10)}</td>
          </tr>
          <tr>
            <td rowspan="2" class="lbl-main">आईचे पूर्ण नाव</td>
            <td class="lbl-sub">(मराठी मधून)</td>
            <td class="a4-val">${esc(d.motherNameMr)}</td>
          </tr>
          <tr>
            <td class="lbl-sub">(In English)</td>
            <td class="a4-val">${esc(d.motherNameEn)}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">आईचा आधार क्र.</td>
            <td class="digit-grid digit-grid-12">${digitCells(d.motherAadhar, 12)}</td>
          </tr>
          <tr>
            <td colspan="2" class="lbl-main">आईचा संपर्क क्र.</td>
            <td class="digit-grid digit-grid-10">${digitCells(d.motherMobile, 10)}</td>
          </tr>
        </tbody>
      </table>

      <p class="a4-tip" style="text-align:center;font-weight:700">
        (टिप : किमान एक संपर्क क्र. आणि किमान एक आधार असणे आवश्यक आहे. — झेरॉक्स प्रत सोबत जोडावी)
      </p>

      <div class="a4-signs">
        <div class="a4-sign-box">निबंधक सही व शिक्का</div>
        <div class="a4-sign-box">अर्जदार नाव व सही<div class="a4-sign-sub">${esc(d.fatherNameMr)}</div></div>
      </div>
    `;
  }

  global.BirthPrint = { renderOfficialBirthHtml };
})(window);
