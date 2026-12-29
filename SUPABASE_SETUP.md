# Supabase Auth + Database Setup Guide (SR GramTech)

This turns **SR GramTech** on GitHub Pages into a **truly secured** multi-device web app & WebAPK where **nobody** can view or edit Gram Panchayat Loni records without signing in with an authorized account.

---

## 1. Create a Free Supabase Project
1. Go to https://supabase.com and create a free account → **New Project**.
2. Pick a strong database password and choose the closest region (e.g., **Mumbai — ap-south-1**).
3. Wait ~1 minute for the project to start.

## 2. Run the Security Schema (`supabase/schema.sql`)
1. Open **SQL Editor → New Query**.
2. Copy-paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - This creates `app_users`, `gp_meta`, `namuna8`, and `namuna9`.
   - It enables strict **Row Level Security (RLS)** on every table and revokes all anonymous (`anon`) access.

## 3. Disable Public Sign-Ups & Create Your Admin User
1. Go to **Authentication → Providers → Email** → turn **OFF** *Allow new users to sign up* (so strangers cannot register).
2. Go to **Authentication → Users → Add user → Create new user**:
   - Enter your official email + a strong password → tick **Auto Confirm User**.
3. Go back to **SQL Editor** and authorize that user as `admin` (replace email):
   ```sql
   insert into public.app_users (user_id, email, display_name, role)
   select id, email, 'GP Officer Loni', 'admin'
   from auth.users
   where email = 'your-email@example.com'
   on conflict (user_id) do update set role = 'admin', active = true;
   ```
   - Roles available:
     - `admin` — view, add, edit, collect, delete
     - `operator` — view, add, edit, collect (cannot delete)
     - `viewer` — read-only

## 4. Upload Your Existing Namuna 8 & 9 Data (One-Time)
1. Go to **Project Settings → API** and copy:
   - **Project URL**
   - **`service_role` secret key** *(KEEP SECRET — only for this local upload, NEVER paste into JS or GitHub!)*
2. In **PowerShell** inside `d:\xampp\htdocs\GT`:
   ```powershell
   $env:SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "YOUR_SERVICE_ROLE_KEY"
   python supabase/seed_uploader.py
   ```
   This uploads all `3,304` Namuna 8 records and `3,308` Namuna 9 records into Supabase Postgres.

## 5. Connect the App (`js/auth-config.js`)
Open [`js/auth-config.js`](js/auth-config.js) and paste your **Project URL** and **public `anon` / publishable key** (*NOT* `service_role`):
```js
window.SR_AUTH_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT.supabase.co',
  supabaseAnonKey: 'YOUR_PUBLIC_ANON_KEY',
};
```

## 6. Critical Final Security Step (Remove Public Seed File!)
Because `data/loni-data.js` was previously pushed before Supabase was set up, remove it from GitHub once your upload in Step 4 succeeds:
```powershell
git rm data/loni-data.js
git add .
git commit -m "Remove public data file now that records live behind Supabase RLS"
git push origin main
```
*(Consider also rotating or setting the GitHub repo to Private if you want git commit history private.)*
