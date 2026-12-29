/* Pure Client-Side Data Store (GitHub Pages ready — IndexedDB persistence) */
(function (global) {
  'use strict';

  const IDB_NAME = 'gp_loni_namuna_8_9_v1';
  const IDB_STORE = 'state';
  const IDB_KEY = 'dataset';

  const store = {
    backend: 'indexeddb',
    meta: {},
    anomalies: [],
    namuna8: [],
    namuna9: [],
    dupN8Props: new Set(),
    dupN9Props: new Set(),
    n8ByProp: new Map(),
    n9ByProp: new Map(),
  };

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function calcN8(r) {
    const lenFt = num(r.lenFt);
    const widFt = num(r.widFt);
    const lenM = num(r.lenM);
    const widM = num(r.widM);
    const rate = num(r.rate) > 0 ? num(r.rate) : 10.76;
    const areaSqFt = lenFt * widFt;
    const areaSqM = areaSqFt / rate;
    const areaMeterCalc = lenM * widM;
    return { lenFt, widFt, lenM, widM, rate, areaSqFt, areaSqM, areaMeterCalc };
  }

  function calcN9(r) {
    const d = r.demand || {};
    const c = r.collection || {};

    const dHouseArr = num(d.houseArr), dHouseCur = num(d.houseCur);
    const dLightArr = num(d.lightArr), dLightCur = num(d.lightCur);
    const dHealthArr = num(d.healthArr), dHealthCur = num(d.healthCur);
    const dWaterArr = num(d.waterArr), dWaterCur = num(d.waterCur);

    const dHouse = dHouseArr + dHouseCur;
    const dLight = dLightArr + dLightCur;
    const dHealth = dHealthArr + dHealthCur;
    const dWater = dWaterArr + dWaterCur;
    const totalArr = dHouseArr + dLightArr + dHealthArr + dWaterArr;
    const totalCur = dHouseCur + dLightCur + dHealthCur + dWaterCur;
    const totalDemand = dHouse + dLight + dHealth + dWater;

    const cHouseArr = num(c.houseArr), cHouseCur = num(c.houseCur);
    const cLightArr = num(c.lightArr), cLightCur = num(c.lightCur);
    const cHealthArr = num(c.healthArr), cHealthCur = num(c.healthCur);
    const cWaterArr = num(c.waterArr), cWaterCur = num(c.waterCur);

    const cHouse = cHouseArr + cHouseCur;
    const cLight = cLightArr + cLightCur;
    const cHealth = cHealthArr + cHealthCur;
    const cWater = cWaterArr + cWaterCur;
    const totalCollArr = cHouseArr + cLightArr + cHealthArr + cWaterArr;
    const totalCollCur = cHouseCur + cLightCur + cHealthCur + cWaterCur;
    const totalCollection = cHouse + cLight + cHealth + cWater;

    const rebate = num(r.rebate);
    const balHouse = Math.max(0, dHouse - cHouse);
    const balLight = Math.max(0, dLight - cLight);
    const balHealth = Math.max(0, dHealth - cHealth);
    const balWater = Math.max(0, dWater - cWater);
    const balance = Math.max(0, totalDemand - totalCollection - rebate);

    let status = 'pending';
    if (totalDemand <= 0) status = 'zero';
    else if (balance <= 0) status = 'paid';
    else if (totalCollection > 0 || rebate > 0) status = 'partial';

    return {
      dHouseArr, dHouseCur, dLightArr, dLightCur, dHealthArr, dHealthCur, dWaterArr, dWaterCur,
      dHouse, dLight, dHealth, dWater, totalArr, totalCur, totalDemand,
      cHouseArr, cHouseCur, cLightArr, cLightCur, cHealthArr, cHealthCur, cWaterArr, cWaterCur,
      cHouse, cLight, cHealth, cWater, totalCollArr, totalCollCur, totalCollection,
      rebate, balHouse, balLight, balHealth, balWater, balance, status,
    };
  }

  function rebuildIndexes() {
    store.dupN8Props = new Set();
    store.dupN9Props = new Set();
    store.n8ByProp = new Map();
    store.n9ByProp = new Map();

    const c8 = new Map();
    for (const r of store.namuna8) {
      const p = String(r.propNo || '').trim();
      if (!p) continue;
      c8.set(p, (c8.get(p) || 0) + 1);
      if (!store.n8ByProp.has(p)) store.n8ByProp.set(p, r);
    }
    for (const [p, count] of c8) if (count > 1) store.dupN8Props.add(p);

    const c9 = new Map();
    for (const r of store.namuna9) {
      const p = String(r.propNo || '').trim();
      if (!p) continue;
      c9.set(p, (c9.get(p) || 0) + 1);
      if (!store.n9ByProp.has(p)) store.n9ByProp.set(p, r);
    }
    for (const [p, count] of c9) if (count > 1) store.dupN9Props.add(p);
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet() {
    try {
      const db = await openIDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(data) {
    try {
      const db = await openIDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).put(data, IDB_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return false;
    }
  }

  function snapshot() {
    return {
      meta: store.meta,
      anomalies: store.anomalies,
      namuna8: store.namuna8,
      namuna9: store.namuna9,
    };
  }

  function applyData(data) {
    store.backend = 'indexeddb';
    store.meta = data.meta || {};
    store.anomalies = Array.isArray(data.anomalies) ? data.anomalies : [];
    store.namuna8 = Array.isArray(data.namuna8) ? data.namuna8 : [];
    store.namuna9 = Array.isArray(data.namuna9) ? data.namuna9 : [];
    rebuildIndexes();
  }

  async function load() {
    const localData = await idbGet();
    if (localData && Array.isArray(localData.namuna8) && localData.namuna8.length > 0) {
      applyData(localData);
      return store;
    }

    const seed = global.LONI_SEED_DATA || { meta: {}, anomalies: [], namuna8: [], namuna9: [] };
    applyData(structuredClone(seed));
    await idbSet(snapshot());
    return store;
  }

  function nextSrNo(list) {
    let max = 0;
    for (const r of list) {
      const s = num(r.srNo);
      if (s > max) max = s;
    }
    return max + 1;
  }

  async function saveN8(rec) {
    const idx = store.namuna8.findIndex((x) => x.id === rec.id);
    if (idx >= 0) store.namuna8[idx] = rec;
    else store.namuna8.push(rec);
    rebuildIndexes();
    await idbSet(snapshot());
    return rec;
  }

  async function deleteN8(id) {
    store.namuna8 = store.namuna8.filter((x) => x.id !== id);
    rebuildIndexes();
    await idbSet(snapshot());
  }

  async function saveN9(rec) {
    const idx = store.namuna9.findIndex((x) => x.id === rec.id);
    if (idx >= 0) store.namuna9[idx] = rec;
    else store.namuna9.push(rec);
    rebuildIndexes();
    await idbSet(snapshot());
    return rec;
  }

  async function deleteN9(id) {
    store.namuna9 = store.namuna9.filter((x) => x.id !== id);
    rebuildIndexes();
    await idbSet(snapshot());
  }

  async function importAll(payload) {
    if (!payload || !Array.isArray(payload.namuna8) || !Array.isArray(payload.namuna9)) {
      throw new Error('Invalid backup file format (missing namuna8/namuna9 arrays).');
    }
    applyData(payload);
    await idbSet(snapshot());
  }

  async function resetToSeed() {
    const seed = global.LONI_SEED_DATA || { meta: {}, anomalies: [], namuna8: [], namuna9: [] };
    applyData(structuredClone(seed));
    await idbSet(snapshot());
  }

  function formatINR(val, decimals = 0) {
    const n = num(val);
    return '₹' + n.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function formatCompactINR(val) {
    const n = num(val);
    if (Math.abs(n) >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
    if (Math.abs(n) >= 1e5) return '₹' + (n / 1e5).toFixed(2) + ' L';
    if (Math.abs(n) >= 1e3) return '₹' + (n / 1e3).toFixed(1) + ' K';
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[ch]);
  }

  function csvCell(v) {
    const s = String(v ?? '');
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportNamuna8CSV() {
    const headers = [
      'Sr No', 'Gram Panchayat (MR)', 'Gram Panchayat (EN)', 'Plot/Survey No',
      'GP LGD Code', 'Property No', 'Owner Name (MR)', 'Owner Name (EN)',
      'Occupier (MR)', 'Occupier (EN)', 'Length (ft)', 'Width (ft)',
      'Length (m)', 'Width (m)', 'Area (Sq.Ft)', 'Rate Factor',
      'Area (Sq.M)', 'Area Meter Calc (Sq.M)', 'Mobile', 'Aadhaar',
      'Address (MR)', 'Address (EN)', 'Note',
    ];
    const rows = [headers.map(csvCell).join(',')];
    for (const r of store.namuna8) {
      const c = calcN8(r);
      rows.push([
        r.srNo, r.gpMr, r.gpEn, r.plotNo, r.lgdCode, r.propNo,
        r.ownerMr, r.ownerEn, r.occupierMr, r.occupierEn,
        c.lenFt, c.widFt, c.lenM, c.widM,
        c.areaSqFt.toFixed(2), c.rate, c.areaSqM.toFixed(2), c.areaMeterCalc.toFixed(2),
        r.mobile, r.aadhar, r.addrMr, r.addrEn, r.note || '',
      ].map(csvCell).join(','));
    }
    downloadFile('\uFEFF' + rows.join('\r\n'), 'GP_Loni_Namuna_8.csv', 'text/csv;charset=utf-8');
  }

  function exportNamuna9CSV() {
    const headers = [
      'Sr No', 'Description (MR)', 'Property No', 'Owner Name (MR)', 'Owner Name (EN)',
      'House Demand Arrears', 'House Demand Current', 'House Demand Total',
      'Light Demand Arrears', 'Light Demand Current', 'Light Demand Total',
      'Health Demand Arrears', 'Health Demand Current', 'Health Demand Total',
      'Water Demand Arrears', 'Water Demand Current', 'Water Demand Total',
      'Grand Demand Total', 'Receipt No', 'Receipt Date',
      'House Coll Arrears', 'House Coll Current', 'House Coll Total',
      'Light Coll Arrears', 'Light Coll Current', 'Light Coll Total',
      'Health Coll Arrears', 'Health Coll Current', 'Health Coll Total',
      'Water Coll Arrears', 'Water Coll Current', 'Water Coll Total',
      'Grand Collection Total', 'Rebate', 'Closing Balance', 'Rebate Order Remark', 'Status',
    ];
    const rows = [headers.map(csvCell).join(',')];
    for (const r of store.namuna9) {
      const c = calcN9(r);
      rows.push([
        r.srNo, r.descMr, r.propNo, r.ownerMr, r.ownerEn,
        c.dHouseArr, c.dHouseCur, c.dHouse,
        c.dLightArr, c.dLightCur, c.dLight,
        c.dHealthArr, c.dHealthCur, c.dHealth,
        c.dWaterArr, c.dWaterCur, c.dWater,
        c.totalDemand, r.receiptNo, r.receiptDate,
        c.cHouseArr, c.cHouseCur, c.cHouse,
        c.cLightArr, c.cLightCur, c.cLight,
        c.cHealthArr, c.cHealthCur, c.cHealth,
        c.cWaterArr, c.cWaterCur, c.cWater,
        c.totalCollection, c.rebate, c.balance, r.rebateOrder, c.status,
      ].map(csvCell).join(','));
    }
    downloadFile('\uFEFF' + rows.join('\r\n'), 'GP_Loni_Namuna_9.csv', 'text/csv;charset=utf-8');
  }

  function exportBackupJSON() {
    downloadFile(
      JSON.stringify(snapshot(), null, 2),
      'GP_Loni_Namuna_8_9_Backup.json',
      'application/json;charset=utf-8',
    );
  }

  global.LoniStore = {
    store,
    num,
    calcN8,
    calcN9,
    load,
    nextSrNo,
    saveN8,
    deleteN8,
    saveN9,
    deleteN9,
    importAll,
    resetToSeed,
    formatINR,
    formatCompactINR,
    escapeHtml,
    exportNamuna8CSV,
    exportNamuna9CSV,
    exportBackupJSON,
  };
})(window);
