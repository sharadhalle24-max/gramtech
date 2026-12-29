/* Crisp zero-dependency bilingual charts (HTML + SVG) */
(function (global) {
  'use strict';

  function renderTaxBarChart(container, rows) {
    const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.demand, r.collected)));
    const { formatINR, formatCompactINR, escapeHtml } = global.LoniStore;

    container.innerHTML = `<div class="bar-chart">${rows.map((r) => {
      const dPct = Math.max(r.demand > 0 ? 1.5 : 0, (r.demand / maxVal) * 100);
      const cPct = Math.max(r.collected > 0 ? 1.5 : 0, (r.collected / maxVal) * 100);
      const rate = r.demand > 0 ? ((r.collected / r.demand) * 100).toFixed(1) : '0.0';
      return `
        <div class="bar-row">
          <div class="bar-label bi">
            <span class="mr">${escapeHtml(r.labelMr)}</span>
            <span class="en">${escapeHtml(r.labelEn)}</span>
          </div>
          <div class="bar-tracks" title="Demand: ${formatINR(r.demand)} | Collected: ${formatINR(r.collected)}">
            <div class="bar-track" aria-label="Demand ${formatINR(r.demand)}">
              <div class="bar-fill demand" style="width:${dPct.toFixed(2)}%"></div>
            </div>
            <div class="bar-track" aria-label="Collected ${formatINR(r.collected)}">
              <div class="bar-fill collected" style="width:${cPct.toFixed(2)}%"></div>
            </div>
          </div>
          <div class="bar-vals">
            <strong>${formatCompactINR(r.demand)}</strong>
            <span>वसुली / Coll: ${formatCompactINR(r.collected)} (${rate}%)</span>
          </div>
        </div>
      `;
    }).join('')}</div>`;
  }

  function renderSplitDonut(container, totalArrears, totalCurrent, totalCollected) {
    const { formatINR, formatCompactINR } = global.LoniStore;
    const total = totalArrears + totalCurrent;
    const r = 64;
    const c = 2 * Math.PI * r;
    const arrFrac = total > 0 ? totalArrears / total : 0;
    const curFrac = total > 0 ? totalCurrent / total : 0;
    const arrLen = arrFrac * c;
    const curLen = curFrac * c;
    const arrPct = (arrFrac * 100).toFixed(1);
    const curPct = (curFrac * 100).toFixed(1);

    container.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 170 170" width="170" height="170" role="img" aria-label="Arrears ${arrPct}%, Current ${curPct}%">
            <circle cx="85" cy="85" r="${r}" fill="none" stroke="var(--surface-well)" stroke-width="20"/>
            <circle cx="85" cy="85" r="${r}" fill="none" stroke="#f2c922" stroke-width="20"
              stroke-dasharray="${arrLen.toFixed(2)} ${c.toFixed(2)}"
              transform="rotate(-90 85 85)"/>
            <circle cx="85" cy="85" r="${r}" fill="none" stroke="#f46c1c" stroke-width="20"
              stroke-dasharray="${curLen.toFixed(2)} ${c.toFixed(2)}"
              stroke-dashoffset="${(-arrLen).toFixed(2)}"
              transform="rotate(-90 85 85)"/>
          </svg>
          <div class="donut-center">
            <strong>${formatCompactINR(total)}</strong>
            <span>एकूण / Total</span>
          </div>
        </div>
        <div class="donut-breakdown">
          <div class="split-row">
            <div class="split-dot-label">
              <span class="split-dot" style="background:#f2c922"></span>
              <div class="bi">
                <span class="mr">थकबाकी मागणी</span>
                <span class="en">Arrears Demand (${arrPct}%)</span>
              </div>
            </div>
            <div class="split-num">
              <strong>${formatCompactINR(totalArrears)}</strong>
              <span>${formatINR(totalArrears)}</span>
            </div>
          </div>
          <div class="split-row">
            <div class="split-dot-label">
              <span class="split-dot" style="background:#f46c1c"></span>
              <div class="bi">
                <span class="mr">चालू मागणी (२०२४-२५)</span>
                <span class="en">Current Demand (${curPct}%)</span>
              </div>
            </div>
            <div class="split-num">
              <strong>${formatCompactINR(totalCurrent)}</strong>
              <span>${formatINR(totalCurrent)}</span>
            </div>
          </div>
          <div class="split-row">
            <div class="split-dot-label">
              <span class="split-dot" style="background:#10c4a5"></span>
              <div class="bi">
                <span class="mr">एकूण वसुली</span>
                <span class="en">Total Collected</span>
              </div>
            </div>
            <div class="split-num">
              <strong>${formatCompactINR(totalCollected)}</strong>
              <span>${formatINR(totalCollected)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  global.LoniCharts = { renderTaxBarChart, renderSplitDonut };
})(window);
