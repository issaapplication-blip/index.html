import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

let client;
export function getSupabase() {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }
  return client;
}

export function safeReturnTo(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "";
  return value;
}

export async function getCurrentProfile() {
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) return { user: null, profile: null, error: userError };
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, email, role, status")
    .eq("id", userData.user.id)
    .maybeSingle();
  return { user: userData.user, profile, error };
}

function loginUrl() {
  const returnTo = encodeURIComponent(location.pathname + location.search + location.hash);
  return `/login.html?returnTo=${returnTo}`;
}

export async function requireActiveUser(allowedRoles = null) {
  const result = await getCurrentProfile();
  if (!result.user) {
    location.replace(loginUrl());
    return null;
  }
  const profile = result.profile;
  if (result.error || !profile || profile.status !== "active") {
    await getSupabase().auth.signOut();
    location.replace("/login.html?reason=pending");
    return null;
  }
  if (Array.isArray(allowedRoles) && !allowedRoles.includes(profile.role)) {
    location.replace("/account.html?reason=forbidden");
    return null;
  }
  return result;
}

export async function requireAdmin() {
  const result = await requireActiveUser(["admin"]);
  if (!result) return null;
  // The database RLS function is the authority; this client-side check only gates the page.
  const { data, error } = await getSupabase().rpc("is_admin");
  if (error || data !== true) {
    await getSupabase().auth.signOut();
    location.replace("/login.html?reason=forbidden");
    return null;
  }
  return result;
}

export async function signOutAndRedirect() {
  await getSupabase().auth.signOut();
  location.replace("/login.html");
}
