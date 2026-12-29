import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ROLES = new Set(["admin", "operator", "viewer"]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonRes({ error: "POST required" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return jsonRes({ error: "Server configuration missing" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return jsonRes({ error: "Missing authorization token" }, 401);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Verify real user JWT
  const { data: userRes, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userRes?.user) {
    return jsonRes({ error: "Invalid or expired session" }, 401);
  }
  const caller = userRes.user;

  // 2. Verify caller is an ACTIVE admin in public.app_users
  const { data: callerProfile, error: profErr } = await admin
    .from("app_users")
    .select("role, active")
    .eq("user_id", caller.id)
    .maybeSingle();

  if (profErr || !callerProfile || !callerProfile.active || callerProfile.role !== "admin") {
    return jsonRes({ error: "Admin permission required" }, 403);
  }

  // 3. Parse action
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonRes({ error: "Invalid JSON payload" }, 400);
  }

  const action = String(body.action ?? "");

  try {
    switch (action) {
      case "list": {
        const { data, error } = await admin
          .from("app_users")
          .select("user_id, email, display_name, role, active, created_at")
          .order("created_at", { ascending: true });
        if (error) return jsonRes({ error: error.message }, 500);
        return jsonRes({ users: data ?? [] });
      }

      case "create": {
        const email = String(body.email ?? "").trim().toLowerCase();
        const password = String(body.password ?? "");
        const displayName = String(body.display_name ?? "").trim();
        const role = String(body.role ?? "viewer");

        if (!email || !email.includes("@")) {
          return jsonRes({ error: "Valid email address is required" }, 400);
        }
        if (password.length < 8) {
          return jsonRes({ error: "Password must be at least 8 characters" }, 400);
        }
        if (!ALLOWED_ROLES.has(role)) {
          return jsonRes({ error: "Invalid role selected" }, 400);
        }

        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        });
        if (createErr || !created?.user) {
          return jsonRes({ error: createErr?.message ?? "Could not create user" }, 400);
        }

        const { data: row, error: insErr } = await admin
          .from("app_users")
          .insert({
            user_id: created.user.id,
            email,
            display_name: displayName || email.split("@")[0],
            role,
            active: true,
          })
          .select("user_id, email, display_name, role, active, created_at")
          .single();

        if (insErr) {
          await admin.auth.admin.deleteUser(created.user.id);
          return jsonRes({ error: insErr.message }, 500);
        }
        return jsonRes({ user: row }, 201);
      }

      case "update": {
        const userId = String(body.user_id ?? "").trim();
        if (!userId) return jsonRes({ error: "user_id required" }, 400);

        const updates: Record<string, unknown> = {};
        if (body.display_name !== undefined) {
          updates.display_name = String(body.display_name).trim();
        }
        if (body.role !== undefined) {
          const role = String(body.role);
          if (!ALLOWED_ROLES.has(role)) {
            return jsonRes({ error: "Invalid role" }, 400);
          }
          if (userId === caller.id && role !== "admin") {
            return jsonRes({ error: "You cannot demote your own admin account" }, 400);
          }
          updates.role = role;
        }
        if (body.active !== undefined) {
          const active = Boolean(body.active);
          if (userId === caller.id && !active) {
            return jsonRes({ error: "You cannot disable your own admin account" }, 400);
          }
          updates.active = active;
        }

        const { data: row, error: updErr } = await admin
          .from("app_users")
          .update(updates)
          .eq("user_id", userId)
          .select("user_id, email, display_name, role, active, created_at")
          .single();

        if (updErr) return jsonRes({ error: updErr.message }, 400);
        return jsonRes({ user: row });
      }

      case "reset_password": {
        const userId = String(body.user_id ?? "").trim();
        const password = String(body.password ?? "");
        if (!userId) return jsonRes({ error: "user_id required" }, 400);
        if (password.length < 8) {
          return jsonRes({ error: "Password must be at least 8 characters" }, 400);
        }
        const { error: pwErr } = await admin.auth.admin.updateUserById(userId, { password });
        if (pwErr) return jsonRes({ error: pwErr.message }, 400);
        return jsonRes({ ok: true });
      }

      case "delete": {
        const userId = String(body.user_id ?? "").trim();
        if (!userId) return jsonRes({ error: "user_id required" }, 400);
        if (userId === caller.id) {
          return jsonRes({ error: "You cannot delete your own admin account" }, 400);
        }
        const { error: delAuthErr } = await admin.auth.admin.deleteUser(userId);
        if (delAuthErr) return jsonRes({ error: delAuthErr.message }, 400);
        await admin.from("app_users").delete().eq("user_id", userId);
        return jsonRes({ ok: true });
      }

      default:
        return jsonRes({ error: "Unknown action" }, 400);
    }
  } catch (err) {
    return jsonRes({ error: err instanceof Error ? err.message : "Unexpected server error" }, 500);
  }
});
