/* ============================================================
   Gram Panchayat Loni — Namuna No. 8 & 9 App Controller
   Pure Vanilla JS (No React) — Bilingual (Marathi + English below)
   ============================================================ */
(function () {
  'use strict';

  const S = window.LoniStore;
  const A = window.SRAuth;
  const T = window.LoniTranslit;
  const C = window.LoniCharts;
  const { escapeHtml: esc, formatINR, formatCompactINR, calcN8, calcN9, num } = S;

  const PAGE_SIZE = 40;

  const state = {
    view: 'dashboard',
    n8: { search: '', filter: 'all', sort: 'sr_asc', page: 1 },
    n9: { search: '', filter: 'all', sort: 'sr_asc', page: 1 },
    selectedN8Id: null,
    selectedN9Id: null,
    extractProp: '2',
    extractMode: 'n8',
    quickReceiptId: null,
    lastFocused: null,
  };

  const VIEW_TITLES = {
    dashboard: { mr: 'डॅशबोर्ड', en: 'Dashboard Overview — Separate Namuna No. 8 & Namuna No. 9' },
    namuna8: { mr: 'नमुना नं. ८ — कर आकारणी नोंदवही', en: 'Namuna No. 8 — Tax Assessment Register' },
    namuna9: { mr: 'नमुना नं. ९ — मागणी, वसुली व बाकी नोंदवही', en: 'Namuna No. 9 — Demand, Collection, Rebate & Balance Register' },
    entry: { mr: 'स्वतंत्र डेटा नोंदणी (न.८ / न.९)', en: 'Separate Data Entry — Namuna No. 8 | Namuna No. 9' },
    extract: { mr: 'स्वतंत्र उतारा व प्रिंट (न.८ / न.९)', en: 'Printable Bilingual Extract — Namuna No. 8 or Namuna No. 9' },
    births: { mr: 'ऑनलाईन जन्म अर्ज', en: 'Saved Public Birth Certificate Applications' },
    users: { mr: 'वापरकर्ता व्यवस्थापन', en: 'Admin User Management & Access Roles' },
  };

  /* -------------------- Utilities -------------------- */
  function $(id) { return document.getElementById(id); }

  function debounce(fn, ms) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  function showToast(mr, en, tone = 'ok') {
    const stack = $('toastStack');
    const el = document.createElement('div');
    el.className = 'toast' + (tone === 'error' ? ' is-error' : tone === 'warn' ? ' is-warn' : '');
    el.innerHTML = `<strong>${esc(mr)}</strong><span class="en">${esc(en)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function propSortKey(p) {
    const s = String(p || '').trim();
    const m = s.match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : 999999;
  }

  function compareProps(a, b) {
    const ka = propSortKey(a), kb = propSortKey(b);
    if (ka !== kb) return ka - kb;
    return String(a || '').localeCompare(String(b || ''), 'en');
  }

  function biCell(mr, en, opts = {}) {
    const mrStr = String(mr ?? '').trim();
    const enStr = String(en ?? '').trim();
    if (!mrStr && !enStr) {
      return `<div class="cell-bi"><span class="mr is-empty">— रिक्त</span><span class="en">Empty</span></div>`;
    }
    const cls = opts.emptyWarn && !mrStr ? ' is-empty' : '';
    return `<div class="cell-bi"><span class="mr${cls}">${esc(mrStr || '—')}</span><span class="en">${esc(enStr || '—')}</span></div>`;
  }

  function avatarBadge(nameEn, nameMr, idxSeed) {
    const clean = String(nameEn || nameMr || '?').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    let init = (parts[0]?.[0] || '?');
    if (parts.length > 1 && /^[A-Za-z]/.test(parts[1])) init += parts[1][0];
    init = init.toUpperCase().slice(0, 2);
    const tone = Math.abs(String(idxSeed || clean).split('').reduce((a, ch) => a + ch.charCodeAt(0), 0)) % 5;
    return `<div class="avatar-circle avatar-${tone}" aria-hidden="true">${esc(init)}</div>`;
  }

  function applyTheme(mode) {
    const theme = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    $('themeLightBtn')?.classList.toggle('active', theme === 'light');
    $('themeDarkBtn')?.classList.toggle('active', theme === 'dark');
    $('mobThemeLightBtn')?.classList.toggle('active', theme === 'light');
    $('mobThemeDarkBtn')?.classList.toggle('active', theme === 'dark');
    try { localStorage.setItem('gp_loni_theme', theme); } catch { }
  }

  function mobInitial(nameMr, nameEn) {
    const clean = String(nameMr || nameEn || '').trim();
    if (!clean) return '•';
    try {
      if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const seg = new Intl.Segmenter('mr', { granularity: 'grapheme' });
        const first = seg.segment(clean)[Symbol.iterator]().next();
        if (first && first.value) return first.value.segment.toUpperCase();
      }
    } catch { }
    return Array.from(clean)[0].toUpperCase();
  }

  function mobAvatarTone(seed) {
    const tones = ['peach', 'sky', 'lime', 'lav'];
    const sum = Math.abs(String(seed || '0').split('').reduce((a, ch) => a + ch.charCodeAt(0), 0));
    return tones[sum % tones.length];
  }

  function openMobMoreSheet() {
    const sheet = $('mobMoreSheet');
    if (!sheet) return;
    sheet.hidden = false;
    $('mobMoreBtn')?.setAttribute('aria-expanded', 'true');
  }

  function closeMobMoreSheet() {
    const sheet = $('mobMoreSheet');
    if (!sheet) return;
    sheet.hidden = true;
    $('mobMoreBtn')?.setAttribute('aria-expanded', 'false');
  }

  function pastelCardHtml({ tone, iconSvg, titleMr, titleEn, countLabel, valText, targetNav, targetFilter }) {
    const tag = targetNav ? 'button' : 'div';
    const attrs = targetNav ? `type="button" data-card-nav="${esc(targetNav)}" data-card-filter="${esc(targetFilter || 'all')}"` : '';
    return `
      <${tag} class="pastel-card tone-${tone}" ${attrs}>
        <div class="pastel-icon" aria-hidden="true">${iconSvg}</div>
        <div class="pastel-body">
          <div class="pastel-title">${esc(titleMr)}</div>
          <div class="pastel-title-en">${esc(titleEn)}</div>
          <div class="pastel-stats">
            <span class="pastel-count">${countLabel}</span>
            <span class="pastel-val">${valText}</span>
          </div>
        </div>
      </${tag}>
    `;
  }

  const ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  };

  function statusBadge(status) {
    const map = {
      paid: { cls: 'badge-paid', mr: 'पूर्ण भरले', en: 'Paid' },
      partial: { cls: 'badge-partial', mr: 'अंशतः भरले', en: 'Partial' },
      pending: { cls: 'badge-pending', mr: 'बाकी', en: 'Pending' },
      zero: { cls: 'badge-zero', mr: 'शून्य कर', en: 'Zero Tax' },
    };
    const m = map[status] || map.pending;
    return `<span class="badge ${m.cls}"><span>${m.mr}</span><span class="en">${m.en}</span></span>`;
  }

  function sanitizeDigits(val, maxLen) {
    return T.normalizeDigits(String(val || '')).replace(/\D/g, '').slice(0, maxLen);
  }

  function sanitizeMobile(val) {
    return sanitizeDigits(val, 10);
  }

  function sanitizeAadhar(val) {
    return sanitizeDigits(val, 12);
  }

  function validateMobileInput(inputEl, warnEl) {
    const cleaned = sanitizeMobile(inputEl.value);
    if (inputEl.value !== cleaned) inputEl.value = cleaned;
    const ok = cleaned === '' || cleaned.length === 10;
    if (warnEl) {
      warnEl.textContent = ok
        ? ''
        : `मोबाईल नंबर अचूक १० अंकी असावा (${cleaned.length}/10) / Mobile must be exactly 10 digits`;
    }
    inputEl.setCustomValidity(ok ? '' : 'Mobile number must be exactly 10 digits');
    return ok;
  }

  function validateAadharInput(inputEl, warnEl) {
    const cleaned = sanitizeAadhar(inputEl.value);
    if (inputEl.value !== cleaned) inputEl.value = cleaned;
    const ok = cleaned === '' || cleaned.length === 12;
    if (warnEl) {
      warnEl.textContent = ok
        ? ''
        : `आधार नंबर अचूक १२ अंकी असावा (${cleaned.length}/12) / Aadhaar must be exactly 12 digits`;
    }
    inputEl.setCustomValidity(ok ? '' : 'Aadhaar number must be exactly 12 digits');
    return ok;
  }

  const GENDER_MR = { Male: 'पुरुष', Female: 'स्त्री', Other: 'इतर', Org: 'संस्था' };
  const CATEGORY_MR = { OPEN: 'खुला', OBC: 'इ.मा.व.', SC: 'अ.जा.', ST: 'अ.ज.', 'VJ/NT': 'वि.भ.', SBC: 'वि.मा.प्र.', EWS: 'आ.दु.घ.' };

  function genderCatCell(r) {
    const g = r.gender || '';
    const c = r.category || '';
    if (!g && !c) return `<div class="cell-bi"><span class="mr" style="color:var(--text-en)">—</span><span class="en">Not set</span></div>`;
    const mrTop = [g ? (GENDER_MR[g] || g) : '', c ? (CATEGORY_MR[c] || c) : ''].filter(Boolean).join(' · ');
    const enBot = [g, c].filter(Boolean).join(' · ');
    return `<div class="cell-bi"><span class="mr">${esc(mrTop)}</span><span class="en">${esc(enBot)}</span></div>`;
  }

  function relLineHtml(r) {
    if (!r.relType && !r.relNameMr) return '';
    const txt = [r.relType || '', r.relNameMr || ''].filter(Boolean).join(' ');
    const enTxt = r.relNameEn && r.relNameEn !== r.relNameMr ? ` (${r.relNameEn})` : '';
    return `<span class="money-sub" style="color:var(--accent)">${esc(txt + enTxt)}</span>`;
  }

  function todayISO() {
    const d = new Date();
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /* -------------------- Navigation -------------------- */
  function setView(viewName, opts = {}) {
    if (!VIEW_TITLES[viewName]) viewName = 'dashboard';
    if (viewName === 'entry' && !A.canWrite()) viewName = 'dashboard';
    if (viewName === 'users' && !A.isAdmin()) viewName = 'dashboard';
    state.view = viewName;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });

    $('pageTitleMr').textContent = VIEW_TITLES[viewName].mr;
    $('pageTitleEn').innerHTML = `नोंदणी विभाग &rsaquo; <span class="crumb-accent">${esc(VIEW_TITLES[viewName].en)}</span>`;

    // Sync mobile header & floating bottom dock (Mockup A & B — NO Option C)
    const isSubView = ['entry', 'extract', 'births', 'users'].includes(viewName);
    document.body.classList.toggle('mob-sub-view', isSubView);
    if ($('mobSubTitleMr')) $('mobSubTitleMr').textContent = VIEW_TITLES[viewName].mr;
    if ($('mobSubTitleEn')) $('mobSubTitleEn').textContent = VIEW_TITLES[viewName].en;
    document.querySelectorAll('.mob-dock-btn[data-mob-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mobNav === viewName);
    });
    const moreActive = ['births', 'extract', 'users'].includes(viewName);
    $('mobMoreBtn')?.classList.toggle('active', moreActive);

    closeSidebar();
    closeMobMoreSheet();

    if (opts.filter) {
      if (viewName === 'namuna8') { state.n8.filter = opts.filter; state.n8.page = 1; }
      if (viewName === 'namuna9') { state.n9.filter = opts.filter; state.n9.page = 1; }
    }
    if (opts.search !== undefined) {
      if (viewName === 'namuna8') {
        state.n8.search = opts.search;
        $('searchN8').value = opts.search;
        if ($('mobSearchN8')) $('mobSearchN8').value = opts.search;
        state.n8.page = 1;
      }
      if (viewName === 'namuna9') {
        state.n9.search = opts.search;
        $('searchN9').value = opts.search;
        if ($('mobSearchN9')) $('mobSearchN9').value = opts.search;
        state.n9.page = 1;
      }
    }
    if (opts.extractMode) {
      state.extractMode = opts.extractMode;
    }
    if (opts.extractProp) {
      state.extractProp = opts.extractProp;
    }

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderActiveView() {
    updateSidebarBadges();
    switch (state.view) {
      case 'dashboard': renderDashboard(); break;
      case 'namuna8': renderNamuna8(); break;
      case 'namuna9': renderNamuna9(); break;
      case 'entry': renderEntryView(); break;
      case 'extract': renderExtract(); break;
      case 'births': renderBirthsView(); break;
      case 'users': renderUsersView(); break;
    }
  }

  function applyRoleUI() {
    const canWrite = A.canWrite();
    const isAdmin = A.isAdmin();

    // Hide write/entry controls for Read-Only (viewer) role
    const navEntry = document.querySelector('.nav-item[data-view="entry"]');
    if (navEntry) navEntry.hidden = !canWrite;
    if ($('quickAddBtn')) $('quickAddBtn').hidden = !canWrite;
    if ($('quickReceiptBtn')) $('quickReceiptBtn').hidden = !canWrite;
    if ($('addN8Btn')) $('addN8Btn').hidden = !canWrite;
    if ($('addN9Btn')) $('addN9Btn').hidden = !canWrite;

    // Show User Management tab strictly to admins
    if ($('navUsersBtn')) $('navUsersBtn').hidden = !isAdmin;
    // Sync mobile dock & More sheet role controls
    if ($('mobDockAddBtn')) $('mobDockAddBtn').hidden = !canWrite;
    if ($('mobMoreUsersTile')) $('mobMoreUsersTile').hidden = !isAdmin;

    // Show subtle Read-Only badge next to breadcrumb if viewer
    if (state.view === 'entry' && !canWrite) state.view = 'dashboard';
    if (state.view === 'users' && !isAdmin) state.view = 'dashboard';
  }

  function updateSidebarBadges() {
    $('navCount8').textContent = S.store.namuna8.length.toLocaleString('en-IN');
    $('navCount9').textContent = S.store.namuna9.length.toLocaleString('en-IN');

    const statusEl = $('storageStatus');
    statusEl.classList.remove('is-local');
    $('storageStatusMr').textContent = 'Supabase सुरक्षित जोडलेले';
    $('storageStatusEn').textContent = `Cloud RLS · Role: ${(A.getRole() || 'viewer').toUpperCase()}`;

    const profile = A.state.profile;
    if (profile) {
      const name = profile.display_name || profile.email || 'Officer';
      const roleLabel = profile.role === 'admin' ? 'ADMIN' : profile.role === 'operator' ? 'OPERATOR' : 'VIEWER';
      const nameEl = $('operatorName');
      const roleEl = $('operatorRole');
      const badgeEl = $('operatorBadge');
      if (nameEl) { nameEl.textContent = name; nameEl.title = name; }
      if (roleEl) { roleEl.textContent = profile.email || ''; roleEl.title = profile.email || ''; }
      if (badgeEl) {
        badgeEl.textContent = roleLabel;
        badgeEl.className = `operator-role-badge role-${profile.role || 'viewer'}`;
        badgeEl.hidden = false;
      }
      if ($('operatorAvatar')) $('operatorAvatar').textContent = name.slice(0, 2).toUpperCase();
      // Sync mobile More sheet profile card
      if ($('mobMoreName')) $('mobMoreName').textContent = name;
      if ($('mobMoreEmail')) $('mobMoreEmail').textContent = profile.email || '';
      if ($('mobMoreRoleBadge')) $('mobMoreRoleBadge').textContent = roleLabel;
      if ($('mobMoreAvatar')) $('mobMoreAvatar').textContent = name.slice(0, 2).toUpperCase();
    }
    applyRoleUI();
  }

  function openSidebar() {
    $('sidebar').classList.add('open');
    $('sidebarBackdrop').classList.add('open');
  }
  function closeSidebar() {
    $('sidebar').classList.remove('open');
    $('sidebarBackdrop').classList.remove('open');
  }

  function handleAuthError(err) {
    if (err && err.status === 401) {
      S.clearMemory();
      showLoginScreen('सत्र संपले आहे. कृपया पुन्हा लॉगिन करा. / Session expired. Please sign in again.');
      return true;
    }
    showToast('जतन करताना त्रुटी', err?.message || 'Action failed — check permissions or network', 'error');
    return false;
  }

  function ensureCanWrite() {
    if (!A.canWrite()) {
      showToast('फक्त पाहण्याचा अधिकार आहे', 'Your account is view-only (viewer role).', 'warn');
      return false;
    }
    return true;
  }

  /* -------------------- Modal Helpers -------------------- */
  function openModal(titleMr, titleEn, bodyHtml, onMount) {
    state.lastFocused = document.activeElement;
    $('modalTitleMr').textContent = titleMr;
    $('modalTitleEn').textContent = titleEn;
    $('modalBody').innerHTML = bodyHtml;
    $('modalOverlay').hidden = false;
    document.body.style.overflow = 'hidden';
    if (onMount) onMount($('modalBody'));
    const firstInput = $('modalBody').querySelector('input, select, button');
    if (firstInput) setTimeout(() => firstInput.focus(), 40);
  }

  function closeModal() {
    $('modalOverlay').hidden = true;
    document.body.style.overflow = '';
    $('modalBody').innerHTML = '';
    if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
      state.lastFocused.focus();
    }
  }

  /* -------------------- View 1: Dashboard -------------------- */
  function renderDashboard() {
    const n8 = S.store.namuna8;
    const n9 = S.store.namuna9;

    let dHouse = 0, dLight = 0, dHealth = 0, dWater = 0;
    let cHouse = 0, cLight = 0, cHealth = 0, cWater = 0;
    let totalArr = 0, totalCur = 0, totalDemand = 0, totalColl = 0, totalRebate = 0, totalBal = 0;
    let paidCnt = 0, partialCnt = 0, pendingCnt = 0, zeroCnt = 0;
    const topList = [];

    for (const r of n9) {
      const c = calcN9(r);
      dHouse += c.dHouse; dLight += c.dLight; dHealth += c.dHealth; dWater += c.dWater;
      cHouse += c.cHouse; cLight += c.cLight; cHealth += c.cHealth; cWater += c.cWater;
      totalArr += c.totalArr; totalCur += c.totalCur;
      totalDemand += c.totalDemand; totalColl += c.totalCollection;
      totalRebate += c.rebate; totalBal += c.balance;
      if (c.status === 'paid') paidCnt++;
      else if (c.status === 'partial') partialCnt++;
      else if (c.status === 'zero') zeroCnt++;
      else pendingCnt++;
      if (c.balance > 0) topList.push({ r, c });
    }

    const collPct = totalDemand > 0 ? ((totalColl / totalDemand) * 100).toFixed(1) : '0.0';
    const withContact = n8.filter((x) => x.mobile || x.aadhar).length;
    const totalSqM = n8.reduce((acc, x) => acc + calcN8(x).areaSqM, 0);

    $('kpiGrid').innerHTML = `
      <div class="kpi-strip-panel">
        <div class="kpi-grid">
          ${pastelCardHtml({
      tone: 'mint', iconSvg: ICONS.check,
      titleMr: 'वसुली पूर्ण / जमा', titleEn: 'Paid / Collected',
      countLabel: `नोंदी: ${paidCnt + partialCnt}`, valText: `जमा: ${formatCompactINR(totalColl)}`,
      targetNav: 'namuna9', targetFilter: 'has_coll',
    })}
          ${pastelCardHtml({
      tone: 'sun', iconSvg: ICONS.clock,
      titleMr: 'बाकी कर रक्कम', titleEn: 'Pending Balance',
      countLabel: `बाकी: ${pendingCnt + partialCnt}`, valText: `${formatCompactINR(totalBal)}`,
      targetNav: 'namuna9', targetFilter: 'pending',
    })}
          ${pastelCardHtml({
      tone: 'rose', iconSvg: ICONS.bell,
      titleMr: 'थकबाकी मागणी', titleEn: 'Total Arrears Due',
      countLabel: `नमुना ९: ${n9.length}`, valText: `${formatCompactINR(totalArr)}`,
      targetNav: 'namuna9', targetFilter: 'pending',
    })}
          ${pastelCardHtml({
      tone: 'sky', iconSvg: ICONS.file,
      titleMr: 'एकूण मालमत्ता', titleEn: 'Namuna 8 Properties',
      countLabel: `नोंदी: ${n8.length}`, valText: `${Math.round(totalSqM).toLocaleString('en-IN')} चौ.मी.`,
      targetNav: 'namuna8', targetFilter: 'all',
    })}
        </div>
      </div>
    `;
    $('kpiGrid').querySelectorAll('[data-card-nav]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.cardNav, { filter: btn.dataset.cardFilter }));
    });
    const bellCnt = S.store.dupN8Props.size + n8.filter((x) => !x.ownerMr || !x.propNo || x.note).length + n9.filter((x) => x.propNo && !S.store.n8ByProp.has(x.propNo)).length;
    if ($('auditBellBadge')) $('auditBellBadge').textContent = String(bellCnt);

    C.renderTaxBarChart($('taxBarChart'), [
      { labelMr: 'घरपट्टी', labelEn: 'House Tax', demand: dHouse, collected: cHouse },
      { labelMr: 'पाणीपट्टी', labelEn: 'Water Tax', demand: dWater, collected: cWater },
      { labelMr: 'विजकर', labelEn: 'Light Tax', demand: dLight, collected: cLight },
      { labelMr: 'आरोग्यकर', labelEn: 'Health Tax', demand: dHealth, collected: cHealth },
    ]);

    C.renderSplitDonut($('splitChart'), totalArr, totalCur, totalColl);

    // Top 8 pending properties
    topList.sort((a, b) => b.c.balance - a.c.balance);
    const top8 = topList.slice(0, 8);
    renderMobDashboard(n8, n9, totalDemand, totalColl, totalBal, topList);
    $('topDefaulters').innerHTML = top8.length
      ? top8.map(({ r, c }) => `
        <button class="list-row" type="button" data-open-n9="${esc(r.id)}">
          <div class="list-row-left">
            ${avatarBadge(r.ownerEn, r.ownerMr, r.propNo)}
            ${biCell(r.ownerMr, `#${r.propNo || '—'} · ${r.ownerEn || ''}`)}
          </div>
          <div class="list-row-amount">
            <strong>${formatINR(c.balance)}</strong>
            <span>एकूण / Total: ${formatINR(c.totalDemand)}</span>
          </div>
        </button>
      `).join('')
      : `<div class="empty-cell">सर्व कर वसुली पूर्ण आहे! / All taxes collected!</div>`;

    $('topDefaulters').querySelectorAll('[data-open-n9]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (A.canWrite()) openN9Modal(btn.dataset.openN9, 'collect');
        else {
          const rec = S.store.namuna9.find((x) => x.id === btn.dataset.openN9);
          if (rec) setView('extract', { extractProp: rec.propNo, extractMode: 'n9' });
        }
      });
    });

    // Data Quality Audit Panel
    const emptyOwnerN8 = n8.filter((x) => !x.ownerMr || !x.propNo).length;
    const missingContact = n8.filter((x) => !x.mobile && !x.aadhar).length;
    const zeroArea = n8.filter((x) => calcN8(x).areaSqFt <= 0).length;
    const dupN8 = S.store.dupN8Props.size;
    const onlyN9 = n9.filter((x) => x.propNo && !S.store.n8ByProp.has(x.propNo)).length;
    const invalidDim = n8.filter((x) => x.note).length;

    $('auditPanel').innerHTML = `
      <div class="audit-item tone-ok">
        <div>
          <div class="mr">Excel मधील गहाळ विजकर सूत्र (J14) आपोआप दुरुस्त</div>
          <div class="en">Property 7 missing Light Tax sum (J14 = ₹575) auto-corrected in live totals</div>
        </div>
        <span class="audit-count">Fixed</span>
      </div>

      <button class="audit-item tone-warn" style="width:100%;text-align:left;cursor:pointer;font-family:inherit" data-audit-nav="namuna8" data-audit-filter="missing_meta">
        <div>
          <div class="mr">अपूर्ण मालक नाव किंवा मालमत्ता क्रमांक (नमुना ८)</div>
          <div class="en">Rows missing Owner Name or Property No. — click to review &amp; edit</div>
        </div>
        <span class="audit-count">${emptyOwnerN8}</span>
      </button>

      <button class="audit-item tone-warn" style="width:100%;text-align:left;cursor:pointer;font-family:inherit" data-audit-nav="namuna8" data-audit-filter="duplicate">
        <div>
          <div class="mr">दुहेरी मालमत्ता क्रमांक (नमुना ८)</div>
          <div class="en">Duplicate Property Numbers found across register</div>
        </div>
        <span class="audit-count">${dupN8}</span>
      </button>

      <button class="audit-item tone-info" style="width:100%;text-align:left;cursor:pointer;font-family:inherit" data-audit-nav="namuna9" data-audit-filter="mismatch">
        <div>
          <div class="mr">फक्त नमुना ९ मधील मिळकती (उदा. 3032 P)</div>
          <div class="en">Properties present in Namuna 9 only (missing from Namuna 8)</div>
        </div>
        <span class="audit-count">${onlyN9}</span>
      </button>

      <button class="audit-item tone-info" style="width:100%;text-align:left;cursor:pointer;font-family:inherit" data-audit-nav="namuna8" data-audit-filter="missing_contact">
        <div>
          <div class="mr">मोबाईल व आधार क्रमांक नसलेल्या नोंदी</div>
          <div class="en">Properties missing both Mobile &amp; Aadhaar numbers (${zeroArea} zero-area · ${invalidDim} invalid dim.)</div>
        </div>
        <span class="audit-count">${missingContact}</span>
      </button>
    `;

    $('auditPanel').querySelectorAll('[data-audit-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setView(btn.dataset.auditNav, { filter: btn.dataset.auditFilter });
      });
    });
  }

  function renderMobDashboard(n8, n9, totalDemand, totalColl, totalBal, topList) {
    const host = $('mobDashboard');
    if (!host) return;
    const pct = totalDemand > 0 ? Math.min(100, Math.max(0, Math.round((totalColl / totalDemand) * 100))) : 0;
    const profile = A.state.profile;
    const greetWho = profile?.display_name || 'ग्रामपंचायत कार्यालय';
    const top5 = topList.slice(0, 5);

    host.innerHTML = `
      <div class="mob-home-head">
        <div style="min-width:0;flex:1">
          <div class="mob-home-greet">नमस्कार · ${esc(greetWho)}</div>
          <h1 class="mob-home-title">ग्रामपंचायत लोणी</h1>
        </div>
        <button id="mobHomeSearchBtn" class="mob-circle-btn" type="button" aria-label="मालमत्ता शोधा / Search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5"/></svg>
        </button>
      </div>

      <button class="mob-hero-card" type="button" data-mob-goto="namuna9" data-mob-filter="has_coll">
        <div style="min-width:0">
          <div class="mob-hero-label">एकूण वसुली</div>
          <div class="mob-hero-val">${esc(formatCompactINR(totalColl))}</div>
          <div class="mob-hero-sub">मागणी ${esc(formatCompactINR(totalDemand))}</div>
        </div>
        <div class="mob-ring" style="background:conic-gradient(#d9ff57 ${pct}%, var(--m-ring-track) 0)">
          <div class="mob-ring-inner">${pct}%</div>
        </div>
      </button>

      <div class="mob-kpi-pair">
        <button class="mob-kpi-tile is-lime" type="button" data-mob-goto="namuna9" data-mob-filter="pending">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6"/></svg>
          <div>
            <div class="mob-kpi-val">${esc(formatCompactINR(totalBal))}</div>
            <div class="mob-kpi-lbl">बाकी Pending</div>
          </div>
        </button>
        <button class="mob-kpi-tile is-lav" type="button" data-mob-goto="namuna8" data-mob-filter="all">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8v10H3z"/></svg>
          <div>
            <div class="mob-kpi-val">${n8.length.toLocaleString('en-IN')}</div>
            <div class="mob-kpi-lbl">मालमत्ता</div>
          </div>
        </button>
      </div>

      <div class="mob-sec-row">
        <span class="mob-sec-title">सर्वाधिक थकबाकी</span>
        <button class="mob-sec-link" type="button" data-mob-goto="namuna9" data-mob-filter="pending">सर्व पहा →</button>
      </div>

      ${top5.length ? top5.map(({ r, c }) => `
        <button class="mob-row-card" type="button" data-mob-open-n9="${esc(r.id)}">
          <div class="mob-row-left">
            <div class="mob-row-avatar tone-${mobAvatarTone(r.propNo || r.ownerMr)}" aria-hidden="true">${esc(mobInitial(r.ownerMr, r.ownerEn))}</div>
            <div class="mob-row-text">
              <div class="mob-row-name">${esc(r.ownerMr || r.ownerEn || 'नाव रिक्त')}</div>
              <div class="mob-row-sub">मालमत्ता ${esc(r.propNo || '—')}</div>
            </div>
          </div>
          <div class="mob-row-amt">${esc(formatINR(c.balance))}</div>
        </button>
      `).join('') : `<div class="mob-empty-card">सर्व कर वसुली पूर्ण आहे! / All taxes collected!</div>`}
    `;

    host.querySelector('#mobHomeSearchBtn')?.addEventListener('click', () => {
      setView('namuna9');
      setTimeout(() => $('mobSearchN9')?.focus(), 80);
    });
    host.querySelectorAll('[data-mob-goto]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.mobGoto, { filter: btn.dataset.mobFilter }));
    });
    host.querySelectorAll('[data-mob-open-n9]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (A.canWrite()) openN9Modal(btn.dataset.mobOpenN9, 'collect');
        else {
          const rec = S.store.namuna9.find((x) => x.id === btn.dataset.mobOpenN9);
          if (rec) setView('extract', { extractProp: rec.propNo, extractMode: 'n9' });
        }
      });
    });
  }

  function renderMobNamuna8(all, filtered, pageRows, totalPages, counts) {
    const chipsHost = $('mobChipsN8');
    const resultsHost = $('mobN8Results');
    const pagerHost = $('mobPagerN8');
    if (!chipsHost || !resultsHost || !pagerHost) return;

    if ($('mobN8CountPill')) $('mobN8CountPill').textContent = `${filtered.length.toLocaleString('en-IN')} / ${all.length.toLocaleString('en-IN')}`;
    const inp = $('mobSearchN8');
    if (inp && document.activeElement !== inp) inp.value = state.n8.search;
    if ($('mobClearSearchN8')) $('mobClearSearchN8').hidden = !state.n8.search;

    const chips = [
      { id: 'all', label: `सर्व All (${all.length})` },
      { id: 'missing_contact', label: `संपर्क नाही (${counts.noContCnt})` },
      { id: 'missing_meta', label: `अपूर्ण (${counts.incCnt})` },
      { id: 'with_meter', label: `मीटर (${counts.meterCnt})` },
      { id: 'duplicate', label: `दुहेरी (${counts.dupCnt})` },
      { id: 'zero_area', label: `शून्य क्षेत्र (${counts.zeroCnt})` },
    ];
    chipsHost.innerHTML = chips.map((c) => `
      <button type="button" class="mob-chip${state.n8.filter === c.id ? ' active' : ''}" data-mob-chip8="${c.id}">${esc(c.label)}</button>
    `).join('');
    chipsHost.querySelectorAll('[data-mob-chip8]').forEach((b) => {
      b.addEventListener('click', () => {
        state.n8.filter = b.dataset.mobChip8;
        state.n8.page = 1;
        state.selectedN8Id = null;
        renderNamuna8();
      });
    });

    if (!pageRows.length) {
      resultsHost.innerHTML = `<div class="mob-empty-card">कोणतीही नमुना ८ नोंद सापडली नाही / No matching Namuna 8 records.</div>`;
      pagerHost.innerHTML = '';
      return;
    }

    const featured = pageRows.find((x) => x.id === state.selectedN8Id) || pageRows[0];
    state.selectedN8Id = featured.id;
    const fc = calcN8(featured);
    const fDup = featured.propNo && S.store.dupN8Props.has(featured.propNo);
    const fFlag = !featured.ownerMr || !featured.propNo || Boolean(featured.note);
    const fBadge = fDup ? 'दुहेरी DUP' : fFlag ? 'तपासा CHECK' : (featured.category || 'नमुना ८');
    const rest = pageRows.filter((x) => x.id !== featured.id);

    resultsHost.innerHTML = `
      <div class="mob-feat-card">
        <div class="mob-feat-top">
          <div class="mob-feat-id">
            <div class="mob-row-avatar tone-white" aria-hidden="true">${esc(mobInitial(featured.ownerMr, featured.ownerEn))}</div>
            <div class="mob-row-text">
              <div class="mob-feat-name">${esc(featured.ownerMr || featured.ownerEn || 'नाव रिक्त')}</div>
              <div class="mob-feat-sub">मालमत्ता ${esc(featured.propNo || '—')}${featured.plotNo ? ` · प्लॉट ${esc(featured.plotNo)}` : ''}</div>
            </div>
          </div>
          <div class="mob-feat-status">${esc(fBadge)}</div>
        </div>
        <div class="mob-feat-big">${fc.areaSqM.toFixed(1)} चौ.मी.</div>
        <div class="mob-feat-meta">${fc.lenFt || 0}×${fc.widFt || 0} ft (${fc.areaSqFt.toFixed(0)} चौ.फु.)${featured.mobile ? ` · ${esc(featured.mobile)}` : ' · मोबाईल नाही'}</div>
        <div class="mob-feat-actions">
          ${A.canWrite() ? `<button class="mob-pill-btn is-dark" type="button" data-mob-edit8="${esc(featured.id)}">संपादन Edit</button>` : ''}
          <button class="mob-pill-btn ${A.canWrite() ? 'is-white' : 'is-dark is-full'}" type="button" data-mob-print8="${esc(featured.propNo)}">उतारा Print</button>
        </div>
      </div>

      ${rest.map((r) => {
      const c = calcN8(r);
      const isFlag = !r.ownerMr || !r.propNo || Boolean(r.note);
      return `
          <button class="mob-row-card" type="button" data-mob-pick8="${esc(r.id)}">
            <div class="mob-row-left">
              <div class="mob-row-avatar tone-${mobAvatarTone(r.propNo || r.ownerMr)}" aria-hidden="true">${esc(mobInitial(r.ownerMr, r.ownerEn))}</div>
              <div class="mob-row-text">
                <div class="mob-row-name">${esc(r.ownerMr || r.ownerEn || 'नाव रिक्त')}</div>
                <div class="mob-row-sub">मालमत्ता ${esc(r.propNo || '—')}${r.mobile ? ` · ${esc(r.mobile)}` : ''}</div>
              </div>
            </div>
            <div class="mob-row-amt${isFlag ? ' is-warn' : ''}">${isFlag ? '⚠ तपासा' : `${c.areaSqM.toFixed(0)} चौ.मी.`}</div>
          </button>
        `;
    }).join('')}
    `;

    resultsHost.querySelector('[data-mob-edit8]')?.addEventListener('click', (e) => {
      openN8Modal(e.currentTarget.dataset.mobEdit8);
    });
    resultsHost.querySelector('[data-mob-print8]')?.addEventListener('click', (e) => {
      setView('extract', { extractProp: e.currentTarget.dataset.mobPrint8, extractMode: 'n8' });
    });
    resultsHost.querySelectorAll('[data-mob-pick8]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedN8Id = b.dataset.mobPick8;
        renderNamuna8();
        $('mobN8Results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    pagerHost.innerHTML = totalPages > 1 ? `
      <button type="button" class="mob-pager-btn" id="mobPrev8" ${state.n8.page <= 1 ? 'disabled' : ''}>← मागील</button>
      <span class="mob-pager-info">${state.n8.page} / ${totalPages}</span>
      <button type="button" class="mob-pager-btn" id="mobNext8" ${state.n8.page >= totalPages ? 'disabled' : ''}>पुढील →</button>
    ` : '';
    pagerHost.querySelector('#mobPrev8')?.addEventListener('click', () => {
      if (state.n8.page > 1) { state.n8.page--; state.selectedN8Id = null; renderNamuna8(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
    pagerHost.querySelector('#mobNext8')?.addEventListener('click', () => {
      if (state.n8.page < totalPages) { state.n8.page++; state.selectedN8Id = null; renderNamuna8(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  }

  function renderMobNamuna9(all, filtered, pageRows, totalPages, counts) {
    const chipsHost = $('mobChipsN9');
    const resultsHost = $('mobN9Results');
    const pagerHost = $('mobPagerN9');
    if (!chipsHost || !resultsHost || !pagerHost) return;

    if ($('mobN9CountPill')) $('mobN9CountPill').textContent = `${filtered.length.toLocaleString('en-IN')} / ${all.length.toLocaleString('en-IN')}`;
    const inp = $('mobSearchN9');
    if (inp && document.activeElement !== inp) inp.value = state.n9.search;
    if ($('mobClearSearchN9')) $('mobClearSearchN9').hidden = !state.n9.search;

    const chips = [
      { id: 'all', label: 'सर्व All' },
      { id: 'pending', label: 'बाकी Due' },
      { id: 'paid', label: 'भरले Paid' },
      { id: 'has_coll', label: 'वसुली Coll' },
      { id: 'mismatch', label: `फक्त न.९ (${counts.aFlag})` },
      { id: 'water', label: 'पाणी Water' },
      { id: 'zero', label: 'शून्य Zero' },
    ];
    chipsHost.innerHTML = chips.map((c) => `
      <button type="button" class="mob-chip${state.n9.filter === c.id ? ' active' : ''}" data-mob-chip9="${c.id}">${esc(c.label)}</button>
    `).join('');
    chipsHost.querySelectorAll('[data-mob-chip9]').forEach((b) => {
      b.addEventListener('click', () => {
        state.n9.filter = b.dataset.mobChip9;
        state.n9.page = 1;
        state.selectedN9Id = null;
        renderNamuna9();
      });
    });

    if (!pageRows.length) {
      resultsHost.innerHTML = `<div class="mob-empty-card">कोणतीही नमुना ९ नोंद सापडली नाही / No matching Namuna 9 records.</div>`;
      pagerHost.innerHTML = '';
      return;
    }

    const featured = pageRows.find((x) => x.id === state.selectedN9Id) || pageRows[0];
    state.selectedN9Id = featured.id;
    const fc = calcN9(featured);
    const fStatusText = fc.status === 'paid' ? '✓ भरले PAID' : fc.status === 'partial' ? 'अंशत: PARTIAL' : fc.status === 'zero' ? 'शून्य ZERO' : 'बाकी DUE';
    const rest = pageRows.filter((x) => x.id !== featured.id);

    resultsHost.innerHTML = `
      <div class="mob-feat-card">
        <div class="mob-feat-top">
          <div class="mob-feat-id">
            <div class="mob-row-avatar tone-white" aria-hidden="true">${esc(mobInitial(featured.ownerMr, featured.ownerEn))}</div>
            <div class="mob-row-text">
              <div class="mob-feat-name">${esc(featured.ownerMr || featured.ownerEn || 'नाव रिक्त')}</div>
              <div class="mob-feat-sub">मालमत्ता ${esc(featured.propNo || '—')}</div>
            </div>
          </div>
          <div class="mob-feat-status">${esc(fStatusText)}</div>
        </div>
        <div class="mob-feat-big">${fc.status === 'paid' ? '✓ भरले' : esc(formatINR(fc.balance))}</div>
        <div class="mob-feat-meta">मागणी ${esc(formatINR(fc.totalDemand))} · वसुली ${esc(formatINR(fc.totalCollection))}${fc.rebate > 0 ? ` · सुट ${esc(formatINR(fc.rebate))}` : ''}</div>
        <div class="mob-feat-actions">
          ${A.canWrite() ? `<button class="mob-pill-btn is-dark" type="button" data-mob-collect9="${esc(featured.id)}">वसुली Collect</button>` : ''}
          <button class="mob-pill-btn ${A.canWrite() ? 'is-white' : 'is-dark is-full'}" type="button" data-mob-print9="${esc(featured.propNo)}">उतारा Print</button>
        </div>
      </div>

      ${rest.map((r) => {
      const c = calcN9(r);
      const isPaid = c.status === 'paid';
      return `
          <button class="mob-row-card" type="button" data-mob-pick9="${esc(r.id)}">
            <div class="mob-row-left">
              <div class="mob-row-avatar tone-${isPaid ? 'lime' : mobAvatarTone(r.propNo || r.ownerMr)}" aria-hidden="true">${esc(mobInitial(r.ownerMr, r.ownerEn))}</div>
              <div class="mob-row-text">
                <div class="mob-row-name">${esc(r.ownerMr || r.ownerEn || 'नाव रिक्त')}</div>
                <div class="mob-row-sub">मालमत्ता ${esc(r.propNo || '—')}</div>
              </div>
            </div>
            <div class="mob-row-amt${isPaid ? ' is-paid' : ''}">${isPaid ? '✓ भरले' : esc(formatINR(c.balance))}</div>
          </button>
        `;
    }).join('')}
    `;

    resultsHost.querySelector('[data-mob-collect9]')?.addEventListener('click', (e) => {
      openN9Modal(e.currentTarget.dataset.mobCollect9, 'collect');
    });
    resultsHost.querySelector('[data-mob-print9]')?.addEventListener('click', (e) => {
      setView('extract', { extractProp: e.currentTarget.dataset.mobPrint9, extractMode: 'n9' });
    });
    resultsHost.querySelectorAll('[data-mob-pick9]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedN9Id = b.dataset.mobPick9;
        renderNamuna9();
        $('mobN9Results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    pagerHost.innerHTML = totalPages > 1 ? `
      <button type="button" class="mob-pager-btn" id="mobPrev9" ${state.n9.page <= 1 ? 'disabled' : ''}>← मागील</button>
      <span class="mob-pager-info">${state.n9.page} / ${totalPages}</span>
      <button type="button" class="mob-pager-btn" id="mobNext9" ${state.n9.page >= totalPages ? 'disabled' : ''}>पुढील →</button>
    ` : '';
    pagerHost.querySelector('#mobPrev9')?.addEventListener('click', () => {
      if (state.n9.page > 1) { state.n9.page--; state.selectedN9Id = null; renderNamuna9(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
    pagerHost.querySelector('#mobNext9')?.addEventListener('click', () => {
      if (state.n9.page < totalPages) { state.n9.page++; state.selectedN9Id = null; renderNamuna9(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  }

  /* -------------------- View 2: Namuna 8 -------------------- */
  function matchN8Filter(r, f) {
    if (f === 'all') return true;
    if (f === 'missing_meta') return !r.ownerMr || !r.propNo || Boolean(r.note);
    if (f === 'missing_contact') return !r.mobile && !r.aadhar;
    if (f === 'duplicate') return r.propNo && S.store.dupN8Props.has(r.propNo);
    if (f === 'zero_area') return calcN8(r).areaSqFt <= 0;
    if (f === 'with_meter') return num(r.lenM) > 0 || num(r.widM) > 0;
    return true;
  }

  function filterAndSortN8() {
    const q = T.normalizeDigits(state.n8.search.trim().toLowerCase());
    let list = S.store.namuna8.filter((r) => {
      if (!matchN8Filter(r, state.n8.filter)) return false;
      if (!q) return true;
      const hay = [
        r.propNo, r.plotNo, r.ownerMr, r.ownerEn,
        r.relType, r.relNameMr, r.relNameEn, r.gender, r.category,
        r.occupierMr, r.occupierEn, r.mobile, r.aadhar, r.addrMr, r.addrEn,
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });

    const sort = state.n8.sort;
    list.sort((a, b) => {
      if (sort === 'sr_desc') return num(b.srNo) - num(a.srNo);
      if (sort === 'prop_asc') return compareProps(a.propNo, b.propNo);
      if (sort === 'area_desc') return calcN8(b).areaSqFt - calcN8(a).areaSqFt;
      if (sort === 'owner_asc') return String(a.ownerEn || a.ownerMr).localeCompare(String(b.ownerEn || b.ownerMr));
      return num(a.srNo) - num(b.srNo);
    });
    return list;
  }

  function renderNamuna8() {
    const all = S.store.namuna8;
    const totalSqM = all.reduce((a, x) => a + calcN8(x).areaSqM, 0);
    const incCnt = all.filter((r) => matchN8Filter(r, 'missing_meta')).length;
    const dupCnt = all.filter((r) => matchN8Filter(r, 'duplicate')).length;
    const zeroCnt = all.filter((r) => matchN8Filter(r, 'zero_area')).length;
    const meterCnt = all.filter((r) => matchN8Filter(r, 'with_meter')).length;
    const noContCnt = all.filter((r) => matchN8Filter(r, 'missing_contact')).length;

    $('kpiStripN8').innerHTML = `<div class="kpi-grid">
      ${pastelCardHtml({ tone: 'mint', iconSvg: ICONS.check, titleMr: 'मीटर माप असलेले', titleEn: 'With Meter Dims', countLabel: `नोंदी: ${meterCnt}`, valText: `संपर्क: ${all.length - noContCnt}`, targetNav: 'namuna8', targetFilter: 'with_meter' })}
      ${pastelCardHtml({ tone: 'sun', iconSvg: ICONS.clock, titleMr: 'मोबाईल अपूर्ण', titleEn: 'No Mobile / Aadhaar', countLabel: `नोंदी: ${noContCnt}`, valText: `शून्य क्षेत्र: ${zeroCnt}`, targetNav: 'namuna8', targetFilter: 'missing_contact' })}
      ${pastelCardHtml({ tone: 'rose', iconSvg: ICONS.bell, titleMr: 'त्रुटी / दुहेरी क्र.', titleEn: 'Flags & Duplicates', countLabel: `अपूर्ण: ${incCnt}`, valText: `दुहेरी: ${dupCnt}`, targetNav: 'namuna8', targetFilter: 'missing_meta' })}
      ${pastelCardHtml({ tone: 'sky', iconSvg: ICONS.file, titleMr: 'एकूण मालमत्ता', titleEn: 'Total Assessments', countLabel: `नोंदी: ${all.length}`, valText: `${Math.round(totalSqM).toLocaleString('en-IN')} चौ.मी.`, targetNav: 'namuna8', targetFilter: 'all' })}
    </div>`;
    $('kpiStripN8').querySelectorAll('[data-card-nav]').forEach((b) => {
      b.addEventListener('click', () => { state.n8.filter = b.dataset.cardFilter; state.n8.page = 1; renderNamuna8(); });
    });

    const chips = [
      { id: 'all', cls: 'tab-orange', label: 'All / सर्व', cnt: all.length },
      { id: 'with_meter', cls: 'tab-mint', label: 'Meters / मीटर माप', cnt: meterCnt },
      { id: 'missing_contact', cls: 'tab-sun', label: 'No Contact / मोबाईल नाही', cnt: noContCnt },
      { id: 'missing_meta', cls: 'tab-rose', label: 'Flags / अपूर्ण', cnt: incCnt },
      { id: 'duplicate', cls: 'tab-rose', label: 'Duplicate / दुहेरी', cnt: dupCnt },
      { id: 'zero_area', cls: 'tab-sky', label: 'Zero Area / शून्य क्षेत्र', cnt: zeroCnt },
    ];

    $('chipsN8').innerHTML = chips.map((c) => `
      <button type="button" class="folder-tab ${c.cls}${state.n8.filter === c.id ? ' active' : ''}" data-chip="${c.id}">
        <span>${c.label}</span>
        <span class="chip-count">(${c.cnt})</span>
      </button>
    `).join('');

    $('chipsN8').querySelectorAll('[data-chip]').forEach((b) => {
      b.addEventListener('click', () => {
        state.n8.filter = b.dataset.chip;
        state.n8.page = 1;
        renderNamuna8();
      });
    });

    $('clearSearchN8').hidden = !state.n8.search;
    const filtered = filterAndSortN8();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.n8.page > totalPages) state.n8.page = totalPages;
    const start = (state.n8.page - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    $('metaN8').textContent = `दाखवत आहे ${filtered.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, filtered.length)} पैकी ${filtered.length.toLocaleString('en-IN')} नोंदी | Showing ${filtered.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString('en-IN')} records`;

    $('tbodyN8').innerHTML = pageRows.length ? pageRows.map((r) => {
      const c = calcN8(r);
      const isFlagged = !r.ownerMr || !r.propNo || Boolean(r.note);
      const isDup = r.propNo && S.store.dupN8Props.has(r.propNo);
      const mobileCell = r.mobile
        ? `<div class="cell-bi"><span class="mr">${esc(r.mobile)}</span><span class="en">Mobile</span></div>`
        : `<div class="cell-bi"><span class="mr" style="color:var(--text-en)">—</span><span class="en">Not set</span></div>`;
      const aadharCell = r.aadhar
        ? `<div class="cell-bi"><span class="mr">${esc(r.aadhar)}</span><span class="en">Aadhaar</span></div>`
        : `<div class="cell-bi"><span class="mr" style="color:var(--text-en)">—</span><span class="en">Not set</span></div>`;
      return `
        <tr class="${isFlagged ? 'is-flagged' : ''}">
          <td class="col-num">${r.srNo}</td>
          <td class="col-prop">
            <span class="prop-tag">${esc(r.propNo || 'रिक्त')}</span>
            ${isDup ? '<div style="margin-top:3px"><span class="badge badge-flag"><span>दुहेरी</span><span class="en">Dup</span></span></div>' : ''}
            ${r.note ? `<div style="margin-top:3px" title="${esc(r.note)}"><span class="badge badge-pending"><span>त्रुटी</span><span class="en">Check</span></span></div>` : ''}
          </td>
          <td class="col-plot">${r.plotNo ? esc(r.plotNo) : '<span style="color:#94a3b8">—</span>'}</td>
          <td class="col-owner"><div class="owner-with-avatar">${avatarBadge(r.ownerEn, r.ownerMr, r.propNo)}<div>${biCell(r.ownerMr, r.ownerEn, { emptyWarn: true })}${relLineHtml(r)}</div></div></td>
          <td class="col-contact">${genderCatCell(r)}</td>
          <td class="col-occ">${biCell(r.occupierMr, r.occupierEn)}</td>
          <td class="col-num">
            <span class="money-main">${c.lenFt || 0} × ${c.widFt || 0}</span>
            ${(c.lenM || c.widM) ? `<span class="money-sub">${c.lenM}m × ${c.widM}m</span>` : '<span class="money-sub">—</span>'}
          </td>
          <td class="col-num">
            <span class="money-main">${c.areaSqFt.toFixed(1)}</span>
            <span class="money-sub">Sq.Ft</span>
          </td>
          <td class="col-num">
            <span class="money-main">${c.areaSqM.toFixed(2)}</span>
            <span class="money-sub">@ ${c.rate}</span>
          </td>
          <td class="col-contact">${mobileCell}</td>
          <td class="col-contact">${aadharCell}</td>
          <td class="col-actions">
            <div class="row-actions">
              ${A.canWrite() ? `<button class="act-btn act-primary" type="button" data-edit-n8="${esc(r.id)}">संपादन<br><small>Edit</small></button>` : ''}
              <button class="act-btn" type="button" data-print-prop="${esc(r.propNo)}" title="Print Extract">उतारा<br><small>Print</small></button>
            </div>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="12" class="empty-cell">कोणत्याही नोंदी सापडल्या नाहीत / No matching Namuna 8 records found.</td></tr>`;

    $('tbodyN8').querySelectorAll('[data-edit-n8]').forEach((b) => {
      b.addEventListener('click', () => openN8Modal(b.dataset.editN8));
    });
    $('tbodyN8').querySelectorAll('[data-print-prop]').forEach((b) => {
      b.addEventListener('click', () => setView('extract', { extractProp: b.dataset.printProp, extractMode: 'n8' }));
    });

    renderPager($('pagerN8'), state.n8.page, totalPages, (p) => {
      state.n8.page = p;
      renderNamuna8();
    });

    renderMobNamuna8(all, filtered, pageRows, totalPages, { incCnt, dupCnt, zeroCnt, meterCnt, noContCnt });
  }

  /* -------------------- View 3: Namuna 9 -------------------- */
  function matchN9Filter(r, f) {
    if (f === 'all') return true;
    const c = calcN9(r);
    if (f === 'pending') return c.balance > 0;
    if (f === 'paid') return c.status === 'paid';
    if (f === 'partial') return c.status === 'partial';
    if (f === 'has_coll') return c.totalCollection > 0;
    if (f === 'zero') return c.totalDemand <= 0;
    if (f === 'water') return c.dWater > 0;
    if (f === 'rebate') return c.rebate > 0;
    if (f === 'duplicate') return r.propNo && S.store.dupN9Props.has(r.propNo);
    if (f === 'mismatch') return Boolean(r.propNo && !S.store.n8ByProp.has(r.propNo));
    return true;
  }

  function filterAndSortN9() {
    const q = T.normalizeDigits(state.n9.search.trim().toLowerCase());
    const list = S.store.namuna9.filter((r) => {
      if (!matchN9Filter(r, state.n9.filter)) return false;
      if (!q) return true;
      const hay = [r.propNo, r.ownerMr, r.ownerEn, r.receiptNo, r.descMr, r.descEn].join(' ').toLowerCase();
      return hay.includes(q);
    });

    const sort = state.n9.sort;
    list.sort((a, b) => {
      if (sort === 'bal_desc') return calcN9(b).balance - calcN9(a).balance;
      if (sort === 'demand_desc') return calcN9(b).totalDemand - calcN9(a).totalDemand;
      if (sort === 'coll_desc') return calcN9(b).totalCollection - calcN9(a).totalCollection;
      if (sort === 'prop_asc') return compareProps(a.propNo, b.propNo);
      return num(a.srNo) - num(b.srNo);
    });
    return list;
  }

  function renderNamuna9() {
    const all = S.store.namuna9;
    let aColl = 0, aBal = 0, aPaid = 0, aPend = 0, aFlag = 0, aZero = 0, aTotal = 0;
    for (const r of all) {
      const c = calcN9(r);
      aColl += c.totalCollection; aBal += c.balance; aTotal += c.totalDemand;
      if (c.status === 'paid') aPaid++;
      else if (c.status === 'zero') aZero++;
      else aPend++;
      if (r.propNo && !S.store.n8ByProp.has(r.propNo)) aFlag++;
    }
    const collCnt = all.filter((r) => matchN9Filter(r, 'has_coll')).length;
    const dupCnt = all.filter((r) => matchN9Filter(r, 'duplicate')).length;
    const waterCnt = all.filter((r) => matchN9Filter(r, 'water')).length;
    const rebateCnt = all.filter((r) => matchN9Filter(r, 'rebate')).length;

    $('kpiStripN9').innerHTML = `<div class="kpi-grid">
      ${pastelCardHtml({ tone: 'mint', iconSvg: ICONS.check, titleMr: 'वसुली पूर्ण', titleEn: 'Paid / Collected', countLabel: `नोंदी: ${aPaid}`, valText: `जमा: ${formatCompactINR(aColl)}`, targetNav: 'namuna9', targetFilter: 'has_coll' })}
      ${pastelCardHtml({ tone: 'sun', iconSvg: ICONS.clock, titleMr: 'बाकी असलेले', titleEn: 'Pending Tax', countLabel: `नोंदी: ${aPend}`, valText: `बाकी: ${formatCompactINR(aBal)}`, targetNav: 'namuna9', targetFilter: 'pending' })}
      ${pastelCardHtml({ tone: 'rose', iconSvg: ICONS.bell, titleMr: 'फक्त न.९ / दुहेरी', titleEn: 'Flags & N9 Only', countLabel: `फक्त न.९: ${aFlag}`, valText: `दुहेरी: ${dupCnt}`, targetNav: 'namuna9', targetFilter: 'mismatch' })}
      ${pastelCardHtml({ tone: 'sky', iconSvg: ICONS.file, titleMr: 'एकूण मागणी', titleEn: 'Total Demand', countLabel: `नोंदी: ${all.length}`, valText: `${formatCompactINR(aTotal)}`, targetNav: 'namuna9', targetFilter: 'all' })}
    </div>`;
    $('kpiStripN9').querySelectorAll('[data-card-nav]').forEach((b) => {
      b.addEventListener('click', () => { state.n9.filter = b.dataset.cardFilter; state.n9.page = 1; renderNamuna9(); });
    });

    const chips = [
      { id: 'all', cls: 'tab-orange', label: 'All / सर्व', cnt: all.length },
      { id: 'has_coll', cls: 'tab-mint', label: 'Collected / वसुली', cnt: collCnt },
      { id: 'paid', cls: 'tab-mint', label: 'Paid / पूर्ण', cnt: aPaid },
      { id: 'pending', cls: 'tab-sun', label: 'Pending / बाकी', cnt: aPend },
      { id: 'mismatch', cls: 'tab-rose', label: 'N9 Only / फक्त न.९', cnt: aFlag },
      { id: 'water', cls: 'tab-sky', label: 'Water / पाणीपट्टी', cnt: waterCnt },
      { id: 'rebate', cls: 'tab-sky', label: 'Rebate / सुट', cnt: rebateCnt },
      { id: 'zero', cls: 'tab-muted', label: 'Zero / शून्य', cnt: aZero },
    ];

    $('chipsN9').innerHTML = chips.map((c) => `
      <button type="button" class="folder-tab ${c.cls}${state.n9.filter === c.id ? ' active' : ''}" data-chip="${c.id}">
        <span>${c.label}</span>
        <span class="chip-count">(${c.cnt})</span>
      </button>
    `).join('');

    $('chipsN9').querySelectorAll('[data-chip]').forEach((b) => {
      b.addEventListener('click', () => {
        state.n9.filter = b.dataset.chip;
        state.n9.page = 1;
        renderNamuna9();
      });
    });

    $('clearSearchN9').hidden = !state.n9.search;
    const filtered = filterAndSortN9();

    let sArr = 0, sCur = 0, sDem = 0, sColl = 0, sReb = 0, sBal = 0;
    for (const r of filtered) {
      const c = calcN9(r);
      sArr += c.totalArr; sCur += c.totalCur; sDem += c.totalDemand;
      sColl += c.totalCollection; sReb += c.rebate; sBal += c.balance;
    }

    $('summaryStripN9').innerHTML = `
      <div class="summary-cell"><span class="mr">थकबाकी मागणी</span><span class="en">Arrears Demand</span><strong>${formatINR(sArr)}</strong></div>
      <div class="summary-cell"><span class="mr">चालू मागणी</span><span class="en">Current Demand</span><strong>${formatINR(sCur)}</strong></div>
      <div class="summary-cell"><span class="mr">एकूण मागणी</span><span class="en">Total Demand</span><strong>${formatINR(sDem)}</strong></div>
      <div class="summary-cell is-ok"><span class="mr">एकूण वसुली / सुट</span><span class="en">Collected (Reb. ${formatINR(sReb)})</span><strong>${formatINR(sColl)}</strong></div>
      <div class="summary-cell is-warn"><span class="mr">येणे बाकी</span><span class="en">Closing Balance</span><strong>${formatINR(sBal)}</strong></div>
    `;

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.n9.page > totalPages) state.n9.page = totalPages;
    const start = (state.n9.page - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    $('metaN9').textContent = `दाखवत आहे ${filtered.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, filtered.length)} पैकी ${filtered.length.toLocaleString('en-IN')} नोंदी | Showing ${filtered.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString('en-IN')} records`;

    $('tbodyN9').innerHTML = pageRows.length ? pageRows.map((r) => {
      const c = calcN9(r);
      const isMismatch = r.propNo && !S.store.n8ByProp.has(r.propNo);
      const isFlag = !r.ownerMr || !r.propNo || isMismatch;
      const cellMoney = (tot, arr, cur) => `
        <span class="money-main">${formatINR(tot)}</span>
        ${(arr || cur) ? `<span class="money-sub">${Math.round(arr)} + ${Math.round(cur)}</span>` : '<span class="money-sub">0</span>'}
      `;
      return `
        <tr class="${isFlag ? 'is-flagged' : ''}">
          <td class="col-num">${r.srNo}</td>
          <td class="col-prop">
            <span class="prop-tag">${esc(r.propNo || 'रिक्त')}</span>
            ${isMismatch ? '<div style="margin-top:3px"><span class="badge badge-flag"><span>फक्त न.९</span><span class="en">N9 Only</span></span></div>' : ''}
          </td>
          <td class="col-owner">
            <div class="owner-with-avatar">
              ${avatarBadge(r.ownerEn, r.ownerMr, r.propNo)}
              <div>
                ${biCell(r.ownerMr, r.ownerEn, { emptyWarn: true })}
                ${r.receiptNo ? `<span class="money-sub">पावती / Rcpt: ${esc(r.receiptNo)} ${r.receiptDate ? '(' + esc(r.receiptDate) + ')' : ''}</span>` : ''}
              </div>
            </div>
          </td>
          <td class="col-money">${cellMoney(c.dHouse, c.dHouseArr, c.dHouseCur)}</td>
          <td class="col-money">${cellMoney(c.dLight, c.dLightArr, c.dLightCur)}</td>
          <td class="col-money">${cellMoney(c.dHealth, c.dHealthArr, c.dHealthCur)}</td>
          <td class="col-money">${cellMoney(c.dWater, c.dWaterArr, c.dWaterCur)}</td>
          <td class="col-money col-total">${cellMoney(c.totalDemand, c.totalArr, c.totalCur)}</td>
          <td class="col-money"><span class="money-main" style="color:${c.totalCollection > 0 ? 'var(--mint-text)' : 'var(--text-muted)'}">${formatINR(c.totalCollection)}</span></td>
          <td class="col-money">${c.rebate > 0 ? formatINR(c.rebate) : '₹0'}</td>
          <td class="col-money"><span class="money-bal${c.balance <= 0 ? ' is-zero' : ''}">${formatINR(c.balance)}</span></td>
          <td class="col-status">${statusBadge(c.status)}</td>
          <td class="col-actions">
            <div class="row-actions">
              ${A.canWrite() ? `<button class="act-btn act-primary" type="button" data-collect-n9="${esc(r.id)}">वसुली<br><small>Collect</small></button>` : ''}
              ${A.canWrite() ? `<button class="act-btn" type="button" data-edit-n9="${esc(r.id)}">मागणी<br><small>Edit</small></button>` : ''}
              <button class="act-btn" type="button" data-print-prop="${esc(r.propNo)}">उतारा<br><small>Print</small></button>
            </div>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="13" class="empty-cell">कोणत्याही नोंदी सापडल्या नाहीत / No matching Namuna 9 records found.</td></tr>`;

    $('tbodyN9').querySelectorAll('[data-collect-n9]').forEach((b) => {
      b.addEventListener('click', () => openN9Modal(b.dataset.collectN9, 'collect'));
    });
    $('tbodyN9').querySelectorAll('[data-edit-n9]').forEach((b) => {
      b.addEventListener('click', () => openN9Modal(b.dataset.editN9, 'demand'));
    });
    $('tbodyN9').querySelectorAll('[data-print-prop]').forEach((b) => {
      b.addEventListener('click', () => setView('extract', { extractProp: b.dataset.printProp, extractMode: 'n9' }));
    });

    renderPager($('pagerN9'), state.n9.page, totalPages, (p) => {
      state.n9.page = p;
      renderNamuna9();
    });

    renderMobNamuna9(all, filtered, pageRows, totalPages, { collCnt, dupCnt, waterCnt, rebateCnt, aPaid, aPend, aFlag, aZero });
  }

  /* -------------------- Pagination -------------------- */
  function renderPager(container, page, totalPages, onPage) {
    const pages = [];
    const add = (p) => { if (p >= 1 && p <= totalPages && !pages.includes(p)) pages.push(p); };
    add(1);
    for (let p = page - 1; p <= page + 1; p++) add(p);
    add(totalPages);
    pages.sort((a, b) => a - b);

    let html = `<button class="pager-btn" type="button" data-p="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← मागे / Previous</button><div class="pager-controls">`;
    let prev = 0;
    for (const p of pages) {
      if (p - prev > 1) html += `<span style="padding:0 4px;color:var(--text-en)">…</span>`;
      html += `<button class="pager-btn${p === page ? ' active' : ''}" type="button" data-p="${p}">${p}</button>`;
      prev = p;
    }
    html += `</div><button class="pager-btn" type="button" data-p="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>पुढे / Next →</button>`;
    container.innerHTML = html;

    container.querySelectorAll('[data-p]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = Number(btn.dataset.p);
        if (p >= 1 && p <= totalPages && p !== page) onPage(p);
      });
    });
  }

  /* -------------------- Modals: Namuna 8 Add/Edit -------------------- */
  function openN8Modal(id = null) {
    const existing = id ? S.store.namuna8.find((x) => x.id === id) : null;
    const isNew = !existing;
    const r = existing ? structuredClone(existing) : {
      id: `n8_${Date.now()}`,
      srNo: S.nextSrNo(S.store.namuna8),
      gpMr: S.store.meta.villageMr || 'लोणी',
      gpEn: S.store.meta.villageEn || 'Loni',
      plotNo: '', lgdCode: S.store.meta.lgdCode || '179972',
      propNo: '', ownerMr: '', ownerEn: '',
      gender: '', category: '', relType: '', relNameMr: '', relNameEn: '',
      occupierMr: 'स्वता', occupierEn: 'Self',
      lenFt: 0, widFt: 0, lenM: 0, widM: 0, rate: 10.76,
      mobile: '', aadhar: '', addrMr: 'लोणी', addrEn: 'Loni', note: '',
    };

    const body = `
      <form id="n8ModalForm" class="form-section" style="gap:14px">
        ${r.note ? `<div class="audit-item tone-warn"><div><div class="mr">नोंद / Excel सूचना</div><div class="en">${esc(r.note)}</div></div></div>` : ''}
        <div class="form-grid grid-3">
          <label class="field">
            <span class="label-bi"><span class="mr">मालमत्ता क्रमांक *</span><span class="en">Property Number</span></span>
            <input name="propNo" type="text" required value="${esc(r.propNo)}" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">प्लॉट / सर्वे क्र.</span><span class="en">Plot / Survey No.</span></span>
            <input name="plotNo" type="text" value="${esc(r.plotNo)}" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">अ.क्र.</span><span class="en">Sr. No.</span></span>
            <input name="srNo" type="number" required value="${r.srNo}" />
          </label>
        </div>

        <div class="form-grid grid-2">
          <label class="field">
            <span class="label-bi"><span class="mr">मालकाचे नाव (मराठी) *</span><span class="en">Owner Name (Marathi)</span></span>
            <input name="ownerMr" id="m8_ownerMr" type="text" required value="${esc(r.ownerMr)}" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">मालकाचे नाव (English)</span><span class="en">Owner Name (English — auto/editable)</span></span>
            <input name="ownerEn" id="m8_ownerEn" type="text" value="${esc(r.ownerEn)}" />
          </label>
        </div>

        <div class="form-grid grid-2">
          <label class="field">
            <span class="label-bi"><span class="mr">भोगवटादार (मराठी)</span><span class="en">Occupier (Marathi)</span></span>
            <input name="occupierMr" id="m8_occMr" type="text" value="${esc(r.occupierMr)}" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">भोगवटादार (English)</span><span class="en">Occupier (English)</span></span>
            <input name="occupierEn" id="m8_occEn" type="text" value="${esc(r.occupierEn)}" />
          </label>
        </div>

        <div class="form-grid grid-4">
          <label class="field">
            <span class="label-bi"><span class="mr">लिंग</span><span class="en">Gender</span></span>
            <select name="gender">
              <option value="">— निवडा —</option>
              <option value="Male" ${r.gender === 'Male' ? 'selected' : ''}>पुरुष / Male</option>
              <option value="Female" ${r.gender === 'Female' ? 'selected' : ''}>स्त्री / Female</option>
              <option value="Other" ${r.gender === 'Other' ? 'selected' : ''}>इतर / Other</option>
              <option value="Org" ${r.gender === 'Org' ? 'selected' : ''}>संस्था / Org</option>
            </select>
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">प्रवर्ग</span><span class="en">Category</span></span>
            <select name="category">
              <option value="">— निवडा —</option>
              ${['OPEN', 'OBC', 'SC', 'ST', 'VJ/NT', 'SBC', 'EWS'].map((cat) => `<option value="${cat}" ${r.category === cat ? 'selected' : ''}>${CATEGORY_MR[cat]} / ${cat}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">नाते प्रकार</span><span class="en">S/o · W/o · D/o</span></span>
            <select name="relType">
              <option value="">— निवडा —</option>
              <option value="S/o" ${r.relType === 'S/o' ? 'selected' : ''}>S/o · मुलगा</option>
              <option value="W/o" ${r.relType === 'W/o' ? 'selected' : ''}>W/o · पत्नी</option>
              <option value="D/o" ${r.relType === 'D/o' ? 'selected' : ''}>D/o · मुलगी</option>
              <option value="C/o" ${r.relType === 'C/o' ? 'selected' : ''}>C/o · द्वारे</option>
            </select>
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">नातेवाईकाचे नाव</span><span class="en">Father / Husband</span></span>
            <input name="relNameMr" type="text" value="${esc(r.relNameMr || '')}" placeholder="उदा. नरसिंग रायवाड" />
          </label>
        </div>

        <div class="form-grid grid-5">
          <label class="field"><span class="label-bi"><span class="mr">लांबी (फुट)</span><span class="en">Length (ft)</span></span><input name="lenFt" type="number" step="any" min="0" value="${num(r.lenFt)}" /></label>
          <label class="field"><span class="label-bi"><span class="mr">रुंदी (फुट)</span><span class="en">Width (ft)</span></span><input name="widFt" type="number" step="any" min="0" value="${num(r.widFt)}" /></label>
          <label class="field"><span class="label-bi"><span class="mr">वार्षिक दर</span><span class="en">Rate Factor</span></span><input name="rate" type="number" step="any" min="0.01" value="${num(r.rate) || 10.76}" /></label>
          <label class="field"><span class="label-bi"><span class="mr">लांबी (मी.)</span><span class="en">Length (m)</span></span><input name="lenM" type="number" step="any" min="0" value="${num(r.lenM)}" /></label>
          <label class="field"><span class="label-bi"><span class="mr">रुंदी (मी.)</span><span class="en">Width (m)</span></span><input name="widM" type="number" step="any" min="0" value="${num(r.widM)}" /></label>
        </div>

        <div class="calc-strip">
          <div class="calc-box"><span class="label-bi"><span class="mr">चौ. फुट</span><span class="en">Area (Sq.Ft)</span></span><strong id="m8_sqft">0.00</strong></div>
          <div class="calc-box"><span class="label-bi"><span class="mr">चौ. मीटर</span><span class="en">Area (Sq.M)</span></span><strong id="m8_sqm">0.00</strong></div>
          <div class="calc-box"><span class="label-bi"><span class="mr">मी × मी</span><span class="en">Meter Calc</span></span><strong id="m8_mcalc">0.00</strong></div>
        </div>

        <div class="form-grid grid-3">
          <label class="field"><span class="label-bi"><span class="mr">मोबाईल क्र. (१० अंकी)</span><span class="en">Mobile No. (10 digits only)</span></span><input name="mobile" id="m8_mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" placeholder="9876543210" value="${esc(sanitizeMobile(r.mobile))}" /><span id="m8_mobileWarn" class="field-hint"></span></label>
          <label class="field"><span class="label-bi"><span class="mr">आधार क्र. (१२ अंकी)</span><span class="en">Aadhaar No. (12 digits only)</span></span><input name="aadhar" id="m8_aadhar" type="text" inputmode="numeric" maxlength="12" pattern="[0-9]{12}" placeholder="123456789012" value="${esc(sanitizeAadhar(r.aadhar))}" /><span id="m8_aadharWarn" class="field-hint"></span></label>
          <label class="field"><span class="label-bi"><span class="mr">पत्ता</span><span class="en">Address</span></span><input name="addrMr" type="text" value="${esc(r.addrMr)}" /></label>
        </div>

        <div class="form-actions" style="justify-content:${isNew || !A.canDelete() ? 'flex-end' : 'space-between'}">
          ${isNew || !A.canDelete() ? '' : `<button type="button" id="m8_del" class="btn btn-danger"><span class="bi"><span class="mr">हटवा</span><span class="en">Delete</span></span></button>`}
          <div style="display:flex;gap:8px">
            <button type="button" id="m8_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
            <button type="submit" class="btn btn-primary"><span class="bi"><span class="mr">जतन करा</span><span class="en">Save Record</span></span></button>
          </div>
        </div>
      </form>
    `;

    openModal(
      isNew ? 'नवीन मालमत्ता नोंद (नमुना ८)' : `मालमत्ता #${r.propNo} संपादन (नमुना ८)`,
      isNew ? 'Add New Property Record (Namuna No. 8)' : `Edit Property #${r.propNo} (Namuna No. 8)`,
      body,
      (root) => {
        const form = root.querySelector('#n8ModalForm');
        let enTouched = !isNew && Boolean(r.ownerEn);
        let occTouched = !isNew && Boolean(r.occupierEn);

        const updateAreas = () => {
          const c = calcN8({
            lenFt: form.lenFt.value, widFt: form.widFt.value,
            lenM: form.lenM.value, widM: form.widM.value, rate: form.rate.value,
          });
          root.querySelector('#m8_sqft').textContent = c.areaSqFt.toFixed(2);
          root.querySelector('#m8_sqm').textContent = c.areaSqM.toFixed(2);
          root.querySelector('#m8_mcalc').textContent = c.areaMeterCalc.toFixed(2);
        };
        updateAreas();
        ['lenFt', 'widFt', 'lenM', 'widM', 'rate'].forEach((k) => form[k].addEventListener('input', updateAreas));

        form.ownerMr.addEventListener('input', () => {
          if (!enTouched) form.ownerEn.value = T.transliterate(form.ownerMr.value);
        });
        form.ownerEn.addEventListener('input', () => { enTouched = true; });
        form.occupierMr.addEventListener('input', () => {
          if (!occTouched) form.occupierEn.value = T.transliterate(form.occupierMr.value);
        });
        form.occupierEn.addEventListener('input', () => { occTouched = true; });
        const m8MobileWarn = root.querySelector('#m8_mobileWarn');
        form.mobile.addEventListener('input', () => {
          form.mobile.value = sanitizeMobile(form.mobile.value);
          if (form.mobile.value.length === 0 || form.mobile.value.length === 10) validateMobileInput(form.mobile, m8MobileWarn);
        });
        form.mobile.addEventListener('blur', () => validateMobileInput(form.mobile, m8MobileWarn));
        const m8AadharWarn = root.querySelector('#m8_aadharWarn');
        form.aadhar.addEventListener('input', () => {
          form.aadhar.value = sanitizeAadhar(form.aadhar.value);
          if (form.aadhar.value.length === 0 || form.aadhar.value.length === 12) validateAadharInput(form.aadhar, m8AadharWarn);
        });
        form.aadhar.addEventListener('blur', () => validateAadharInput(form.aadhar, m8AadharWarn));

        root.querySelector('#m8_cancel').addEventListener('click', closeModal);
        const delBtn = root.querySelector('#m8_del');
        if (delBtn) {
          delBtn.addEventListener('click', async () => {
            if (!A.canDelete()) return;
            if (!confirm(`मालमत्ता क्र. ${r.propNo} हटवायची आहे का?\nDelete Property No. ${r.propNo} from Namuna 8?`)) return;
            try {
              await S.deleteN8(r.id);
              closeModal();
              showToast('नोंद हटवली', 'Namuna 8 record deleted', 'warn');
              renderActiveView();
            } catch (err) { handleAuthError(err); }
          });
        }

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const propNo = T.normalizeDigits(form.propNo.value.trim());
          const ownerMr = form.ownerMr.value.trim();
          if (!propNo || !ownerMr) {
            showToast('मालमत्ता क्र. व नाव आवश्यक आहे', 'Property No. and Owner Name are required', 'error');
            return;
          }
          if (!validateMobileInput(form.mobile, m8MobileWarn)) {
            showToast('मोबाईल नंबर अचूक १० अंकी असावा', 'Mobile number must be exactly 10 digits', 'error');
            form.mobile.focus();
            return;
          }
          if (!validateAadharInput(form.aadhar, m8AadharWarn)) {
            showToast('आधार नंबर अचूक १२ अंकी असावा', 'Aadhaar number must be exactly 12 digits', 'error');
            form.aadhar.focus();
            return;
          }
          const updated = {
            ...r,
            srNo: num(form.srNo.value) || r.srNo,
            propNo,
            plotNo: form.plotNo.value.trim(),
            ownerMr,
            ownerEn: form.ownerEn.value.trim() || T.transliterate(ownerMr),
            gender: form.gender.value,
            category: form.category.value,
            relType: form.relType.value,
            relNameMr: form.relNameMr.value.trim(),
            relNameEn: T.transliterate(form.relNameMr.value.trim()),
            occupierMr: form.occupierMr.value.trim() || 'स्वता',
            occupierEn: form.occupierEn.value.trim() || T.transliterate(form.occupierMr.value || 'स्वता'),
            lenFt: num(form.lenFt.value),
            widFt: num(form.widFt.value),
            lenM: num(form.lenM.value),
            widM: num(form.widM.value),
            rate: num(form.rate.value) > 0 ? num(form.rate.value) : 10.76,
            mobile: form.mobile.value.trim(),
            aadhar: form.aadhar.value.trim(),
            addrMr: form.addrMr.value.trim() || 'लोणी',
            addrEn: T.transliterate(form.addrMr.value.trim() || 'लोणी'),
            note: '',
          };
          if (!ensureCanWrite()) return;
          try {
            await S.saveN8(updated);
            closeModal();
            showToast(isNew ? 'नवीन मालमत्ता जतन झाली' : 'मालमत्ता अद्ययावत झाली', `Property #${propNo} saved to Namuna 8`);
            renderActiveView();
          } catch (err) { handleAuthError(err); }
        });
      },
    );
  }

  /* -------------------- Modals: Namuna 9 Collect / Demand Edit -------------------- */
  function buildCollectFormHtml(r, prefix = 'm9c') {
    const c = calcN9(r);
    const col = r.collection || {};
    const heads = [
      { key: 'house', mr: 'घरपट्टी', en: 'House Tax', da: c.dHouseArr, dc: c.dHouseCur, ca: num(col.houseArr), cc: num(col.houseCur) },
      { key: 'light', mr: 'विजकर', en: 'Light Tax', da: c.dLightArr, dc: c.dLightCur, ca: num(col.lightArr), cc: num(col.lightCur) },
      { key: 'health', mr: 'आरोग्यकर', en: 'Health Tax', da: c.dHealthArr, dc: c.dHealthCur, ca: num(col.healthArr), cc: num(col.healthCur) },
      { key: 'water', mr: 'पाणीपट्टी', en: 'Water Tax', da: c.dWaterArr, dc: c.dWaterCur, ca: num(col.waterArr), cc: num(col.waterCur) },
    ];
    return `
      <div class="collect-card">
        <div>
          <span class="prop-tag">#${esc(r.propNo || '—')}</span>
          <strong style="margin-left:8px">${esc(r.ownerMr)}</strong>
          <div style="font-size:12px;color:var(--text-en);margin-top:2px">${esc(r.ownerEn)}</div>
        </div>
        <button type="button" id="${prefix}_fillAll" class="btn btn-secondary btn-sm">
          <span class="bi"><span class="mr">पूर्ण रक्कम भरा</span><span class="en">Fill Full Balance (${formatINR(c.totalDemand)})</span></span>
        </button>
      </div>

      <div class="form-grid grid-2" style="margin-bottom:14px">
        <label class="field">
          <span class="label-bi"><span class="mr">पावती क्रमांक</span><span class="en">Receipt Number</span></span>
          <input id="${prefix}_receiptNo" type="text" value="${esc(r.receiptNo)}" placeholder="उदा. 42/105" />
        </label>
        <label class="field">
          <span class="label-bi"><span class="mr">पावती दिनांक</span><span class="en">Receipt Date</span></span>
          <input id="${prefix}_receiptDate" type="date" value="${esc(r.receiptDate || todayISO())}" />
        </label>
      </div>

      <div class="table-scroll">
        <table class="collect-table">
          <thead>
            <tr>
              <th>कर प्रकार / Tax Head</th>
              <th>मागणी (थक.)<br><small>Dem. Arr.</small></th>
              <th>मागणी (चालू)<br><small>Dem. Cur.</small></th>
              <th>वसुली (थकबाकी)<br><small>Coll. Arrears (₹)</small></th>
              <th>वसुली (चालू)<br><small>Coll. Current (₹)</small></th>
              <th>शिल्लक<br><small>Due</small></th>
            </tr>
          </thead>
          <tbody>
            ${heads.map((h) => `
              <tr>
                <td><div class="bi"><span class="mr">${h.mr}</span><span class="en">${h.en}</span></div></td>
                <td style="text-align:right">${formatINR(h.da)}</td>
                <td style="text-align:right">${formatINR(h.dc)}</td>
                <td><input type="number" step="1" min="0" data-ckey="${h.key}Arr" data-max="${h.da}" value="${h.ca}" /></td>
                <td><input type="number" step="1" min="0" data-ckey="${h.key}Cur" data-max="${h.dc}" value="${h.cc}" /></td>
                <td style="text-align:right;font-weight:700" id="${prefix}_bal_${h.key}">₹0</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="form-grid grid-2" style="margin-bottom:14px">
        <label class="field">
          <span class="label-bi"><span class="mr">सुट (रुपयांत)</span><span class="en">Rebate / Concession (₹)</span></span>
          <input id="${prefix}_rebate" type="number" step="1" min="0" value="${num(r.rebate)}" />
        </label>
        <label class="field">
          <span class="label-bi"><span class="mr">सुट आदेश शेरा</span><span class="en">Rebate Order Reference / Remark</span></span>
          <input id="${prefix}_rebateOrder" type="text" value="${esc(r.rebateOrder)}" placeholder="उदा. ग्रा.पं. ठराव क्र. ..." />
        </label>
      </div>

      <div class="calc-strip">
        <div class="calc-box"><span class="label-bi"><span class="mr">एकूण मागणी</span><span class="en">Total Demand</span></span><strong>${formatINR(c.totalDemand)}</strong></div>
        <div class="calc-box" style="background:var(--mint-bg);border-color:var(--mint-border)"><span class="label-bi"><span class="mr">एकूण वसुली</span><span class="en">Total Collected</span></span><strong id="${prefix}_totColl" style="color:var(--mint-text)">₹0</strong></div>
        <div class="calc-box" style="background:var(--rose-bg);border-color:var(--rose-border)"><span class="label-bi"><span class="mr">वर्षा अखेर बाकी</span><span class="en">Closing Balance</span></span><strong id="${prefix}_totBal" style="color:var(--rose-text)">₹0</strong></div>
      </div>
    `;
  }

  function wireCollectForm(root, r, prefix, onSaved) {
    const recalc = () => {
      const col = {};
      root.querySelectorAll('[data-ckey]').forEach((inp) => { col[inp.dataset.ckey] = num(inp.value); });
      const reb = num(root.querySelector(`#${prefix}_rebate`).value);
      const calc = calcN9({ demand: r.demand, collection: col, rebate: reb });
      root.querySelector(`#${prefix}_bal_house`).textContent = formatINR(calc.balHouse);
      root.querySelector(`#${prefix}_bal_light`).textContent = formatINR(calc.balLight);
      root.querySelector(`#${prefix}_bal_health`).textContent = formatINR(calc.balHealth);
      root.querySelector(`#${prefix}_bal_water`).textContent = formatINR(calc.balWater);
      root.querySelector(`#${prefix}_totColl`).textContent = formatINR(calc.totalCollection);
      root.querySelector(`#${prefix}_totBal`).textContent = formatINR(calc.balance);
    };
    recalc();

    root.querySelectorAll('[data-ckey]').forEach((inp) => inp.addEventListener('input', recalc));
    root.querySelector(`#${prefix}_rebate`).addEventListener('input', recalc);
    root.querySelector(`#${prefix}_fillAll`).addEventListener('click', () => {
      root.querySelectorAll('[data-ckey]').forEach((inp) => { inp.value = inp.dataset.max || 0; });
      recalc();
    });

    root.querySelector(`#${prefix}_save`).addEventListener('click', async () => {
      if (!ensureCanWrite()) return;
      const col = {};
      root.querySelectorAll('[data-ckey]').forEach((inp) => { col[inp.dataset.ckey] = num(inp.value); });
      const updated = {
        ...r,
        receiptNo: root.querySelector(`#${prefix}_receiptNo`).value.trim(),
        receiptDate: root.querySelector(`#${prefix}_receiptDate`).value.trim(),
        collection: col,
        rebate: num(root.querySelector(`#${prefix}_rebate`).value),
        rebateOrder: root.querySelector(`#${prefix}_rebateOrder`).value.trim(),
      };
      try {
        await S.saveN9(updated);
        onSaved(updated);
      } catch (err) { handleAuthError(err); }
    });
  }

  function openN9Modal(id = null, initialTab = 'collect') {
    const existing = id ? S.store.namuna9.find((x) => x.id === id) : null;
    const isNew = !existing;
    const r = existing ? structuredClone(existing) : {
      id: `n9_${Date.now()}`,
      srNo: S.nextSrNo(S.store.namuna9),
      descMr: '', descEn: '', propNo: '', ownerMr: '', ownerEn: '',
      demand: { houseArr: 0, houseCur: 0, lightArr: 0, lightCur: 0, healthArr: 0, healthCur: 0, waterArr: 0, waterCur: 0 },
      receiptNo: '', receiptDate: '',
      collection: { houseArr: 0, houseCur: 0, lightArr: 0, lightCur: 0, healthArr: 0, healthCur: 0, waterArr: 0, waterCur: 0 },
      rebate: 0, rebateOrder: '',
    };

    const tab = isNew ? 'demand' : initialTab;

    const renderBody = (activeTab) => {
      const tabsHtml = isNew ? '' : `
        <div class="modal-tabs" role="tablist">
          <button type="button" class="modal-tab${activeTab === 'collect' ? ' active' : ''}" data-mtab="collect">वसुली व पावती / Collect Payment</button>
          <button type="button" class="modal-tab${activeTab === 'demand' ? ' active' : ''}" data-mtab="demand">मागणी संपादन / Edit Demand</button>
        </div>
      `;

      if (activeTab === 'collect') {
        return `
          ${tabsHtml}
          ${buildCollectFormHtml(r, 'm9c')}
          <div class="form-actions" style="margin-top:16px">
            <button type="button" id="m9_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
            <button type="button" id="m9c_save" class="btn btn-primary"><span class="bi"><span class="mr">वसुली जतन करा</span><span class="en">Save Receipt &amp; Balance</span></span></button>
          </div>
        `;
      }

      const d = r.demand || {};
      return `
        ${tabsHtml}
        <form id="m9d_form" class="form-section" style="gap:14px">
          <div class="form-grid grid-3">
            <label class="field"><span class="label-bi"><span class="mr">मिळकत क्र. *</span><span class="en">Property No.</span></span><input name="propNo" type="text" required value="${esc(r.propNo)}" /></label>
            <label class="field"><span class="label-bi"><span class="mr">अ.क्र.</span><span class="en">Sr. No.</span></span><input name="srNo" type="number" required value="${r.srNo}" /></label>
            <label class="field"><span class="label-bi"><span class="mr">मिळकतीचे वर्णन</span><span class="en">Description</span></span><input name="descMr" type="text" value="${esc(r.descMr)}" /></label>
          </div>
          <div class="form-grid grid-2">
            <label class="field"><span class="label-bi"><span class="mr">करदात्याचे नाव (मराठी) *</span><span class="en">Taxpayer Name (Marathi)</span></span><input name="ownerMr" type="text" required value="${esc(r.ownerMr)}" /></label>
            <label class="field"><span class="label-bi"><span class="mr">करदात्याचे नाव (English)</span><span class="en">Taxpayer Name (English)</span></span><input name="ownerEn" type="text" value="${esc(r.ownerEn)}" /></label>
          </div>
          <div class="tax-entry-grid">
            <div class="tax-entry-head"><span>कर प्रकार / Tax Head</span><span>थकबाकी / Arrears (₹)</span><span>चालू / Current (₹)</span><span>एकूण / Total (₹)</span></div>
            ${[
          ['house', 'घरपट्टी', 'House Tax'],
          ['light', 'विजकर', 'Light Tax'],
          ['health', 'आरोग्यकर', 'Health Tax'],
          ['water', 'पाणीपट्टी', 'Water Tax'],
        ].map(([k, mr, en]) => `
              <div class="tax-entry-row">
                <div class="bi"><span class="mr">${mr}</span><span class="en">${en}</span></div>
                <input name="${k}Arr" type="number" step="1" min="0" value="${num(d[k + 'Arr'])}" />
                <input name="${k}Cur" type="number" step="1" min="0" value="${num(d[k + 'Cur'])}" />
                <output id="m9d_t_${k}">₹0</output>
              </div>
            `).join('')}
            <div class="tax-entry-foot">
              <div class="bi"><span class="mr">एकूण कर मागणी</span><span class="en">Grand Total</span></div>
              <output id="m9d_t_arr">₹0</output>
              <output id="m9d_t_cur">₹0</output>
              <output id="m9d_t_grand" class="grand-val">₹0</output>
            </div>
          </div>
          <div class="form-actions" style="justify-content:${isNew || !A.canDelete() ? 'flex-end' : 'space-between'}">
            ${isNew || !A.canDelete() ? '' : `<button type="button" id="m9_del" class="btn btn-danger"><span class="bi"><span class="mr">हटवा</span><span class="en">Delete</span></span></button>`}
            <div style="display:flex;gap:8px">
              <button type="button" id="m9_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
              <button type="submit" class="btn btn-primary"><span class="bi"><span class="mr">मागणी जतन करा</span><span class="en">Save Demand</span></span></button>
            </div>
          </div>
        </form>
      `;
    };

    const mount = (root, activeTab) => {
      root.querySelectorAll('[data-mtab]').forEach((b) => {
        b.addEventListener('click', () => {
          root.innerHTML = renderBody(b.dataset.mtab);
          mount(root, b.dataset.mtab);
        });
      });
      const cancelBtn = root.querySelector('#m9_cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

      if (activeTab === 'collect') {
        wireCollectForm(root, r, 'm9c', (updated) => {
          closeModal();
          showToast('वसुली नोंद जतन झाली', `Receipt saved for Property #${updated.propNo}`);
          renderActiveView();
        });
      } else {
        const form = root.querySelector('#m9d_form');
        let enTouched = !isNew && Boolean(r.ownerEn);
        form.ownerMr.addEventListener('input', () => { if (!enTouched) form.ownerEn.value = T.transliterate(form.ownerMr.value); });
        form.ownerEn.addEventListener('input', () => { enTouched = true; });

        const recalcDem = () => {
          const calc = calcN9({
            demand: {
              houseArr: form.houseArr.value, houseCur: form.houseCur.value,
              lightArr: form.lightArr.value, lightCur: form.lightCur.value,
              healthArr: form.healthArr.value, healthCur: form.healthCur.value,
              waterArr: form.waterArr.value, waterCur: form.waterCur.value,
            },
          });
          root.querySelector('#m9d_t_house').textContent = formatINR(calc.dHouse);
          root.querySelector('#m9d_t_light').textContent = formatINR(calc.dLight);
          root.querySelector('#m9d_t_health').textContent = formatINR(calc.dHealth);
          root.querySelector('#m9d_t_water').textContent = formatINR(calc.dWater);
          root.querySelector('#m9d_t_arr').textContent = formatINR(calc.totalArr);
          root.querySelector('#m9d_t_cur').textContent = formatINR(calc.totalCur);
          root.querySelector('#m9d_t_grand').textContent = formatINR(calc.totalDemand);
        };
        recalcDem();
        ['houseArr', 'houseCur', 'lightArr', 'lightCur', 'healthArr', 'healthCur', 'waterArr', 'waterCur']
          .forEach((k) => form[k].addEventListener('input', recalcDem));

        const delBtn = root.querySelector('#m9_del');
        if (delBtn) {
          delBtn.addEventListener('click', async () => {
            if (!A.canDelete()) return;
            if (!confirm(`मिळकत क्र. ${r.propNo} ची नमुना ९ नोंद हटवायची का?\nDelete Namuna 9 record for Property ${r.propNo}?`)) return;
            try {
              await S.deleteN9(r.id);
              closeModal();
              showToast('नोंद हटवली', 'Namuna 9 record deleted', 'warn');
              renderActiveView();
            } catch (err) { handleAuthError(err); }
          });
        }

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const propNo = T.normalizeDigits(form.propNo.value.trim());
          const ownerMr = form.ownerMr.value.trim();
          if (!propNo || !ownerMr) {
            showToast('मिळकत क्र. व नाव आवश्यक आहे', 'Property No. and Taxpayer Name are required', 'error');
            return;
          }
          const updated = {
            ...r,
            srNo: num(form.srNo.value) || r.srNo,
            propNo,
            descMr: form.descMr.value.trim(),
            descEn: T.transliterate(form.descMr.value.trim()),
            ownerMr,
            ownerEn: form.ownerEn.value.trim() || T.transliterate(ownerMr),
            demand: {
              houseArr: num(form.houseArr.value), houseCur: num(form.houseCur.value),
              lightArr: num(form.lightArr.value), lightCur: num(form.lightCur.value),
              healthArr: num(form.healthArr.value), healthCur: num(form.healthCur.value),
              waterArr: num(form.waterArr.value), waterCur: num(form.waterCur.value),
            },
          };
          if (!ensureCanWrite()) return;
          try {
            await S.saveN9(updated);
            closeModal();
            showToast(isNew ? 'नवीन मागणी नोंद जतन' : 'मागणी अद्ययावत झाली', `Demand saved for Property #${propNo}`);
            renderActiveView();
          } catch (err) { handleAuthError(err); }
        });
      }
    };

    openModal(
      isNew ? 'नवीन कर मागणी नोंद (नमुना ९)' : `मिळकत #${r.propNo} — नमुना ९ नोंद`,
      isNew ? 'Add New Tax Demand (Namuna No. 9)' : `Manage Tax Demand & Receipt — Property #${r.propNo}`,
      renderBody(tab),
      (root) => mount(root, tab),
    );
  }

  /* -------------------- View 4: Separate Data Entry Workspace -------------------- */
  function renderEntryView() {
    updateN8EntryCalcs();
    updateN9EntryCalcs();
    if (state.quickReceiptId) {
      renderQuickReceiptForm(state.quickReceiptId);
    }
  }

  function updateN8EntryCalcs() {
    const c8 = calcN8({
      lenFt: $('ce_lenFt').value, widFt: $('ce_widFt').value,
      lenM: $('ce_lenM').value, widM: $('ce_widM').value, rate: $('ce_rate').value,
    });
    $('ce_areaSqFt').textContent = c8.areaSqFt.toFixed(2);
    $('ce_areaSqM').textContent = c8.areaSqM.toFixed(2);
    $('ce_areaMeterCalc').textContent = c8.areaMeterCalc.toFixed(2);
  }

  function updateN9EntryCalcs() {
    const c9 = calcN9({
      demand: {
        houseArr: $('n9e_d_houseArr').value, houseCur: $('n9e_d_houseCur').value,
        lightArr: $('n9e_d_lightArr').value, lightCur: $('n9e_d_lightCur').value,
        healthArr: $('n9e_d_healthArr').value, healthCur: $('n9e_d_healthCur').value,
        waterArr: $('n9e_d_waterArr').value, waterCur: $('n9e_d_waterCur').value,
      },
    });
    $('n9e_t_house').textContent = formatINR(c9.dHouse);
    $('n9e_t_light').textContent = formatINR(c9.dLight);
    $('n9e_t_health').textContent = formatINR(c9.dHealth);
    $('n9e_t_water').textContent = formatINR(c9.dWater);
    $('n9e_t_arr').textContent = formatINR(c9.totalArr);
    $('n9e_t_cur').textContent = formatINR(c9.totalCur);
    $('n9e_t_grand').textContent = formatINR(c9.totalDemand);
  }

  function switchEntryTab(tabName) {
    document.querySelectorAll('[data-entry-tab]').forEach((b) => {
      const act = b.dataset.entryTab === tabName;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });
    $('entryTab-n8').hidden = tabName !== 'n8';
    $('entryTab-n9demand').hidden = tabName !== 'n9demand';
    $('entryTab-receipt').hidden = tabName !== 'receipt';
  }

  function renderQuickReceiptForm(id) {
    const r = S.store.namuna9.find((x) => x.id === id);
    const area = $('qr_formArea');
    if (!r) {
      area.className = 'qr-empty-state';
      area.innerHTML = `<div class="bi"><p class="mr">मिळकत निवडा</p><p class="en">Select a property above to load live dues and record payment.</p></div>`;
      return;
    }
    state.quickReceiptId = r.id;
    area.className = '';
    area.innerHTML = `
      ${buildCollectFormHtml(r, 'qrc')}
      <div class="form-actions" style="margin-top:16px">
        <button type="button" id="qrc_print" class="btn btn-secondary"><span class="bi"><span class="mr">उतारा प्रिंट करा</span><span class="en">View Print Extract</span></span></button>
        <button type="button" id="qrc_save" class="btn btn-primary btn-lg"><span class="bi"><span class="mr">पावती व वसुली जतन करा</span><span class="en">Save Payment Receipt</span></span></button>
      </div>
    `;
    wireCollectForm(area, r, 'qrc', (updated) => {
      showToast('वसुली नोंद पूर्ण!', `Receipt saved for Property #${updated.propNo}`);
      updateSidebarBadges();
      renderQuickReceiptForm(updated.id);
    });
    area.querySelector('#qrc_print').addEventListener('click', () => {
      setView('extract', { extractProp: r.propNo, extractMode: 'n9' });
    });
  }

  /* -------------------- View 5: Official Print Extract -------------------- */
  function renderExtract() {
    if (state.extractMode !== 'n8' && state.extractMode !== 'n9') state.extractMode = 'n8';
    $('ex_mode').value = state.extractMode;
    const prop = String(state.extractProp || '').trim();
    const r8 = S.store.n8ByProp.get(prop) || S.store.namuna8[0];
    const r9 = S.store.n9ByProp.get(prop) || S.store.namuna9[0];

    const today = new Date().toLocaleDateString('en-IN');
    const mode = state.extractMode;
    let html = '';

    if (mode === 'n8' && r8) {
      const c = calcN8(r8);
      html += `
        <article class="extract-card">
          <header class="extract-header">
            <div class="kicker">महाराष्ट्र ग्रामपंचायत कर व फी नियम · नियम ३२(१) / Maharashtra GP Tax Rules</div>
            <h2>नमुना नं. ८ — कर आकारणी उतारा (Assessment Extract)</h2>
            <div class="en">ग्रामपंचायत कार्यालय, लोणी | ता. उदगीर | जि. लातूर | GP LGD Code: ${esc(r8.lgdCode || '179972')} | वर्ष: ${esc(S.store.meta.financialYear || '2024-2025')}</div>
          </header>
          <div class="extract-subbar">
            <span><strong>अ.क्र. / Sr. No.:</strong> ${r8.srNo}</span>
            <span><strong>मालमत्ता क्र. / Property No.:</strong> ${esc(r8.propNo || '—')}</span>
            <span><strong>प्लॉट क्र. / Plot No.:</strong> ${esc(r8.plotNo || '—')}</span>
            <span><strong>दिनांक / Date:</strong> ${today}</span>
          </div>
          <div class="extract-kv">
            <div class="kv-box"><span class="lbl-mr">मालकाचे नाव</span><span class="lbl-en">Owner Name</span><span class="val-mr">${esc(r8.ownerMr || '—')}</span><span class="val-en">${esc(r8.ownerEn || '—')}</span></div>
            <div class="kv-box"><span class="lbl-mr">नाते (S/o, W/o, D/o)</span><span class="lbl-en">Relation / Relative Name</span><span class="val-mr">${esc([r8.relType, r8.relNameMr].filter(Boolean).join(' ') || '—')}</span><span class="val-en">${esc([r8.relType, r8.relNameEn].filter(Boolean).join(' ') || '')}</span></div>
            <div class="kv-box"><span class="lbl-mr">लिंग / प्रवर्ग</span><span class="lbl-en">Gender / Category</span><span class="val-mr">${esc([GENDER_MR[r8.gender] || r8.gender, CATEGORY_MR[r8.category] || r8.category].filter(Boolean).join(' · ') || '—')}</span><span class="val-en">${esc([r8.gender, r8.category].filter(Boolean).join(' · '))}</span></div>
            <div class="kv-box"><span class="lbl-mr">भोगवटादाराचे नाव</span><span class="lbl-en">Occupier Name</span><span class="val-mr">${esc(r8.occupierMr || '—')}</span><span class="val-en">${esc(r8.occupierEn || '—')}</span></div>
            <div class="kv-box"><span class="lbl-mr">पत्ता / गाव</span><span class="lbl-en">Address / Village</span><span class="val-mr">${esc(r8.addrMr || 'लोणी')}</span><span class="val-en">${esc(r8.addrEn || 'Loni')}</span></div>
            <div class="kv-box"><span class="lbl-mr">लांबी × रुंदी (फुट)</span><span class="lbl-en">Dimensions (Feet)</span><span class="val-mr">${c.lenFt} × ${c.widFt} फूट</span><span class="val-en">${c.areaSqFt.toFixed(2)} Sq. Ft.</span></div>
            <div class="kv-box"><span class="lbl-mr">एकूण क्षेत्रफळ (चौ. मीटर)</span><span class="lbl-en">Area (Sq.M @ ${c.rate})</span><span class="val-mr">${c.areaSqM.toFixed(2)} चौ.मी.</span><span class="val-en">${(c.lenM || c.widM) ? `Meter dims: ${c.lenM}×${c.widM} = ${c.areaMeterCalc.toFixed(2)} Sq.M` : 'Calculated from Sq.Ft ÷ Rate'}</span></div>
            <div class="kv-box"><span class="lbl-mr">मोबाईल नंबर</span><span class="lbl-en">Mobile Number</span><span class="val-mr">${esc(r8.mobile || '—')}</span></div>
            <div class="kv-box"><span class="lbl-mr">आधार कार्ड नंबर</span><span class="lbl-en">Aadhaar Card Number</span><span class="val-mr">${esc(r8.aadhar || '—')}</span></div>
          </div>
          <div class="extract-notes">
            १) सदरचा उतारा हा मालकी हक्काचा नसून केवळ कर आकारणीसाठी आहे. (This extract is for tax assessment only, not proof of ownership.)<br/>
            २) ग्रामपंचायत कार्यालय, लोणी — पॅन क्र.: ${esc(S.store.meta.pan || 'AAALG9164H')}
          </div>
          <div class="extract-sign">
            <span>लिपिक / संगणक परिचालक (Clerk / Operator)</span>
            <span>ग्रामपंचायत अधिकारी / सरपंच (GP Officer / Sarpanch)</span>
          </div>
        </article>
      `;
    }

    if (mode === 'n9' && r9) {
      const c = calcN9(r9);
      const rows = [
        ['घरपट्टी / House Tax', c.dHouseArr, c.dHouseCur, c.dHouse, c.cHouseArr, c.cHouseCur, c.cHouse, c.balHouse],
        ['विजकर / Light Tax', c.dLightArr, c.dLightCur, c.dLight, c.cLightArr, c.cLightCur, c.cLight, c.balLight],
        ['आरोग्यकर / Health Tax', c.dHealthArr, c.dHealthCur, c.dHealth, c.cHealthArr, c.cHealthCur, c.cHealth, c.balHealth],
        ['पाणीपट्टी / Water Tax', c.dWaterArr, c.dWaterCur, c.dWater, c.cWaterArr, c.cWaterCur, c.cWater, c.balWater],
      ];
      html += `
        <article class="extract-card">
          <header class="extract-header">
            <div class="kicker">नियम २२(९), ३२(४) पहा · वार्षिक कर मागणी व वसुली यादी</div>
            <h2>नमुना नं. ९ — कर मागणी, वसुली व बाकी उतारा (Demand &amp; Collection Extract)</h2>
            <div class="en">ग्रामपंचायत कार्यालय, लोणी | ता. उदगीर | जि. लातूर | आर्थिक वर्ष: ${esc(S.store.meta.financialYear || '2024-2025')}</div>
          </header>
          <div class="extract-subbar">
            <span><strong>मिळकत क्र. / Prop. No.:</strong> ${esc(r9.propNo || '—')}</span>
            <span><strong>करदाता / Taxpayer:</strong> ${esc(r9.ownerMr)} (${esc(r9.ownerEn)})</span>
            <span><strong>पावती / Receipt:</strong> ${esc(r9.receiptNo || '—')} ${r9.receiptDate ? `(${esc(r9.receiptDate)})` : ''}</span>
            <span><strong>दिनांक / Date:</strong> ${today}</span>
          </div>
          <table class="extract-table">
            <thead>
              <tr>
                <th rowspan="2">कराचे नाव<br><small>Tax Head</small></th>
                <th colspan="3" style="text-align:center">मागणी / Demand (₹)</th>
                <th colspan="3" style="text-align:center">वसुली / Collection (₹)</th>
                <th rowspan="2">बाकी<br><small>Balance (₹)</small></th>
              </tr>
              <tr>
                <th>थकबाकी / Arr.</th><th>चालू / Cur.</th><th>एकूण / Total</th>
                <th>थकबाकी / Arr.</th><th>चालू / Cur.</th><th>एकूण / Total</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((row) => `
                <tr>
                  <td>${row[0]}</td>
                  <td>${formatINR(row[1])}</td><td>${formatINR(row[2])}</td><td><strong>${formatINR(row[3])}</strong></td>
                  <td>${formatINR(row[4])}</td><td>${formatINR(row[5])}</td><td>${formatINR(row[6])}</td>
                  <td><strong>${formatINR(row[7])}</strong></td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td>एकूण / Grand Total</td>
                <td>${formatINR(c.totalArr)}</td><td>${formatINR(c.totalCur)}</td><td>${formatINR(c.totalDemand)}</td>
                <td>${formatINR(c.totalCollArr)}</td><td>${formatINR(c.totalCollCur)}</td><td>${formatINR(c.totalCollection)}</td>
                <td>${formatINR(c.balance)}</td>
              </tr>
            </tfoot>
          </table>
          <div class="extract-notes">
            <strong>सुट / Rebate:</strong> ${formatINR(c.rebate)} ${r9.rebateOrder ? `(${esc(r9.rebateOrder)})` : ''} &nbsp;|&nbsp;
            <strong>अंतिम देय बाकी / Net Closing Balance:</strong> <strong>${formatINR(c.balance)}</strong>
          </div>
          <div class="extract-sign">
            <span>वसुली लिपिक (Collection Clerk)</span>
            <span>ग्रामपंचायत अधिकारी / सरपंच (GP Officer / Sarpanch)</span>
          </div>
        </article>
      `;
    }

    $('extractSheet').innerHTML = html || `<div class="panel" style="padding:36px;text-align:center">नोंद सापडली नाही / Property not found.</div>`;
  }

  /* -------------------- Export & Backup Modal -------------------- */
  function openExportModal() {
    const body = `
      <div class="export-grid">
        <div class="export-card">
          <div>
            <span class="mr">नमुना नं. ८ — CSV निर्यात</span>
            <span class="en">Export Namuna No. 8 as Excel CSV (UTF-8)</span>
            <p>${S.store.namuna8.length.toLocaleString('en-IN')} नोंदी, मराठी + English नावे व क्षेत्रफळ सूत्रांसह.</p>
          </div>
          <button type="button" id="exp_n8" class="btn btn-primary"><span class="bi"><span class="mr">डाऊनलोड CSV</span><span class="en">Download Namuna 8 CSV</span></span></button>
        </div>

        <div class="export-card">
          <div>
            <span class="mr">नमुना नं. ९ — CSV निर्यात</span>
            <span class="en">Export Namuna No. 9 as Excel CSV (UTF-8)</span>
            <p>${S.store.namuna9.length.toLocaleString('en-IN')} नोंदी, सर्व मागणी, वसुली, पावती व बाकीसह.</p>
          </div>
          <button type="button" id="exp_n9" class="btn btn-primary"><span class="bi"><span class="mr">डाऊनलोड CSV</span><span class="en">Download Namuna 9 CSV</span></span></button>
        </div>

        <div class="export-card">
          <div>
            <span class="mr">संपूर्ण बॅकअप (JSON)</span>
            <span class="en">Download Full Backup JSON</span>
            <p>नमुना ८ व ९ मधील सर्व बदलांचा सुरक्षित बॅकअप ठेवा.</p>
          </div>
          <button type="button" id="exp_json" class="btn btn-secondary"><span class="bi"><span class="mr">बॅकअप डाऊनलोड</span><span class="en">Save Backup (.json)</span></span></button>
        </div>

        <div class="export-card" ${A.isAdmin() ? '' : 'style="opacity:0.6"'}>
          <div>
            <span class="mr">बॅकअप रिस्टोअर करा</span>
            <span class="en">Restore from Backup JSON${A.isAdmin() ? ' (Admin Password Required)' : ' (Admin Only)'}</span>
            <p>${A.isAdmin() ? 'डेटा ओव्हरराइट होण्यापासून रोखण्यासाठी ॲडमिन पासवर्ड आवश्यक असेल.' : 'फक्त ॲडमिन खात्याला बॅकअप रिस्टोअर करण्याचा अधिकार आहे.'}</p>
          </div>
          <label class="btn btn-secondary" style="cursor:${A.isAdmin() ? 'pointer' : 'not-allowed'}">
            <input id="imp_json" type="file" accept=".json,application/json" hidden ${A.isAdmin() ? '' : 'disabled'} />
            <span class="bi"><span class="mr">फाईल निवडा</span><span class="en">Choose .json File</span></span>
          </label>
        </div>
      </div>

      <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="bi">
          <span class="mr">क्लाउडवरून ताजा डेटा लोड करा</span>
          <span class="en">Reload latest records from Supabase Postgres database</span>
        </div>
        <button type="button" id="sync_cloud" class="btn btn-secondary btn-sm"><span class="bi"><span class="mr">रिफ्रेश / सिंक</span><span class="en">Sync Now</span></span></button>
      </div>
    `;

    openModal('निर्यात व बॅकअप (नमुना ८ व ९)', 'Export CSV & Backup Management', body, (root) => {
      root.querySelector('#exp_n8').addEventListener('click', () => {
        S.exportNamuna8CSV();
        showToast('नमुना ८ CSV तयार!', 'Namuna 8 CSV downloaded');
      });
      root.querySelector('#exp_n9').addEventListener('click', () => {
        S.exportNamuna9CSV();
        showToast('नमुना ९ CSV तयार!', 'Namuna 9 CSV downloaded');
      });
      root.querySelector('#exp_json').addEventListener('click', () => {
        S.exportBackupJSON();
        showToast('बॅकअप डाऊनलोड झाला', 'JSON backup downloaded');
      });
      root.querySelector('#imp_json').addEventListener('change', async (e) => {
        if (!A.isAdmin()) {
          showToast('फक्त ॲडमिनला परवानगी आहे', 'Only Admin accounts can restore backups.', 'warn');
          return;
        }
        const file = e.target.files?.[0];
        if (!file) return;
        let data;
        try {
          const text = await file.text();
          data = JSON.parse(text);
          if (!data || !Array.isArray(data.namuna8) || !Array.isArray(data.namuna9)) {
            throw new Error('Invalid backup format (missing namuna8 / namuna9 arrays).');
          }
        } catch (err) {
          showToast('अवैध बॅकअप फाईल', err.message || 'Could not read JSON backup', 'error');
          e.target.value = '';
          return;
        }
        e.target.value = '';
        openRestoreConfirmModal(file.name, data);
      });
      root.querySelector('#sync_cloud').addEventListener('click', async () => {
        try {
          await S.load();
          closeModal();
          showToast('डेटा सिंक झाला!', 'Latest cloud records loaded');
          renderActiveView();
        } catch (err) {
          handleAuthError(err);
        }
      });
    });
  }

  function openRestoreConfirmModal(fileName, data) {
    const n8Count = data.namuna8.length;
    const n9Count = data.namuna9.length;
    const adminEmail = A.state.profile?.email || '';

    const body = `
      <form id="restoreConfirmForm" class="form-section" style="gap:14px">
        <div class="audit-item tone-warn">
          <div>
            <div class="mr">सावधान: डेटा ओव्हरराइट संरक्षण (Password Protected Restore)</div>
            <div class="en">File: <strong>${esc(fileName)}</strong> — Namuna 8: <strong>${n8Count.toLocaleString('en-IN')}</strong> rows · Namuna 9: <strong>${n9Count.toLocaleString('en-IN')}</strong> rows. Matching records in Supabase will be overwritten.</div>
          </div>
        </div>

        <div id="rc_error" class="login-error" role="alert" hidden></div>

        <label class="field">
          <span class="label-bi">
            <span class="mr">ॲडमिन पासवर्ड प्रविष्ट करा *</span>
            <span class="en">Verify password for ${esc(adminEmail)}</span>
          </span>
          <input id="rc_password" type="password" required autocomplete="current-password" placeholder="Enter your Admin password" />
        </label>

        <label class="remember-check" style="font-size:12px">
          <input id="rc_ack" type="checkbox" required />
          <span>होय, मला या बॅकअपद्वारे नोंदी अद्ययावत / ओव्हरराइट करायच्या आहेत. / I confirm overwriting matching records.</span>
        </label>

        <div class="form-actions">
          <button type="button" id="rc_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
          <button type="submit" id="rc_submit" class="btn btn-primary"><span class="bi"><span class="mr">पासवर्ड तपासून रिस्टोअर करा</span><span class="en">Verify &amp; Restore</span></span></button>
        </div>
      </form>
    `;

    openModal('बॅकअप रिस्टोअर पडताळणी', 'Confirm Admin Password to Restore Data', body, (root) => {
      root.querySelector('#rc_cancel').addEventListener('click', closeModal);
      root.querySelector('#restoreConfirmForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = root.querySelector('#rc_error');
        const pwd = root.querySelector('#rc_password').value;
        const ack = root.querySelector('#rc_ack').checked;
        errEl.hidden = true;

        if (!ack || !pwd) {
          errEl.textContent = 'कृपया पासवर्ड लिहा व पुष्टी चेकबॉक्स निवडा. / Enter password and tick confirmation.';
          errEl.hidden = false;
          return;
        }

        const btn = root.querySelector('#rc_submit');
        btn.disabled = true;
        btn.querySelector('.mr').textContent = 'पडताळणी होत आहे…';
        btn.querySelector('.en').textContent = 'Verifying…';

        const ok = await A.verifyPassword(pwd);
        if (!ok) {
          errEl.textContent = 'चुकीचा ॲडमिन पासवर्ड! डेटा सुरक्षित आहे आणि बदललेला नाही. / Incorrect password — restore cancelled, data untouched.';
          errEl.hidden = false;
          btn.disabled = false;
          btn.querySelector('.mr').textContent = 'पासवर्ड तपासून रिस्टोअर करा';
          btn.querySelector('.en').textContent = 'Verify & Restore';
          root.querySelector('#rc_password').focus();
          return;
        }

        btn.querySelector('.mr').textContent = 'रिस्टोअर होत आहे…';
        btn.querySelector('.en').textContent = 'Uploading to Supabase…';

        try {
          await S.importAll(data);
          closeModal();
          showToast('बॅकअप सुरक्षितपणे रिस्टोअर झाला!', `Restored ${n8Count} Namuna 8 & ${n9Count} Namuna 9 records`);
          renderActiveView();
        } catch (err) {
          btn.disabled = false;
          btn.querySelector('.mr').textContent = 'पासवर्ड तपासून रिस्टोअर करा';
          btn.querySelector('.en').textContent = 'Verify & Restore';
          handleAuthError(err);
        }
      });
    });
  }

  /* -------------------- View 7: Saved Birth Certificate Applications -------------------- */
  let cachedBirths = [];

  async function renderBirthsView() {
    $('tbodyBirths').innerHTML = `<tr><td colspan="7" class="empty-cell">जन्म अर्ज लोड होत आहेत… / Loading applications…</td></tr>`;
    try {
      const { json } = await A.restFetch('birth_applications?select=id,ref_no,form_type,applicant_name,subject_name,mobile,status,payload,created_at&order=created_at.desc&limit=200');
      cachedBirths = Array.isArray(json) ? json : [];
      if ($('navCountBirths')) $('navCountBirths').textContent = String(cachedBirths.length);
    } catch (err) {
      if (handleAuthError(err)) return;
      $('tbodyBirths').innerHTML = `<tr><td colspan="7" class="empty-cell">${esc(err.message || 'Could not load applications')}</td></tr>`;
      return;
    }

    const typeLabel = (t) => t === 'digital_cert'
      ? `<span class="badge badge-partial"><span>डिजिटल दाखला</span><span class="en">Digital Cert</span></span>`
      : `<span class="badge badge-pending"><span>बाळाचे नाव</span><span class="en">Baby Name</span></span>`;

    $('tbodyBirths').innerHTML = cachedBirths.length ? cachedBirths.map((b) => {
      const dt = b.created_at ? new Date(b.created_at).toLocaleDateString('en-IN') : '—';
      return `
        <tr>
          <td><span class="prop-tag">${esc(b.ref_no)}</span></td>
          <td>${typeLabel(b.form_type)}</td>
          <td class="col-owner">${biCell(b.applicant_name, b.subject_name)}</td>
          <td style="white-space:nowrap;font-variant-numeric:tabular-nums">${esc(b.mobile || '—')}</td>
          <td>
            <select class="role-select" data-birth-status="${esc(b.id)}" ${A.canWrite() ? '' : 'disabled'}>
              <option value="submitted" ${b.status === 'submitted' ? 'selected' : ''}>सादर / Submitted</option>
              <option value="verified" ${b.status === 'verified' ? 'selected' : ''}>तपासले / Verified</option>
              <option value="issued" ${b.status === 'issued' ? 'selected' : ''}>दिले / Issued</option>
              <option value="rejected" ${b.status === 'rejected' ? 'selected' : ''}>नाकारले / Rejected</option>
            </select>
          </td>
          <td style="white-space:nowrap;font-size:12px;color:var(--text-muted)">${esc(dt)}</td>
          <td class="col-actions">
            <div class="row-actions">
              <button class="act-btn act-primary" type="button" data-birth-view="${esc(b.id)}">पहा/प्रिंट<br><small>Print</small></button>
              ${A.canWrite() ? `<button class="act-btn" type="button" data-birth-edit="${esc(b.id)}">संपादन<br><small>Edit</small></button>` : ''}
              ${A.canDelete() ? `<button class="act-btn" type="button" style="color:var(--rose-text);border-color:var(--rose-border)" data-birth-del="${esc(b.id)}">हटवा<br><small>Del</small></button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="7" class="empty-cell">अद्याप कोणताही जन्म अर्ज सादर केलेला नाही / No birth applications submitted yet.</td></tr>`;

    $('tbodyBirths').querySelectorAll('[data-birth-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const rec = cachedBirths.find((x) => x.id === sel.dataset.birthStatus);
        const prevStatus = rec ? rec.status : sel.value;
        if (!ensureCanWrite()) { sel.value = prevStatus; return; }
        sel.disabled = true;
        try {
          await A.restFetch(`birth_applications?id=eq.${encodeURIComponent(sel.dataset.birthStatus)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value }),
          });
          if (rec) rec.status = sel.value;
          showToast('स्थिती अद्ययावत झाली!', `Marked as ${sel.value}`);
        } catch (err) {
          sel.value = prevStatus;
          handleAuthError(err);
        } finally {
          sel.disabled = false;
        }
      });
    });

    $('tbodyBirths').querySelectorAll('[data-birth-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = cachedBirths.find((x) => x.id === btn.dataset.birthView);
        if (rec) openBirthAppModal(rec, 'preview');
      });
    });

    $('tbodyBirths').querySelectorAll('[data-birth-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = cachedBirths.find((x) => x.id === btn.dataset.birthEdit);
        if (rec) openBirthAppModal(rec, 'edit');
      });
    });

    $('tbodyBirths').querySelectorAll('[data-birth-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!A.canDelete()) return;
        if (!confirm('हा जन्म अर्ज कायमचा हटवायचा का?\nDelete this birth application?')) return;
        try {
          await A.restFetch(`birth_applications?id=eq.${encodeURIComponent(btn.dataset.birthDel)}`, { method: 'DELETE' });
          showToast('अर्ज हटवला', 'Application deleted', 'warn');
          renderBirthsView();
        } catch (err) { handleAuthError(err); }
      });
    });
  }

  function openBirthAppModal(rec, initialTab = 'preview') {
    if (!window.BirthPrint?.renderOfficialBirthHtml) {
      showToast('प्रिंट टेम्पलेट लोड झाले नाही', 'Please refresh the page and try again.', 'error');
      return;
    }
    if (!A.canWrite() && initialTab === 'edit') initialTab = 'preview';
    const isDigital = rec.form_type === 'digital_cert';
    const fieldsDef = isDigital
      ? [
        ['personName', 'व्यक्तीचे नाव', 'Person Name', 'text'],
        ['dob', 'जन्म दिनांक', 'Date of Birth', 'date'],
        ['birthPlace', 'जन्म ठिकाण', 'Place of Birth', 'text'],
        ['regNo', 'नोंदणी क्रमांक', 'Reg. No. (optional)', 'text'],
        ['fatherName', 'वडिलांचे नाव', 'Father Name', 'text'],
        ['motherName', 'आईचे नाव', 'Mother Name', 'text'],
        ['applicantName', 'अर्जदाराचे नाव', 'Applicant Name', 'text'],
        ['applicantMobile', 'मोबाईल क्रमांक (१० अंकी)', 'Mobile (10 digits)', 'text'],
        ['applicantAadhar', 'आधार क्रमांक (१२ अंकी)', 'Aadhaar (12 digits)', 'text'],
        ['applicantAddress', 'पत्ता', 'Address', 'text'],
        ['relation', 'अर्जदाराचे नाते', 'Relation', 'text'],
      ]
      : [
        ['dob', 'जन्म दिनांक', 'Baby Date of Birth', 'date'],
        ['birthPlace', 'जन्म ठिकाण', 'Place of Birth', 'text'],
        ['babyGender', 'बाळाचे लिंग', 'Gender (मुलगा / मुलगी / तृतीय)', 'text'],
        ['babyNameMr', 'बाळाचे नाव (मराठी)', 'Baby Name (Marathi)', 'text'],
        ['babyNameEn', 'बाळाचे नाव (English)', 'Baby Name (English)', 'text'],
        ['fatherNameMr', 'वडिलांचे नाव (मराठी)', 'Father Name (Marathi)', 'text'],
        ['fatherNameEn', 'वडिलांचे नाव (English)', 'Father Name (English)', 'text'],
        ['fatherAadhar', 'वडिलांचा आधार क्र.', 'Father Aadhaar (12 digits)', 'text'],
        ['fatherMobile', 'वडिलांचा संपर्क क्र.', 'Father Mobile (10 digits)', 'text'],
        ['motherNameMr', 'आईचे नाव (मराठी)', 'Mother Name (Marathi)', 'text'],
        ['motherNameEn', 'आईचे नाव (English)', 'Mother Name (English)', 'text'],
        ['motherAadhar', 'आईचा आधार क्र.', 'Mother Aadhaar (12 digits)', 'text'],
        ['motherMobile', 'आईचा संपर्क क्र.', 'Mother Mobile (10 digits)', 'text'],
      ];

    const renderBody = (tab) => {
      if (!A.canWrite() && tab === 'edit') tab = 'preview';
      const tabsHtml = A.canWrite() ? `
        <div class="modal-tabs" role="tablist">
          <button type="button" class="modal-tab${tab === 'preview' ? ' active' : ''}" data-btab="preview">अधिकृत फॉर्म व प्रिंट / Official A4 Preview</button>
          <button type="button" class="modal-tab${tab === 'edit' ? ' active' : ''}" data-btab="edit">संपादन / Edit Details</button>
        </div>
      ` : '';

      if (tab === 'preview') {
        const html = window.BirthPrint.renderOfficialBirthHtml(rec.form_type, rec.payload || {}, {
          refNo: rec.ref_no,
          createdAt: rec.created_at,
        });
        return `
          ${tabsHtml}
          <div style="overflow-x:auto;margin-bottom:14px">
            <div class="a4-sheet" style="min-width:650px">${html}</div>
          </div>
          <div class="form-actions">
            <button type="button" id="ba_close" class="btn btn-secondary">बंद करा / Close</button>
            <button type="button" id="ba_print" class="btn btn-primary">प्रिंट करा / Print Official A4</button>
          </div>
        `;
      }

      const p = rec.payload || {};
      return `
        ${tabsHtml}
        <form id="ba_editForm" class="form-section" style="gap:12px">
          <div class="form-grid grid-2">
            ${fieldsDef.map(([k, mr, en, type]) => `
              <label class="field">
                <span class="label-bi"><span class="mr">${mr}</span><span class="en">${en}</span></span>
                <input name="${k}" type="${type}" value="${esc(p[k] || '')}" />
              </label>
            `).join('')}
          </div>
          <div class="form-actions">
            <button type="button" id="ba_close" class="btn btn-secondary">रद्द करा / Cancel</button>
            <button type="submit" id="ba_save" class="btn btn-primary">बदल जतन करा / Save Changes</button>
          </div>
        </form>
      `;
    };

    const mount = (root, tab) => {
      root.querySelectorAll('[data-btab]').forEach((b) => {
        b.addEventListener('click', () => {
          root.innerHTML = renderBody(b.dataset.btab);
          mount(root, b.dataset.btab);
        });
      });
      root.querySelector('#ba_close')?.addEventListener('click', closeModal);
      root.querySelector('#ba_print')?.addEventListener('click', () => {
        const sheet = $('adminBirthPrintSheet');
        sheet.innerHTML = `<div class="a4-sheet">${window.BirthPrint.renderOfficialBirthHtml(rec.form_type, rec.payload || {}, {
          refNo: rec.ref_no,
          createdAt: rec.created_at,
        })}</div>`;
        document.body.classList.add('printing-birth-form');
        const cleanup = () => document.body.classList.remove('printing-birth-form');
        window.addEventListener('afterprint', cleanup, { once: true });
        setTimeout(() => {
          window.print();
          if (!('onafterprint' in window)) setTimeout(cleanup, 1500);
        }, 120);
      });
      root.querySelector('#ba_editForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ensureCanWrite()) return;
        const form = e.target;
        const saveBtn = root.querySelector('#ba_save');
        const updatedPayload = { ...(rec.payload || {}) };
        for (const [k] of fieldsDef) {
          let val = form[k].value.trim();
          if (/Mobile$/.test(k)) val = sanitizeMobile(val);
          else if (/Aadhar$/.test(k)) val = sanitizeAadhar(val);
          updatedPayload[k] = val;
        }
        const applicantName = isDigital ? updatedPayload.applicantName : updatedPayload.fatherNameMr;
        const subjectName = isDigital ? updatedPayload.personName : `${updatedPayload.babyNameMr} (${updatedPayload.babyNameEn})`;
        const mobile = isDigital ? updatedPayload.applicantMobile : (updatedPayload.fatherMobile || updatedPayload.motherMobile);

        if (saveBtn) saveBtn.disabled = true;
        try {
          await A.restFetch(`birth_applications?id=eq.${encodeURIComponent(rec.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({
              applicant_name: applicantName,
              subject_name: subjectName,
              mobile,
              payload: updatedPayload,
            }),
          });
          rec.payload = updatedPayload;
          rec.applicant_name = applicantName;
          rec.subject_name = subjectName;
          rec.mobile = mobile;
          showToast('अर्ज अद्ययावत झाला!', `Saved changes for ${rec.ref_no}`);
          root.innerHTML = renderBody('preview');
          mount(root, 'preview');
          renderBirthsView();
        } catch (err) {
          if (saveBtn) saveBtn.disabled = false;
          handleAuthError(err);
        }
      });
    };

    openModal(
      `अर्ज क्र. ${rec.ref_no}`,
      isDigital ? 'Digital Birth Certificate — Admin View, Edit & Print' : 'Add Baby Name — Admin View, Edit & Print',
      renderBody(initialTab),
      (root) => mount(root, initialTab),
    );
  }

  /* -------------------- View 6: Admin-Only User Management -------------------- */
  let cachedUsers = [];

  async function renderUsersView() {
    if (!A.isAdmin()) return;
    $('tbodyUsers').innerHTML = `<tr><td colspan="5" class="empty-cell">वापरकर्ते लोड होत आहेत… / Loading staff accounts…</td></tr>`;
    try {
      const res = await A.adminAction({ action: 'list' });
      cachedUsers = Array.isArray(res.users) ? res.users : [];
    } catch (err) {
      if (handleAuthError(err)) return;
      $('tbodyUsers').innerHTML = `<tr><td colspan="5" class="empty-cell">${esc(err.message || 'Could not load users')}</td></tr>`;
      return;
    }

    const adminCnt = cachedUsers.filter((u) => u.role === 'admin' && u.active).length;
    const opCnt = cachedUsers.filter((u) => u.role === 'operator' && u.active).length;
    const viewCnt = cachedUsers.filter((u) => u.role === 'viewer' && u.active).length;
    const totalCnt = cachedUsers.length;
    if ($('navCountUsers')) $('navCountUsers').textContent = String(totalCnt);

    $('kpiStripUsers').innerHTML = `<div class="kpi-grid">
      ${pastelCardHtml({ tone: 'rose', iconSvg: ICONS.bell, titleMr: 'ॲडमिन', titleEn: 'Admin (Full + Delete)', countLabel: `सक्रिय: ${adminCnt}`, valText: 'Full Access' })}
      ${pastelCardHtml({ tone: 'sun', iconSvg: ICONS.clock, titleMr: 'ऑपरेटर', titleEn: 'Operator (Add / Edit)', countLabel: `सक्रिय: ${opCnt}`, valText: 'Data Entry' })}
      ${pastelCardHtml({ tone: 'sky', iconSvg: ICONS.file, titleMr: 'दर्शक (वाचन)', titleEn: 'Viewer (Read-Only)', countLabel: `सक्रिय: ${viewCnt}`, valText: 'View Only' })}
      ${pastelCardHtml({ tone: 'mint', iconSvg: ICONS.check, titleMr: 'एकूण खाती', titleEn: 'Total Staff Accounts', countLabel: `नोंदी: ${totalCnt}`, valText: 'Protected RLS' })}
    </div>`;

    const myId = A.state.profile?.user_id;
    $('tbodyUsers').innerHTML = cachedUsers.length ? cachedUsers.map((u) => {
      const isMe = u.user_id === myId;
      const dateStr = u.created_at ? new Date(u.created_at).toLocaleDateString('en-IN') : '—';
      const statusHtml = u.active
        ? `<span class="badge badge-paid"><span>सक्रिय</span><span class="en">Active</span></span>`
        : `<span class="badge badge-flag"><span>बंद</span><span class="en">Disabled</span></span>`;
      return `
        <tr class="${u.active ? '' : 'is-flagged'}">
          <td class="col-owner">
            <div class="owner-with-avatar">
              ${avatarBadge(u.display_name, u.email, u.user_id)}
              ${biCell((u.display_name || u.email) + (isMe ? ' (तुम्ही)' : ''), u.email)}
            </div>
          </td>
          <td>
            <select class="role-select" data-user-role="${esc(u.user_id)}" ${isMe ? 'disabled title="Cannot change own role"' : ''}>
              <option value="viewer" ${u.role === 'viewer' ? 'selected' : ''}>Viewer · फक्त पाहणे (Read-Only)</option>
              <option value="operator" ${u.role === 'operator' ? 'selected' : ''}>Operator · नोंद व वसुली</option>
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin · पूर्ण अधिकार</option>
            </select>
          </td>
          <td class="col-status">${statusHtml}</td>
          <td style="white-space:nowrap;font-size:12px;color:var(--text-muted)">${esc(dateStr)}</td>
          <td class="col-actions">
            <div class="row-actions">
              <button class="act-btn" type="button" data-user-pwd="${esc(u.user_id)}" data-user-email="${esc(u.email)}">पासवर्ड<br><small>Reset</small></button>
              ${isMe ? '' : `<button class="act-btn act-primary" type="button" data-user-toggle="${esc(u.user_id)}" data-next-active="${u.active ? '0' : '1'}">${u.active ? 'बंद करा<br><small>Disable</small>' : 'सुरू करा<br><small>Enable</small>'}</button>`}
              ${isMe ? '' : `<button class="act-btn" type="button" style="color:var(--rose-text);border-color:var(--rose-border)" data-user-del="${esc(u.user_id)}" data-user-email="${esc(u.email)}">हटवा<br><small>Delete</small></button>`}
            </div>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="5" class="empty-cell">कोणतेही वापरकर्ते नाहीत / No users found.</td></tr>`;

    $('tbodyUsers').querySelectorAll('[data-user-role]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await A.adminAction({ action: 'update', user_id: sel.dataset.userRole, role: sel.value });
          showToast('अधिकार अद्ययावत झाला!', `Role updated to ${sel.value.toUpperCase()}`);
          renderUsersView();
        } catch (err) {
          handleAuthError(err);
          renderUsersView();
        }
      });
    });

    $('tbodyUsers').querySelectorAll('[data-user-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextActive = btn.dataset.nextActive === '1';
        try {
          await A.adminAction({ action: 'update', user_id: btn.dataset.userToggle, active: nextActive });
          showToast(nextActive ? 'खाते सुरू केले' : 'खाते बंद केले', nextActive ? 'User enabled' : 'User disabled', nextActive ? 'ok' : 'warn');
          renderUsersView();
        } catch (err) { handleAuthError(err); }
      });
    });

    $('tbodyUsers').querySelectorAll('[data-user-pwd]').forEach((btn) => {
      btn.addEventListener('click', () => openResetPwdModal(btn.dataset.userPwd, btn.dataset.userEmail));
    });

    $('tbodyUsers').querySelectorAll('[data-user-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const email = btn.dataset.userEmail;
        if (!confirm(`${email} हे खाते कायमचे हटवायचे का?\nPermanently delete user ${email}?`)) return;
        try {
          await A.adminAction({ action: 'delete', user_id: btn.dataset.userDel });
          showToast('वापरकर्ता हटवला', `Deleted ${email}`, 'warn');
          renderUsersView();
        } catch (err) { handleAuthError(err); }
      });
    });
  }

  function openAddUserModal() {
    const body = `
      <form id="addUserForm" class="form-section" style="gap:14px">
        <div class="form-grid grid-2">
          <label class="field">
            <span class="label-bi"><span class="mr">पूर्ण नाव *</span><span class="en">Display Name</span></span>
            <input name="display_name" type="text" required placeholder="उदा. लिपिक / ग्रामसेवक" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">अधिकार (रोल) *</span><span class="en">Access Role</span></span>
            <select name="role">
              <option value="viewer">Viewer · फक्त पाहणे (Read-Only)</option>
              <option value="operator">Operator · नोंद व वसुली (Add / Edit)</option>
              <option value="admin">Admin · पूर्ण अधिकार (Full Access)</option>
            </select>
          </label>
        </div>
        <div class="form-grid grid-2">
          <label class="field">
            <span class="label-bi"><span class="mr">ईमेल आयडी *</span><span class="en">Email Address</span></span>
            <input name="email" type="email" required placeholder="staff@example.com" />
          </label>
          <label class="field">
            <span class="label-bi"><span class="mr">पासवर्ड (किमान ८ अक्षरे) *</span><span class="en">Password (min 8 characters)</span></span>
            <input name="password" type="password" required minlength="8" placeholder="Strong password" />
          </label>
        </div>
        <div class="audit-item tone-info" style="margin-top:2px">
          <div>
            <div class="mr">Viewer (Read-Only) म्हणजे काय?</div>
            <div class="en">Viewers can browse Dashboard, Namuna 8, Namuna 9, Print Extracts &amp; export CSV, but cannot add, edit, collect payments, or delete records.</div>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" id="au_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
          <button type="submit" id="au_submit" class="btn btn-primary"><span class="bi"><span class="mr">खाते तयार करा</span><span class="en">Create Staff Account</span></span></button>
        </div>
      </form>
    `;
    openModal('नवीन वापरकर्ता जोडा', 'Create Authorized Staff Account', body, (root) => {
      root.querySelector('#au_cancel').addEventListener('click', closeModal);
      root.querySelector('#addUserForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const btn = root.querySelector('#au_submit');
        btn.disabled = true;
        try {
          await A.adminAction({
            action: 'create',
            display_name: form.display_name.value.trim(),
            email: form.email.value.trim(),
            password: form.password.value,
            role: form.role.value,
          });
          closeModal();
          showToast('नवीन वापरकर्ता तयार झाला!', `Created ${form.role.value} account for ${form.email.value.trim()}`);
          renderUsersView();
        } catch (err) {
          handleAuthError(err);
          btn.disabled = false;
        }
      });
    });
  }

  function openResetPwdModal(userId, email) {
    const body = `
      <form id="resetPwdForm" class="form-section" style="gap:14px">
        <div class="audit-item tone-info">
          <div><div class="mr">खाते: ${esc(email)}</div><div class="en">Set a new password for this staff account (min 8 characters)</div></div>
        </div>
        <label class="field">
          <span class="label-bi"><span class="mr">नवीन पासवर्ड *</span><span class="en">New Password</span></span>
          <input name="password" type="password" required minlength="8" placeholder="At least 8 characters" />
        </label>
        <div class="form-actions">
          <button type="button" id="rp_cancel" class="btn btn-secondary"><span class="bi"><span class="mr">रद्द करा</span><span class="en">Cancel</span></span></button>
          <button type="submit" id="rp_submit" class="btn btn-primary"><span class="bi"><span class="mr">पासवर्ड बदला</span><span class="en">Update Password</span></span></button>
        </div>
      </form>
    `;
    openModal('पासवर्ड रीसेट करा', `Reset Password — ${email}`, body, (root) => {
      root.querySelector('#rp_cancel').addEventListener('click', closeModal);
      root.querySelector('#resetPwdForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = root.querySelector('#rp_submit');
        btn.disabled = true;
        try {
          await A.adminAction({ action: 'reset_password', user_id: userId, password: e.target.password.value });
          closeModal();
          showToast('पासवर्ड अद्ययावत झाला!', `Password updated for ${email}`);
        } catch (err) {
          handleAuthError(err);
          btn.disabled = false;
        }
      });
    });
  }

  /* -------------------- Wire Static Controls -------------------- */
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.goto, { filter: btn.dataset.filter }));
    });

    $('sidebarToggleBtn').addEventListener('click', openSidebar);
    $('sidebarCloseBtn').addEventListener('click', closeSidebar);
    $('sidebarBackdrop').addEventListener('click', closeSidebar);

    $('quickAddBtn').addEventListener('click', () => {
      setView('entry');
      switchEntryTab('n8');
      setTimeout(() => $('ce_propNo').focus(), 60);
    });
    $('quickReceiptBtn').addEventListener('click', () => {
      setView('entry');
      switchEntryTab('receipt');
      setTimeout(() => $('qr_search').focus(), 60);
    });
    $('openExportBtn').addEventListener('click', openExportModal);
    $('addUserBtn')?.addEventListener('click', openAddUserModal);
    $('refreshBirthsBtn')?.addEventListener('click', renderBirthsView);

    // Light / Dark theme toggle
    $('themeLightBtn')?.addEventListener('click', () => applyTheme('light'));
    $('themeDarkBtn')?.addEventListener('click', () => applyTheme('dark'));

    // Global Search Bar in top white bar
    $('globalSearchInput')?.addEventListener('input', debounce((e) => {
      const q = e.target.value;
      if (state.view === 'namuna9') {
        state.n9.search = q; $('searchN9').value = q; state.n9.page = 1; renderNamuna9();
      } else {
        setView('namuna8', { search: q });
      }
    }, 200));

    // Audit bell jumps to Dashboard audit panel
    $('auditBellBtn')?.addEventListener('click', () => {
      setView('dashboard');
      setTimeout(() => $('auditPanel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    });

    // Namuna 8 controls
    $('searchN8').addEventListener('input', debounce((e) => {
      state.n8.search = e.target.value;
      state.n8.page = 1;
      renderNamuna8();
    }, 160));
    $('clearSearchN8').addEventListener('click', () => {
      state.n8.search = '';
      $('searchN8').value = '';
      state.n8.page = 1;
      renderNamuna8();
      $('searchN8').focus();
    });
    $('sortN8').addEventListener('change', (e) => {
      state.n8.sort = e.target.value;
      state.n8.page = 1;
      renderNamuna8();
    });
    $('addN8Btn').addEventListener('click', () => openN8Modal(null));
    $('exportN8Btn').addEventListener('click', () => {
      S.exportNamuna8CSV();
      showToast('नमुना ८ CSV तयार!', 'Namuna 8 CSV downloaded');
    });

    // Namuna 9 controls
    $('searchN9').addEventListener('input', debounce((e) => {
      state.n9.search = e.target.value;
      state.n9.page = 1;
      renderNamuna9();
    }, 160));
    $('clearSearchN9').addEventListener('click', () => {
      state.n9.search = '';
      $('searchN9').value = '';
      state.n9.page = 1;
      renderNamuna9();
      $('searchN9').focus();
    });
    $('sortN9').addEventListener('change', (e) => {
      state.n9.sort = e.target.value;
      state.n9.page = 1;
      renderNamuna9();
    });
    $('addN9Btn').addEventListener('click', () => openN9Modal(null, 'demand'));
    $('exportN9Btn').addEventListener('click', () => {
      S.exportNamuna9CSV();
      showToast('नमुना ९ CSV तयार!', 'Namuna 9 CSV downloaded');
    });

    // Entry subtabs
    document.querySelectorAll('[data-entry-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchEntryTab(btn.dataset.entryTab));
    });

    // Separate Namuna 8 entry form bindings
    let ceOwnerEnTouched = false;
    let ceOccEnTouched = false;
    $('ce_ownerMr').addEventListener('input', () => {
      if (!ceOwnerEnTouched) $('ce_ownerEn').value = T.transliterate($('ce_ownerMr').value);
    });
    $('ce_ownerEn').addEventListener('input', () => { ceOwnerEnTouched = Boolean($('ce_ownerEn').value.trim()); });
    $('ce_occMr').addEventListener('input', () => {
      if (!ceOccEnTouched) $('ce_occEn').value = T.transliterate($('ce_occMr').value);
    });
    $('ce_occEn').addEventListener('input', () => { ceOccEnTouched = Boolean($('ce_occEn').value.trim()); });
    $('ce_propNo').addEventListener('input', () => {
      const p = T.normalizeDigits($('ce_propNo').value.trim());
      $('ce_propWarn').textContent = (p && S.store.n8ByProp.has(p))
        ? `सूचना: मालमत्ता #${p} नमुना ८ मध्ये आधीच आहे / Warning: Property #${p} already exists in Namuna 8`
        : '';
    });
    ['ce_lenFt', 'ce_widFt', 'ce_rate', 'ce_lenM', 'ce_widM'].forEach((id) => $(id).addEventListener('input', updateN8EntryCalcs));

    $('ce_mobile').addEventListener('input', () => {
      $('ce_mobile').value = sanitizeMobile($('ce_mobile').value);
      if ($('ce_mobile').value.length === 0 || $('ce_mobile').value.length === 10) {
        validateMobileInput($('ce_mobile'), $('ce_mobileWarn'));
      }
    });
    $('ce_mobile').addEventListener('blur', () => validateMobileInput($('ce_mobile'), $('ce_mobileWarn')));
    $('ce_aadhar').addEventListener('input', () => {
      $('ce_aadhar').value = sanitizeAadhar($('ce_aadhar').value);
      if ($('ce_aadhar').value.length === 0 || $('ce_aadhar').value.length === 12) {
        validateAadharInput($('ce_aadhar'), $('ce_aadharWarn'));
      }
    });
    $('ce_aadhar').addEventListener('blur', () => validateAadharInput($('ce_aadhar'), $('ce_aadharWarn')));

    $('entryN8Form').addEventListener('reset', () => {
      ceOwnerEnTouched = false;
      ceOccEnTouched = false;
      $('ce_propWarn').textContent = '';
      $('ce_mobileWarn').textContent = '';
      $('ce_mobile').setCustomValidity('');
      $('ce_aadharWarn').textContent = '';
      $('ce_aadhar').setCustomValidity('');
      setTimeout(() => {
        $('ce_lgdCode').value = '179972';
        $('ce_occMr').value = 'स्वता';
        $('ce_occEn').value = 'Self';
        $('ce_addrMr').value = 'लोणी';
        $('ce_rate').value = '10.76';
        updateN8EntryCalcs();
      }, 10);
    });

    $('entryN8Form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const propNo = T.normalizeDigits($('ce_propNo').value.trim());
      const ownerMr = $('ce_ownerMr').value.trim();
      if (!propNo || !ownerMr) {
        showToast('मालमत्ता क्रमांक व मालकाचे नाव आवश्यक आहे', 'Property No. and Owner Name are required', 'error');
        (!propNo ? $('ce_propNo') : $('ce_ownerMr')).focus();
        return;
      }
      if (!validateMobileInput($('ce_mobile'), $('ce_mobileWarn'))) {
        showToast('मोबाईल नंबर अचूक १० अंकी असावा', 'Mobile number must be exactly 10 digits', 'error');
        $('ce_mobile').focus();
        return;
      }
      if (!validateAadharInput($('ce_aadhar'), $('ce_aadharWarn'))) {
        showToast('आधार नंबर अचूक १२ अंकी असावा', 'Aadhaar number must be exactly 12 digits', 'error');
        $('ce_aadhar').focus();
        return;
      }
      const ownerEn = $('ce_ownerEn').value.trim() || T.transliterate(ownerMr);
      const occMr = $('ce_occMr').value.trim() || 'स्वता';
      const occEn = $('ce_occEn').value.trim() || T.transliterate(occMr);
      const addrMr = $('ce_addrMr').value.trim() || 'लोणी';

      const n8 = {
        id: `n8_${Date.now()}`,
        srNo: S.nextSrNo(S.store.namuna8),
        gpMr: S.store.meta.villageMr || 'लोणी',
        gpEn: S.store.meta.villageEn || 'Loni',
        plotNo: $('ce_plotNo').value.trim(),
        lgdCode: $('ce_lgdCode').value.trim() || '179972',
        propNo,
        ownerMr, ownerEn,
        gender: $('ce_gender').value,
        category: $('ce_category').value,
        relType: $('ce_relType').value,
        relNameMr: $('ce_relNameMr').value.trim(),
        relNameEn: T.transliterate($('ce_relNameMr').value.trim()),
        occupierMr: occMr, occupierEn: occEn,
        lenFt: num($('ce_lenFt').value),
        widFt: num($('ce_widFt').value),
        lenM: num($('ce_lenM').value),
        widM: num($('ce_widM').value),
        rate: num($('ce_rate').value) > 0 ? num($('ce_rate').value) : 10.76,
        mobile: $('ce_mobile').value.trim(),
        aadhar: $('ce_aadhar').value.trim(),
        addrMr, addrEn: T.transliterate(addrMr),
        note: '',
      };

      if (!ensureCanWrite()) return;
      try {
        await S.saveN8(n8);
        updateSidebarBadges();
        showToast(`मालमत्ता #${propNo} नमुना ८ मध्ये जतन!`, 'Saved to Namuna No. 8 register');
        $('entryN8Form').reset();
      } catch (err) { handleAuthError(err); }
    });

    // Separate Namuna 9 demand entry form bindings
    let n9eOwnerEnTouched = false;
    $('n9e_ownerMr').addEventListener('input', () => {
      if (!n9eOwnerEnTouched) $('n9e_ownerEn').value = T.transliterate($('n9e_ownerMr').value);
    });
    $('n9e_ownerEn').addEventListener('input', () => { n9eOwnerEnTouched = Boolean($('n9e_ownerEn').value.trim()); });
    $('n9e_propNo').addEventListener('input', () => {
      const p = T.normalizeDigits($('n9e_propNo').value.trim());
      $('n9e_propWarn').textContent = (p && S.store.n9ByProp.has(p))
        ? `सूचना: मिळकत #${p} नमुना ९ मध्ये आधीच आहे / Warning: Property #${p} already exists in Namuna 9`
        : '';
    });
    [
      'n9e_d_houseArr', 'n9e_d_houseCur', 'n9e_d_lightArr', 'n9e_d_lightCur',
      'n9e_d_healthArr', 'n9e_d_healthCur', 'n9e_d_waterArr', 'n9e_d_waterCur',
    ].forEach((id) => $(id).addEventListener('input', updateN9EntryCalcs));

    $('entryN9Form').addEventListener('reset', () => {
      n9eOwnerEnTouched = false;
      $('n9e_propWarn').textContent = '';
      setTimeout(updateN9EntryCalcs, 10);
    });

    $('entryN9Form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const propNo = T.normalizeDigits($('n9e_propNo').value.trim());
      const ownerMr = $('n9e_ownerMr').value.trim();
      if (!propNo || !ownerMr) {
        showToast('मिळकत क्रमांक व करदात्याचे नाव आवश्यक आहे', 'Property No. and Taxpayer Name are required', 'error');
        (!propNo ? $('n9e_propNo') : $('n9e_ownerMr')).focus();
        return;
      }
      const descMr = $('n9e_descMr').value.trim();
      const n9 = {
        id: `n9_${Date.now()}`,
        srNo: S.nextSrNo(S.store.namuna9),
        descMr, descEn: T.transliterate(descMr),
        propNo,
        ownerMr,
        ownerEn: $('n9e_ownerEn').value.trim() || T.transliterate(ownerMr),
        demand: {
          houseArr: num($('n9e_d_houseArr').value), houseCur: num($('n9e_d_houseCur').value),
          lightArr: num($('n9e_d_lightArr').value), lightCur: num($('n9e_d_lightCur').value),
          healthArr: num($('n9e_d_healthArr').value), healthCur: num($('n9e_d_healthCur').value),
          waterArr: num($('n9e_d_waterArr').value), waterCur: num($('n9e_d_waterCur').value),
        },
        receiptNo: $('n9e_receiptNo').value.trim(),
        receiptDate: $('n9e_receiptNo').value.trim() ? todayISO() : '',
        collection: { houseArr: 0, houseCur: 0, lightArr: 0, lightCur: 0, healthArr: 0, healthCur: 0, waterArr: 0, waterCur: 0 },
        rebate: 0, rebateOrder: '',
      };
      if (!ensureCanWrite()) return;
      try {
        await S.saveN9(n9);
        updateSidebarBadges();
        showToast(`मिळकत #${propNo} नमुना ९ मध्ये जतन!`, 'Saved to Namuna No. 9 register');
        $('entryN9Form').reset();
      } catch (err) { handleAuthError(err); }
    });

    // Quick Receipt picker
    $('qr_search').addEventListener('input', debounce((e) => {
      const q = T.normalizeDigits(e.target.value.trim().toLowerCase());
      const box = $('qr_results');
      if (!q) { box.innerHTML = ''; return; }
      const matches = S.store.namuna9.filter((r) =>
        [r.propNo, r.ownerMr, r.ownerEn].join(' ').toLowerCase().includes(q)
      ).slice(0, 12);
      box.innerHTML = matches.length ? matches.map((r) => {
        const c = calcN9(r);
        return `
          <button type="button" class="picker-row" data-qr-id="${esc(r.id)}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0">
              <span class="prop-tag">#${esc(r.propNo || '—')}</span>
              ${biCell(r.ownerMr, r.ownerEn)}
            </div>
            <div class="list-row-amount">
              <strong style="color:${c.balance > 0 ? 'var(--rose-text)' : 'var(--mint-text)'}">${formatINR(c.balance)}</strong>
              <span>बाकी / Due</span>
            </div>
          </button>
        `;
      }).join('') : `<div class="picker-row" style="color:var(--text-muted)">कोणतीही मिळकत सापडली नाही / No match found</div>`;

      box.querySelectorAll('[data-qr-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          box.innerHTML = '';
          $('qr_search').value = '';
          renderQuickReceiptForm(btn.dataset.qrId);
        });
      });
    }, 140));

    // Print Extract search & controls
    $('ex_mode').addEventListener('change', (e) => {
      state.extractMode = e.target.value;
      renderExtract();
    });
    $('printExtractBtn').addEventListener('click', () => window.print());
    $('ex_search').addEventListener('input', debounce((e) => {
      const q = T.normalizeDigits(e.target.value.trim().toLowerCase());
      const box = $('ex_results');
      if (!q) { box.innerHTML = ''; return; }
      const matches = S.store.namuna8.filter((r) =>
        [r.propNo, r.ownerMr, r.ownerEn].join(' ').toLowerCase().includes(q)
      ).slice(0, 12);
      box.innerHTML = matches.length ? matches.map((r) => `
        <button type="button" class="picker-row" data-ex-prop="${esc(r.propNo)}">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <span class="prop-tag">#${esc(r.propNo || '—')}</span>
            ${biCell(r.ownerMr, r.ownerEn)}
          </div>
          <span class="money-sub">निवडा / Select</span>
        </button>
      `).join('') : `<div class="picker-row" style="color:var(--text-muted)">कोणतीही मालमत्ता सापडली नाही / No match found</div>`;

      box.querySelectorAll('[data-ex-prop]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.extractProp = btn.dataset.exProp;
          box.innerHTML = '';
          $('ex_search').value = '';
          renderExtract();
        });
      });
    }, 140));

    // Modal dismiss
    $('modalCloseBtn').addEventListener('click', closeModal);
    $('modalOverlay').addEventListener('click', (e) => {
      if (e.target === $('modalOverlay')) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('modalOverlay').hidden) closeModal();
        else if ($('mobMoreSheet') && !$('mobMoreSheet').hidden) closeMobMoreSheet();
      }
    });

    // Mobile Floating Dock & More Sheet Controls (Mockup A & B — NO Option C)
    document.querySelectorAll('[data-mob-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.mobNav;
        setView(target);
      });
    });
    $('mobMoreBtn')?.addEventListener('click', openMobMoreSheet);
    $('mobMoreCloseBtn')?.addEventListener('click', closeMobMoreSheet);
    $('mobMoreBackdrop')?.addEventListener('click', closeMobMoreSheet);
    $('mobMoreExportBtn')?.addEventListener('click', () => { closeMobMoreSheet(); openExportModal(); });
    $('mobSignOutBtn')?.addEventListener('click', () => { closeMobMoreSheet(); $('signOutBtn')?.click(); });
    $('mobThemeLightBtn')?.addEventListener('click', () => applyTheme('light'));
    $('mobThemeDarkBtn')?.addEventListener('click', () => applyTheme('dark'));
    $('mobSubBackBtn')?.addEventListener('click', () => setView('dashboard'));
    $('mobSubSearchBtn')?.addEventListener('click', () => {
      setView('namuna9');
      setTimeout(() => $('mobSearchN9')?.focus(), 80);
    });

    $('mobSearchN8')?.addEventListener('input', debounce((e) => {
      state.n8.search = e.target.value;
      if ($('searchN8')) $('searchN8').value = e.target.value;
      state.n8.page = 1;
      state.selectedN8Id = null;
      renderNamuna8();
    }, 160));
    $('mobClearSearchN8')?.addEventListener('click', () => {
      state.n8.search = '';
      if ($('searchN8')) $('searchN8').value = '';
      if ($('mobSearchN8')) $('mobSearchN8').value = '';
      state.n8.page = 1;
      state.selectedN8Id = null;
      renderNamuna8();
      $('mobSearchN8')?.focus();
    });

    $('mobSearchN9')?.addEventListener('input', debounce((e) => {
      state.n9.search = e.target.value;
      if ($('searchN9')) $('searchN9').value = e.target.value;
      state.n9.page = 1;
      state.selectedN9Id = null;
      renderNamuna9();
    }, 160));
    $('mobClearSearchN9')?.addEventListener('click', () => {
      state.n9.search = '';
      if ($('searchN9')) $('searchN9').value = '';
      if ($('mobSearchN9')) $('mobSearchN9').value = '';
      state.n9.page = 1;
      state.selectedN9Id = null;
      renderNamuna9();
      $('mobSearchN9')?.focus();
    });
  }

  /* -------------------- PWA / WebAPK Registration -------------------- */
  let deferredInstallPrompt = null;

  function initPWA() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => { });
    }

    const installBtn = $('installAppBtn');
    const mobInstallBtn = $('mobInstallBtn');
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn && !isStandalone) installBtn.hidden = false;
      if (mobInstallBtn && !isStandalone) mobInstallBtn.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (installBtn) installBtn.hidden = true;
      if (mobInstallBtn) mobInstallBtn.hidden = true;
      showToast('ॲप यशस्वीरित्या इन्स्टॉल झाले!', 'GP Loni WebAPK installed');
    });

    const handleInstallClick = async () => {
      if (!deferredInstallPrompt) {
        showToast('ब्राउझर मेनूमधून "Add to Home Screen" निवडा', 'Use browser menu → Install app / Add to Home Screen', 'warn');
        return;
      }
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      if (res && res.outcome === 'accepted') {
        deferredInstallPrompt = null;
        if (installBtn) installBtn.hidden = true;
        if (mobInstallBtn) mobInstallBtn.hidden = true;
      }
    };

    if (installBtn) installBtn.addEventListener('click', handleInstallClick);
    if (mobInstallBtn) mobInstallBtn.addEventListener('click', () => { closeMobMoreSheet(); handleInstallClick(); });
  }

  /* -------------------- Login Screen & Session Boot -------------------- */
  function showLoginScreen(errorMsg = '', infoMsg = '') {
    $('appShell').hidden = true;
    $('loginScreen').hidden = false;
    $('loginSetupNotice').hidden = A.isConfigured();

    const errEl = $('loginError');
    const infoEl = $('loginInfo');
    if (errorMsg) { errEl.textContent = errorMsg; errEl.hidden = false; }
    else { errEl.hidden = true; }
    if (infoMsg) { infoEl.textContent = infoMsg; infoEl.hidden = false; }
    else { infoEl.hidden = true; }

    $('loginSubmitBtn').disabled = !A.isConfigured();
    if (A.isConfigured()) setTimeout(() => $('loginEmail')?.focus(), 60);
  }

  async function enterAuthenticatedApp() {
    $('loginScreen').hidden = true;
    $('appShell').hidden = false;
    $('storageStatusMr').textContent = 'डेटा लोड होत आहे…';
    $('storageStatusEn').textContent = 'Fetching secure records…';

    try {
      await S.load();
    } catch (err) {
      handleAuthError(err);
      return;
    }

    if (!S.store.n8ByProp.has(state.extractProp) && S.store.namuna8[0]) {
      state.extractProp = S.store.namuna8[0].propNo;
    }
    const urlView = new URLSearchParams(location.search).get('view');
    if (urlView && VIEW_TITLES[urlView]) {
      setView(urlView);
      return;
    }
    updateSidebarBadges();
    renderActiveView();
  }

  function bindAuthEvents() {
    $('togglePwdBtn')?.addEventListener('click', () => {
      const inp = $('loginPassword');
      const isPwd = inp.type === 'password';
      inp.type = isPwd ? 'text' : 'password';
      $('togglePwdBtn').setAttribute('aria-label', isPwd ? 'Hide password' : 'Show password');
    });

    $('loginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!A.isConfigured()) return;
      const email = $('loginEmail').value.trim();
      const password = $('loginPassword').value;
      const remember = $('loginRemember').checked;
      const errEl = $('loginError');
      const infoEl = $('loginInfo');
      errEl.hidden = true;
      infoEl.hidden = true;

      if (!email || !password) {
        errEl.textContent = 'कृपया ईमेल व पासवर्ड प्रविष्ट करा. / Please enter email and password.';
        errEl.hidden = false;
        return;
      }

      const btn = $('loginSubmitBtn');
      btn.disabled = true;
      $('loginSubmitMr').textContent = 'लॉगिन होत आहे…';
      $('loginSubmitEn').textContent = 'Signing in…';

      try {
        await A.signIn(email, password, remember);
        $('loginPassword').value = '';
        await enterAuthenticatedApp();
      } catch (err) {
        errEl.textContent = err.code === 'NOT_AUTHORIZED'
          ? 'या खात्याला प्रवेशाची परवानगी नाही. / Account is not authorized.'
          : 'ईमेल किंवा पासवर्ड चुकीचा आहे. / Invalid email or password.';
        errEl.hidden = false;
      } finally {
        btn.disabled = false;
        $('loginSubmitMr').textContent = 'सुरक्षित लॉगिन करा';
        $('loginSubmitEn').textContent = 'Sign In Securely';
      }
    });

    $('forgotPwdBtn')?.addEventListener('click', async () => {
      if (!A.isConfigured()) return;
      const email = $('loginEmail').value.trim();
      const errEl = $('loginError');
      const infoEl = $('loginInfo');
      errEl.hidden = true;
      if (!email) {
        errEl.textContent = 'रीसेट लिंकसाठी प्रथम ईमेल लिहा. / Enter your email first.';
        errEl.hidden = false;
        $('loginEmail').focus();
        return;
      }
      try {
        await A.sendPasswordReset(email);
        infoEl.textContent = 'तुमचे खाते असल्यास पासवर्ड रीसेट लिंक ईमेलवर पाठवली आहे. / If registered, a password reset link was sent.';
        infoEl.hidden = false;
      } catch {
        errEl.textContent = 'रीसेट ईमेल पाठवता आला नाही. / Could not send reset email.';
        errEl.hidden = false;
      }
    });

    $('signOutBtn')?.addEventListener('click', async () => {
      await A.signOut();
      S.clearMemory();
      closeSidebar();
      showLoginScreen('', 'तुम्ही सुरक्षितपणे बाहेर पडला आहात. / Signed out safely.');
    });
  }

  /* -------------------- Boot -------------------- */
  async function init() {
    let savedTheme = 'light';
    try { savedTheme = localStorage.getItem('gp_loni_theme') || 'light'; } catch { }
    applyTheme(savedTheme);
    initPWA();
    bindAuthEvents();
    bindEvents();

    if (!A.isConfigured()) {
      showLoginScreen();
      return;
    }

    const profile = await A.restoreSession();
    if (!profile) {
      showLoginScreen();
      return;
    }

    await enterAuthenticatedApp();
  }

  init();
})();
