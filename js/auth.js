/* =====================================================================
   SR GramTech — Supabase Auth Client (Pure Vanilla JS, Zero Dependencies)
   Uses official Supabase Auth REST API (/auth/v1/*) + PostgREST RLS
   ===================================================================== */
(function (global) {
  'use strict';

  const SESSION_KEY = 'sr_gramtech_auth_session_v1';

  const cfg = global.SR_AUTH_CONFIG || {};
  const SUPABASE_URL = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  const SUPABASE_ANON_KEY = String(cfg.supabaseAnonKey || '').trim();

  const authState = {
    configured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_')),
    session: null, // { access_token, refresh_token, expires_at, user }
    profile: null, // { user_id, email, display_name, role, active }
    remember: false,
  };

  function getStoredSession() {
    try {
      const ss = sessionStorage.getItem(SESSION_KEY);
      if (ss) {
        authState.remember = false;
        return JSON.parse(ss);
      }
      const ls = localStorage.getItem(SESSION_KEY);
      if (ls) {
        authState.remember = true;
        return JSON.parse(ls);
      }
    } catch {
      return null;
    }
    return null;
  }

  function saveSession(session, remember) {
    authState.session = session;
    authState.remember = Boolean(remember);
    clearStoredSessionOnly();
    if (!session) return;
    try {
      const target = remember ? localStorage : sessionStorage;
      target.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {}
  }

  function clearStoredSessionOnly() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
    try { localStorage.removeItem(SESSION_KEY); } catch {}
  }

  function clearSession() {
    authState.session = null;
    authState.profile = null;
    clearStoredSessionOnly();
  }

  async function authFetch(path, options = {}) {
    const res = await fetch(`${SUPABASE_URL}${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    if (!res.ok) {
      const err = new Error(json?.error_description || json?.msg || json?.message || `HTTP ${res.status}`);
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json;
  }

  async function refreshIfNeeded() {
    if (!authState.session) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    // Refresh if expiring within 60 seconds
    if (authState.session.expires_at && authState.session.expires_at - nowSec > 60) {
      return authState.session.access_token;
    }
    if (!authState.session.refresh_token) {
      clearSession();
      return null;
    }
    try {
      const refreshed = await authFetch('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: authState.session.refresh_token }),
      });
      const next = {
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + Number(refreshed.expires_in || 3600),
        user: refreshed.user,
      };
      saveSession(next, authState.remember);
      return next.access_token;
    } catch {
      clearSession();
      return null;
    }
  }

  async function restFetch(path, options = {}) {
    const token = await refreshIfNeeded();
    if (!token) {
      const err = new Error('Session expired. Please sign in again.');
      err.status = 401;
      throw err;
    }
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      clearSession();
      const err = new Error('Session expired. Please sign in again.');
      err.status = 401;
      throw err;
    }
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    if (!res.ok) {
      const err = new Error(json?.message || json?.hint || `Database error (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return { json, headers: res.headers };
  }

  async function loadProfile() {
    const userId = authState.session?.user?.id;
    if (!userId) return null;
    const { json } = await restFetch(`app_users?user_id=eq.${encodeURIComponent(userId)}&select=user_id,email,display_name,role,active&limit=1`);
    const row = Array.isArray(json) ? json[0] : null;
    if (!row || !row.active) return null;
    authState.profile = row;
    return row;
  }

  async function restoreSession() {
    if (!authState.configured) return null;
    const stored = getStoredSession();
    if (!stored || !stored.access_token) return null;
    authState.session = stored;

    const token = await refreshIfNeeded();
    if (!token) return null;

    try {
      const profile = await loadProfile();
      if (!profile) {
        clearSession();
        return null;
      }
      return profile;
    } catch {
      clearSession();
      return null;
    }
  }

  async function signIn(email, password, remember = false) {
    if (!authState.configured) {
      throw new Error('Supabase is not configured yet in js/auth-config.js.');
    }
    const data = await authFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
        password: String(password || ''),
      }),
    });
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
      user: data.user,
    };
    saveSession(session, remember);

    const profile = await loadProfile();
    if (!profile) {
      await signOut();
      const err = new Error('This account is not authorized to access Gram Panchayat Loni records.');
      err.code = 'NOT_AUTHORIZED';
      throw err;
    }
    return profile;
  }

  async function signOut() {
    const token = authState.session?.access_token;
    clearSession();
    if (authState.configured && token) {
      try {
        await authFetch('/auth/v1/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}
    }
  }

  async function verifyPassword(password) {
    const email = authState.profile?.email;
    if (!email || !password) return false;
    try {
      await authFetch('/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: JSON.stringify({
          email: String(email).trim().toLowerCase(),
          password: String(password),
        }),
      });
      return true;
    } catch {
      return false;
    }
  }

  async function sendPasswordReset(email) {
    if (!authState.configured) {
      throw new Error('Supabase is not configured yet.');
    }
    await authFetch('/auth/v1/recover', {
      method: 'POST',
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
      }),
    });
  }

  async function adminAction(payload) {
    const token = await refreshIfNeeded();
    if (!token) {
      const err = new Error('Session expired. Please sign in again.');
      err.status = 401;
      throw err;
    }
    const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-users`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    if (!res.ok) {
      const err = new Error(json?.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  function getRole() {
    return authState.profile?.role || 'viewer';
  }
  function isAdmin() {
    return getRole() === 'admin';
  }
  function canWrite() {
    const r = getRole();
    return r === 'admin' || r === 'operator';
  }
  function canDelete() {
    return getRole() === 'admin';
  }

  global.SRAuth = {
    state: authState,
    isConfigured: () => authState.configured,
    isAuthenticated: () => Boolean(authState.session && authState.profile),
    restoreSession,
    signIn,
    signOut,
    verifyPassword,
    sendPasswordReset,
    restFetch,
    adminAction,
    getRole,
    isAdmin,
    canWrite,
    canDelete,
  };
})(window);
