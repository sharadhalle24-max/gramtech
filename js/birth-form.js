/* ============================================================
   GP Loni — Public Birth Certificate Application Wizard & Print
   Saves directly to Supabase `public.birth_applications` (anon INSERT only!)
   Pure Vanilla JS (No React, No Auth Needed)
   ============================================================ */
(function () {
  'use strict';

  const T = window.LoniTranslit || { transliterate: (s) => s, normalizeDigits: (s) => s };
  const cfg = window.SR_AUTH_CONFIG || {};
  const SUPABASE_URL = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  const SUPABASE_KEY = String(cfg.supabaseAnonKey || '').trim();

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[ch]);
  }
  function onlyDigits(s, max) {
    return T.normalizeDigits(String(s || '')).replace(/\D/g, '').slice(0, max);
  }
  function formatDisplayDate(iso) {
    if (!iso) return '___ / ___ / 20__';
    const [y, m, d] = iso.split('-');
    if (!y || !m || !d) return iso;
    return `${d} / ${m} / ${y}`;
  }
  function todayDisplay() {
    const d = new Date();
    const p = (x) => String(x).padStart(2, '0');
    return `${p(d.getDate())} / ${p(d.getMonth() + 1)} / ${d.getFullYear()}`;
  }
  function generateRefNo(type) {
    const d = new Date();
    const p = (x) => String(x).padStart(2, '0');
    const code = type === 'digital_cert' ? 'BC' : 'BN';
    const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `LONI-${code}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${rnd}`;
  }

  const state = {
    formType: null, // 'digital_cert' | 'add_baby_name'
    stepIndex: 0,
    refNo: '',
    saved: false,
    data: {
      // Form 1 (Digital Birth Certificate)
      personName: '',
      dob: '',
      birthPlace: 'लोणी',
      regNo: '',
      fatherName: '',
      motherName: '',
      applicantName: '',
      applicantMobile: '',
      applicantAadhar: '',
      applicantAddress: 'मु.पो.लोणी ता.उदगीर जि.लातूर',
      relation: '',
      // Form 2 (Add Baby Name)
      babyGender: 'मुलगा',
      babyNameMr: '',
      babyNameEn: '',
      fatherNameMr: '',
      fatherNameEn: '',
      fatherAadhar: '',
      fatherMobile: '',
      motherNameMr: '',
      motherNameEn: '',
      motherAadhar: '',
      motherMobile: '',
    },
  };

  function getTotalSteps() {
    return 3; // Both forms use 3 clean, fast mobile steps!
  }

  function showError(msg) {
    const el = $('bfError');
    if (!msg) { el.hidden = true; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function updateProgress() {
    const wrap = $('bfProgressWrap');
    if (!state.formType) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const total = getTotalSteps();
    const current = Math.min(state.stepIndex + 1, total);
    const pct = $('step-review').hidden ? (current / (total + 1)) * 100 : 100;
    $('bfProgressBar').style.width = `${pct}%`;
    $('bfProgressText').textContent = $('step-review').hidden ? `पायरी ${current} / ${total}` : 'तयार / Ready to Print';
  }

  function pickForm(type) {
    state.formType = type;
    state.stepIndex = 0;
    state.saved = false;
    state.refNo = '';
    $('step-choose').hidden = true;
    $('step-review').hidden = true;
    $('printPreviewWrap').hidden = true;
    $('bfForm').hidden = false;
    $('bfSavedBanner').hidden = true;
    $('bfSaveError').hidden = true;
    $('bfNewBtn').hidden = true;
    $('bfSavePrintBtn').hidden = false;
    $('bfEditBtn').hidden = false;
    renderStep();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderStep() {
    showError('');
    const d = state.data;
    const body = $('bfStepBody');
    const i = state.stepIndex;

    if (state.formType === 'digital_cert') {
      if (i === 0) {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>नोंदणी तपशील (भाग १)</h2>
            <p>Person details for Digital Birth Certificate</p>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">व्यक्तीचे पूर्ण नाव *</span><span class="en">Full Name of Person</span></span>
            <input id="f_personName" type="text" required value="${esc(d.personName)}" placeholder="उदा. श्रीराम बालाजी पाटील" />
          </label>
          <div class="bf-row-2">
            <label class="bf-field">
              <span class="bf-label"><span class="mr">जन्म दिनांक *</span><span class="en">Date of Birth</span></span>
              <input id="f_dob" type="date" required value="${esc(d.dob)}" />
            </label>
            <label class="bf-field">
              <span class="bf-label"><span class="mr">जन्म ठिकाण</span><span class="en">Place of Birth</span></span>
              <input id="f_birthPlace" type="text" value="${esc(d.birthPlace)}" />
            </label>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">नोंदणी क्रमांक (असल्यास)</span><span class="en">Registration Number (Optional)</span></span>
            <input id="f_regNo" type="text" value="${esc(d.regNo)}" placeholder="असल्यास लिहा / Leave blank if unknown" />
          </label>
        `;
      } else if (i === 1) {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>आई व वडिलांचे नाव</h2>
            <p>Parents' names as per birth record</p>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">वडिलांचे नाव *</span><span class="en">Father's Full Name</span></span>
            <input id="f_fatherName" type="text" required value="${esc(d.fatherName)}" placeholder="उदा. बालाजी रामराव पाटील" />
          </label>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">आईचे नाव *</span><span class="en">Mother's Full Name</span></span>
            <input id="f_motherName" type="text" required value="${esc(d.motherName)}" placeholder="उदा. सुनीता बालाजी पाटील" />
          </label>
        `;
      } else {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>अर्जदाराचा तपशील</h2>
            <p>Who is applying for this certificate?</p>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">अर्जदाराचे नाव *</span><span class="en">Applicant's Full Name</span></span>
            <input id="f_applicantName" type="text" required value="${esc(d.applicantName)}" placeholder="तुमचे पूर्ण नाव" />
          </label>
          <div class="bf-row-2">
            <label class="bf-field">
              <span class="bf-label"><span class="mr">मोबाईल क्रमांक (१० अंकी) *</span><span class="en">10-digit Mobile No.</span></span>
              <input id="f_applicantMobile" type="tel" inputmode="numeric" maxlength="10" required value="${esc(d.applicantMobile)}" placeholder="9876543210" />
            </label>
            <label class="bf-field">
              <span class="bf-label"><span class="mr">आधार क्रमांक (१२ अंकी) *</span><span class="en">12-digit Aadhaar No.</span></span>
              <input id="f_applicantAadhar" type="tel" inputmode="numeric" maxlength="12" required value="${esc(d.applicantAadhar)}" placeholder="123456789012" />
            </label>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">पत्ता</span><span class="en">Address</span></span>
            <input id="f_applicantAddress" type="text" value="${esc(d.applicantAddress)}" />
          </label>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">दाखल्यावरील व्यक्तीशी नाते *</span><span class="en">Relation to Person</span></span>
            <input id="f_relation" type="text" required value="${esc(d.relation)}" placeholder="उदा. स्वतः / वडील / आई / मुलगा" />
          </label>
        `;
        wireDigitInput('f_applicantMobile', 10);
        wireDigitInput('f_applicantAadhar', 12);
      }
    } else {
      // Form 2: Add Baby Name
      if (i === 0) {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>बाळाची माहिती</h2>
            <p>Baby details (Name will auto-translate to English)</p>
          </div>
          <div class="bf-row-2">
            <label class="bf-field">
              <span class="bf-label"><span class="mr">बाळाची जन्म दिनांक *</span><span class="en">Baby's Date of Birth</span></span>
              <input id="f_dob" type="date" required value="${esc(d.dob)}" />
            </label>
            <label class="bf-field">
              <span class="bf-label"><span class="mr">जन्म ठिकाण</span><span class="en">Place of Birth</span></span>
              <input id="f_birthPlace" type="text" value="${esc(d.birthPlace)}" />
            </label>
          </div>
          <div class="bf-field">
            <span class="bf-label"><span class="mr">बाळाचे लिंग *</span><span class="en">Baby's Gender</span></span>
            <div class="bf-pills" role="radiogroup">
              ${[['मुलगा', 'Boy'], ['मुलगी', 'Girl'], ['तृतीय', 'Other']].map(([mr, en]) => `
                <button type="button" class="bf-pill${d.babyGender === mr ? ' active' : ''}" data-gender="${mr}">${mr}<small>${en}</small></button>
              `).join('')}
            </div>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">बाळाचे नाव (मराठी मधून) *</span><span class="en">Baby Name in Marathi</span></span>
            <input id="f_babyNameMr" type="text" required value="${esc(d.babyNameMr)}" placeholder="उदा. आरव" />
          </label>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">बाळाचे नाव (In English)</span><span class="en">Baby Name in English (Auto / Editable)</span></span>
            <input id="f_babyNameEn" type="text" value="${esc(d.babyNameEn)}" placeholder="e.g. Aarav" />
          </label>
        `;
        body.querySelectorAll('[data-gender]').forEach((b) => {
          b.addEventListener('click', () => {
            state.data.babyGender = b.dataset.gender;
            body.querySelectorAll('[data-gender]').forEach((x) => x.classList.toggle('active', x === b));
          });
        });
        wireAutoTranslit('f_babyNameMr', 'f_babyNameEn');
      } else if (i === 1) {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>वडिलांची माहिती</h2>
            <p>Father's name, Aadhaar &amp; mobile number</p>
          </div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">वडिलांचे पूर्ण नाव (मराठी मधून) *</span><span class="en">Father's Full Name in Marathi</span></span>
            <input id="f_fatherNameMr" type="text" required value="${esc(d.fatherNameMr)}" placeholder="उदा. राजेश रामराव पाटील" />
          </label>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">वडिलांचे पूर्ण नाव (In English)</span><span class="en">Father's Full Name in English</span></span>
            <input id="f_fatherNameEn" type="text" value="${esc(d.fatherNameEn)}" placeholder="e.g. Rajesh Ramrao Patil" />
          </label>
          <div class="bf-row-2">
            <label class="bf-field">
              <span class="bf-label"><span class="mr">वडिलांचा आधार क्र. (१२ अंकी)</span><span class="en">Father's Aadhaar</span></span>
              <input id="f_fatherAadhar" type="tel" inputmode="numeric" maxlength="12" value="${esc(d.fatherAadhar)}" placeholder="12 digits" />
            </label>
            <label class="bf-field">
              <span class="bf-label"><span class="mr">वडिलांचा संपर्क क्र. (१० अंकी)</span><span class="en">Father's Mobile</span></span>
              <input id="f_fatherMobile" type="tel" inputmode="numeric" maxlength="10" value="${esc(d.fatherMobile)}" placeholder="10 digits" />
            </label>
          </div>
        `;
        wireAutoTranslit('f_fatherNameMr', 'f_fatherNameEn');
        wireDigitInput('f_fatherAadhar', 12);
        wireDigitInput('f_fatherMobile', 10);
      } else {
        body.innerHTML = `
          <div class="bf-q-head">
            <h2>आईची माहिती</h2>
            <p>Mother's name, Aadhaar &amp; mobile number</p>
          </div>
          <div class="bf-hint-bar">टिप: आई किंवा वडिलांपैकी किमान १ आधार क्र. (१२ अंकी) आणि १ मोबाईल क्र. (१० अंकी) आवश्यक आहे.</div>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">आईचे पूर्ण नाव (मराठी मधून) *</span><span class="en">Mother's Full Name in Marathi</span></span>
            <input id="f_motherNameMr" type="text" required value="${esc(d.motherNameMr)}" placeholder="उदा. सुनीता राजेश पाटील" />
          </label>
          <label class="bf-field">
            <span class="bf-label"><span class="mr">आईचे पूर्ण नाव (In English)</span><span class="en">Mother's Full Name in English</span></span>
            <input id="f_motherNameEn" type="text" value="${esc(d.motherNameEn)}" placeholder="e.g. Sunita Rajesh Patil" />
          </label>
          <div class="bf-row-2">
            <label class="bf-field">
              <span class="bf-label"><span class="mr">आईचा आधार क्र. (१२ अंकी)</span><span class="en">Mother's Aadhaar</span></span>
              <input id="f_motherAadhar" type="tel" inputmode="numeric" maxlength="12" value="${esc(d.motherAadhar)}" placeholder="12 digits" />
            </label>
            <label class="bf-field">
              <span class="bf-label"><span class="mr">आईचा संपर्क क्र. (१० अंकी)</span><span class="en">Mother's Mobile</span></span>
              <input id="f_motherMobile" type="tel" inputmode="numeric" maxlength="10" value="${esc(d.motherMobile)}" placeholder="10 digits" />
            </label>
          </div>
        `;
        wireAutoTranslit('f_motherNameMr', 'f_motherNameEn');
        wireDigitInput('f_motherAadhar', 12);
        wireDigitInput('f_motherMobile', 10);
      }
    }

    $('bfNextBtn').textContent = (i === getTotalSteps() - 1) ? 'अर्ज पहा / Preview →' : 'पुढे / Next →';
    updateProgress();
  }

  function wireDigitInput(id, max) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => { el.value = onlyDigits(el.value, max); });
  }

  function wireAutoTranslit(mrId, enId) {
    const mr = $(mrId), en = $(enId);
    if (!mr || !en) return;
    let touched = Boolean(en.value.trim());
    mr.addEventListener('input', () => {
      if (!touched) en.value = T.transliterate(mr.value);
    });
    en.addEventListener('input', () => { touched = Boolean(en.value.trim()); });
  }

  function captureAndValidateStep() {
    const d = state.data;
    const i = state.stepIndex;

    if (state.formType === 'digital_cert') {
      if (i === 0) {
        d.personName = $('f_personName').value.trim();
        d.dob = $('f_dob').value;
        d.birthPlace = $('f_birthPlace').value.trim() || 'लोणी';
        d.regNo = $('f_regNo').value.trim();
        if (!d.personName) { showError('कृपया व्यक्तीचे नाव लिहा / Please enter person name.'); return false; }
        if (!d.dob) { showError('कृपया जन्म दिनांक निवडा / Please select date of birth.'); return false; }
      } else if (i === 1) {
        d.fatherName = $('f_fatherName').value.trim();
        d.motherName = $('f_motherName').value.trim();
        if (!d.fatherName || !d.motherName) { showError('कृपया आई व वडिलांचे दोन्ही नाव लिहा / Enter both parents names.'); return false; }
      } else {
        d.applicantName = $('f_applicantName').value.trim();
        d.applicantMobile = onlyDigits($('f_applicantMobile').value, 10);
        d.applicantAadhar = onlyDigits($('f_applicantAadhar').value, 12);
        d.applicantAddress = $('f_applicantAddress').value.trim() || 'मु.पो.लोणी ता.उदगीर जि.लातूर';
        d.relation = $('f_relation').value.trim();
        if (!d.applicantName) { showError('कृपया अर्जदाराचे नाव लिहा / Enter applicant name.'); return false; }
        if (d.applicantMobile.length !== 10) { showError('मोबाईल क्रमांक अचूक १० अंकी असावा / Mobile must be 10 digits.'); return false; }
        if (d.applicantAadhar.length !== 12) { showError('आधार क्रमांक अचूक १२ अंकी असावा / Aadhaar must be 12 digits.'); return false; }
        if (!d.relation) { showError('कृपया नाते लिहा / Enter relation to person.'); return false; }
      }
    } else {
      if (i === 0) {
        d.dob = $('f_dob').value;
        d.birthPlace = $('f_birthPlace').value.trim() || 'लोणी';
        d.babyNameMr = $('f_babyNameMr').value.trim();
        d.babyNameEn = $('f_babyNameEn').value.trim() || T.transliterate(d.babyNameMr);
        if (!d.dob) { showError('कृपया बाळाची जन्म दिनांक निवडा / Select baby date of birth.'); return false; }
        if (!d.babyNameMr) { showError('कृपया बाळाचे नाव लिहा / Enter baby name.'); return false; }
      } else if (i === 1) {
        d.fatherNameMr = $('f_fatherNameMr').value.trim();
        d.fatherNameEn = $('f_fatherNameEn').value.trim() || T.transliterate(d.fatherNameMr);
        d.fatherAadhar = onlyDigits($('f_fatherAadhar').value, 12);
        d.fatherMobile = onlyDigits($('f_fatherMobile').value, 10);
        if (!d.fatherNameMr) { showError('कृपया वडिलांचे नाव लिहा / Enter father name.'); return false; }
        if (d.fatherAadhar && d.fatherAadhar.length !== 12) { showError('वडिलांचा आधार क्रमांक १२ अंकी असावा / Father Aadhaar must be 12 digits.'); return false; }
        if (d.fatherMobile && d.fatherMobile.length !== 10) { showError('वडिलांचा मोबाईल क्रमांक १० अंकी असावा / Father Mobile must be 10 digits.'); return false; }
      } else {
        d.motherNameMr = $('f_motherNameMr').value.trim();
        d.motherNameEn = $('f_motherNameEn').value.trim() || T.transliterate(d.motherNameMr);
        d.motherAadhar = onlyDigits($('f_motherAadhar').value, 12);
        d.motherMobile = onlyDigits($('f_motherMobile').value, 10);
        if (!d.motherNameMr) { showError('कृपया आईचे नाव लिहा / Enter mother name.'); return false; }
        if (d.motherAadhar && d.motherAadhar.length !== 12) { showError('आईचा आधार क्रमांक १२ अंकी असावा / Mother Aadhaar must be 12 digits.'); return false; }
        if (d.motherMobile && d.motherMobile.length !== 10) { showError('आईचा मोबाईल क्रमांक १० अंकी असावा / Mother Mobile must be 10 digits.'); return false; }
        const hasAnyAadhar = d.fatherAadhar.length === 12 || d.motherAadhar.length === 12;
        const hasAnyMobile = d.fatherMobile.length === 10 || d.motherMobile.length === 10;
        if (!hasAnyAadhar || !hasAnyMobile) {
          showError('किमान एक आधार क्र. (१२ अंकी) आणि एक संपर्क क्र. (१० अंकी) आवश्यक आहे / At least 1 Aadhaar & 1 Mobile required.');
          return false;
        }
      }
    }
    showError('');
    return true;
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
    const [y, m, d] = iso.split('-');
    if (!y || !m || !d) return '';
    return `${d}${m}${y}`; // DDMMYYYY (8 boxes)
  }

  function renderOfficialForm() {
    const d = state.data;
    const today = todayDisplay();
    const refHtml = state.refNo ? `<div class="a4-ref">अर्ज क्र.: ${esc(state.refNo)}</div>` : '';

    if (state.formType === 'digital_cert') {
      $('printSheet').innerHTML = `
        ${refHtml}
        <div class="a4-date">दिनांक : ${today}</div>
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
            <tr><td class="col-sr">3</td><td class="col-lbl">जन्म ठिकाण</td><td class="a4-val">${esc(d.birthPlace)}</td></tr>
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
            <tr><td class="col-sr">4</td><td class="col-lbl">पत्ता</td><td class="a4-val">${esc(d.applicantAddress)}</td></tr>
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
    } else {
      $('printSheet').innerHTML = `
        ${refHtml}
        <div class="a4-date">दिनांक : ${today}</div>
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
              <td class="a4-val" style="text-align:center">${esc(d.birthPlace)}</td>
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
  }

  function showReview() {
    $('bfForm').hidden = true;
    $('step-review').hidden = false;
    $('printPreviewWrap').hidden = false;
    $('bfConfirmBox').hidden = false;
    $('bfConfirmCheck').checked = false;
    $('bfSavePrintBtn').disabled = true;
    renderOfficialForm();
    updateProgress();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveToSupabase() {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      throw new Error('Database configuration missing.');
    }
    const refNo = state.refNo || generateRefNo(state.formType);
    state.refNo = refNo;
    const d = state.data;

    const record = state.formType === 'digital_cert'
      ? {
          ref_no: refNo,
          form_type: 'digital_cert',
          applicant_name: d.applicantName,
          subject_name: d.personName,
          mobile: d.applicantMobile,
          status: 'submitted',
          payload: {
            personName: d.personName,
            dob: d.dob,
            birthPlace: d.birthPlace,
            regNo: d.regNo,
            fatherName: d.fatherName,
            motherName: d.motherName,
            applicantName: d.applicantName,
            applicantMobile: d.applicantMobile,
            applicantAadhar: d.applicantAadhar,
            applicantAddress: d.applicantAddress,
            relation: d.relation,
          },
        }
      : {
          ref_no: refNo,
          form_type: 'add_baby_name',
          applicant_name: d.fatherNameMr,
          subject_name: `${d.babyNameMr} (${d.babyNameEn})`,
          mobile: d.fatherMobile || d.motherMobile,
          status: 'submitted',
          payload: {
            dob: d.dob,
            birthPlace: d.birthPlace,
            babyGender: d.babyGender,
            babyNameMr: d.babyNameMr,
            babyNameEn: d.babyNameEn,
            fatherNameMr: d.fatherNameMr,
            fatherNameEn: d.fatherNameEn,
            fatherAadhar: d.fatherAadhar,
            fatherMobile: d.fatherMobile,
            motherNameMr: d.motherNameMr,
            motherNameEn: d.motherNameEn,
            motherAadhar: d.motherAadhar,
            motherMobile: d.motherMobile,
          },
        };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/birth_applications`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(record),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Could not save application (${res.status}). ${txt.slice(0, 120)}`);
    }
    return refNo;
  }

  /* Wire Controls */
  document.querySelectorAll('[data-pick-form]').forEach((btn) => {
    btn.addEventListener('click', () => pickForm(btn.dataset.pickForm));
  });

  $('bfBackBtn').addEventListener('click', () => {
    if (state.stepIndex === 0) {
      state.formType = null;
      $('bfForm').hidden = true;
      $('step-choose').hidden = false;
      updateProgress();
      return;
    }
    state.stepIndex--;
    renderStep();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  $('bfNextBtn').addEventListener('click', () => {
    if (!captureAndValidateStep()) return;
    if (state.stepIndex < getTotalSteps() - 1) {
      state.stepIndex++;
      renderStep();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      showReview();
    }
  });

  $('bfEditBtn').addEventListener('click', () => {
    $('step-review').hidden = true;
    $('printPreviewWrap').hidden = true;
    $('bfForm').hidden = false;
    state.stepIndex = 0;
    renderStep();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  $('bfConfirmCheck').addEventListener('change', (e) => {
    if (!state.saved) $('bfSavePrintBtn').disabled = !e.target.checked;
  });

  $('bfSavePrintBtn').addEventListener('click', async () => {
    const btn = $('bfSavePrintBtn');
    const errEl = $('bfSaveError');
    const banEl = $('bfSavedBanner');
    errEl.hidden = true;

    if (!state.saved) {
      if (!$('bfConfirmCheck').checked) {
        errEl.textContent = 'कृपया प्रथम माहिती अचूक असल्याची खात्री चेकबॉक्स निवडा / Please tick the confirmation checkbox first.';
        errEl.hidden = false;
        return;
      }
      if (!confirm('सर्व माहिती अंतिम आहे का? जतन केल्यानंतर प्रिंट सुरू होईल.\nConfirm saving this application and opening Print?')) {
        return;
      }
      btn.disabled = true;
      btn.textContent = 'जतन होत आहे… / Saving…';
      try {
        const refNo = await saveToSupabase();
        state.saved = true;
        renderOfficialForm(); // stamp ref_no onto print sheet!
        banEl.innerHTML = `<strong>अर्ज यशस्वीरित्या जतन झाला!</strong> अर्ज क्र.: <strong>${esc(refNo)}</strong><br/><span style="font-size:11.5px">Saved securely to Gram Panchayat Loni office. Printing now…</span>`;
        banEl.hidden = false;
        $('bfConfirmBox').hidden = true;
        $('bfNewBtn').hidden = false;
        $('bfEditBtn').hidden = true;
        btn.textContent = 'पुन्हा प्रिंट करा / Print Again';
      } catch (err) {
        errEl.textContent = err?.message || 'अर्ज जतन करता आला नाही / Could not save. Check internet connection.';
        errEl.hidden = false;
        btn.disabled = !$('bfConfirmCheck').checked;
        btn.textContent = '✓ खात्री करून जतन व प्रिंट';
        return;
      } finally {
        btn.disabled = false;
      }
    }
    setTimeout(() => window.print(), 200);
  });

  $('bfNewBtn').addEventListener('click', () => {
    location.reload();
  });
})();
