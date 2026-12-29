"""
One-time uploader: pushes local data/loni-data.js into Supabase Postgres.
Uses ONLY Python standard library (zero extra installs).

Usage (PowerShell):
  $env:SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
  $env:SUPABASE_SERVICE_ROLE_KEY = "YOUR_SERVICE_ROLE_KEY"   # NEVER commit this!
  python supabase/seed_uploader.py
"""
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JS = os.path.join(BASE, "data", "loni-data.js")

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()

if not SUPABASE_URL or not SERVICE_KEY:
    print("ERROR: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables first.")
    sys.exit(1)

if not os.path.isfile(DATA_JS):
    print(f"ERROR: Could not find {DATA_JS}")
    sys.exit(1)

raw = open(DATA_JS, "r", encoding="utf-8").read()
prefix = "window.LONI_SEED_DATA = "
start = raw.find(prefix)
if start == -1:
    print("ERROR: Unexpected format in data/loni-data.js")
    sys.exit(1)
json_str = raw[start + len(prefix):].strip().rstrip(";")
payload = json.loads(json_str)

def upsert(table: str, rows: list):
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    data = json.dumps(rows, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "apikey": SERVICE_KEY,
            "Authorization": f"Bearer {SERVICE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            if resp.status not in (200, 201, 204):
                raise RuntimeError(f"Unexpected HTTP {resp.status}")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {e.code} on {table}: {body}")

print("Uploading gp_meta...")
upsert("gp_meta", [{
    "id": 1,
    "meta": payload.get("meta", {}),
    "anomalies": payload.get("anomalies", []),
}])

BATCH = 400
n8_rows = [
    {
        "id": r["id"],
        "sr_no": int(r.get("srNo", 0)),
        "prop_no": str(r.get("propNo", "")),
        "data": r,
    }
    for r in payload.get("namuna8", [])
]
print(f"Uploading namuna8 ({len(n8_rows)} rows)...")
for i in range(0, len(n8_rows), BATCH):
    upsert("namuna8", n8_rows[i:i + BATCH])
    print(f"  namuna8: {min(i + BATCH, len(n8_rows))}/{len(n8_rows)}")

n9_rows = [
    {
        "id": r["id"],
        "sr_no": int(r.get("srNo", 0)),
        "prop_no": str(r.get("propNo", "")),
        "data": r,
    }
    for r in payload.get("namuna9", [])
]
print(f"Uploading namuna9 ({len(n9_rows)} rows)...")
for i in range(0, len(n9_rows), BATCH):
    upsert("namuna9", n9_rows[i:i + BATCH])
    print(f"  namuna9: {min(i + BATCH, len(n9_rows))}/{len(n9_rows)}")

print("DONE! All Namuna 8 & Namuna 9 records are now securely stored in Supabase.")
print("IMPORTANT SECURITY STEP: Now remove data/loni-data.js from your public GitHub repo!")
