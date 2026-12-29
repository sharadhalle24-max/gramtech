# Gram Panchayat Loni — Namuna No. 8 | Namuna No. 9

Bilingual (Marathi primary + English directly below) static data-management dashboard and data-entry workspace for **Gram Panchayat Karyalay, Loni (Tal. Udgir, Dist. Latur)** covering **Namuna No. 8** (Tax Assessment Register) and **Namuna No. 9** (Demand, Collection, Rebate & Balance Register) as strictly separate tabs.

## Built With
- Pure **HTML5 + CSS3 + Vanilla JavaScript** (no React, no build step, no PHP backend required)
- **IndexedDB** client-side persistence (auto-seeded from `data/loni-data.js`)
- Light / Dark theme toggle, UTF-8 BOM CSV exports, JSON backup & restore, and A4 print-ready bilingual extracts

## GitHub Pages Deployment
1. Open repository **Settings → Pages**.
2. Set **Source** to **Deploy from a branch** → `main` / `/ (root)`.
3. Visit the generated GitHub Pages URL.

> Note: Data edits made in the browser are persisted per browser via IndexedDB. Use **Export CSV & Backup → Save Backup (.json)** to transfer or archive backups.
