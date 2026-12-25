const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const storageKey = "settlements.auth.v1";
type Session = { access_token: string; refresh_token: string; expires_at: number };
type Result = Partial<Session> & { email?: string; user_metadata?: { username?: string } };
async function request(
  path: string,
  body?: object,
  token?: string,
  failure = path.split("?")[0] === "signup"
    ? "sign up failed — check email and password"
    : "invalid credentials — try again or sign up",
): Promise<Result> {
  if (!url || !key) throw Error("Supabase not configured — continue as guest");
  const response = await fetch(url + "/auth/v1/" + path, {
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw Error("server unreachable — continue as guest");
  });
  if (!response.ok) throw Error(failure);
  return response.status === 204 ? {} : response.json();
}
function remember({ access_token, refresh_token, expires_at }: Result) {
  if (!access_token) return false;
  localStorage.setItem(storageKey, JSON.stringify({ access_token, refresh_token, expires_at }));
  localStorage.setItem("settlements.authMode", "signed-in");
  window.dispatchEvent(new Event("account"));
  return true;
}
export async function authenticate(email: string, password: string, signup: boolean, username: string) {
  // Land confirmation links on /auth/callback (implicit hash tokens) so they sign straight in.
  // GoTrue reads redirect_to from the query string and falls back to Site URL if it isn't allow-listed.
  const confirm =
    signup && typeof location !== "undefined"
      ? "signup?redirect_to=" + encodeURIComponent(location.origin + callbackPath)
      : "signup";
  return remember(
    await request(signup ? confirm : "token?grant_type=password", {
      email,
      password,
      ...(signup && username ? { data: { username } } : {}),
    }),
  );
}
function session(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "null");
  } catch {
    return null;
  }
}
export function guest() {
  const token = session()?.access_token;
  try {
    localStorage.removeItem(storageKey);
    localStorage.setItem("settlements.authMode", "guest");
  } catch {
    /* storage denied */
  }
  window.dispatchEvent(new Event("account"));
  if (token) void request("logout", {}, token).catch(() => {});
}
export async function identity() {
  const saved = session();
  if (!saved?.access_token) return "";
  try {
    if (saved.expires_at <= Date.now() / 1000 + 30) {
      const fresh = await request("token?grant_type=refresh_token", {
        refresh_token: saved.refresh_token,
      });
      if (session()?.access_token === saved.access_token) remember(fresh);
      return "";
    }
    const user = await request("user", undefined, saved.access_token);
    const name = user.user_metadata?.username;
    return typeof name === "string" && name ? "@" + name : user.email || "";
  } catch {
    return "";
  }
}

const callbackPath = "/auth/callback";
export const pkceKey = "settlements.auth.pkce";

function base64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// RFC 7636: 43–128 unreserved characters. 32 random bytes → 43 base64url characters.
export function createVerifier(bytes = crypto.getRandomValues(new Uint8Array(32))) {
  return base64url(bytes);
}
export async function codeChallenge(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}
export function authorizeUrl(base: string, redirectTo: string, challenge: string) {
  const query = new URLSearchParams({
    provider: "google",
    redirect_to: redirectTo,
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
  return base.replace(/\/+$/, "") + "/auth/v1/authorize?" + query;
}
export async function startGoogle() {
  if (!url || !key) throw Error("Supabase not configured — continue as guest");
  if (!crypto?.subtle) throw Error("Google sign in needs a secure (https) connection");
  const verifier = createVerifier();
  try {
    sessionStorage.setItem(pkceKey, verifier);
  } catch {
    throw Error("browser storage blocked — allow site storage or use email");
  }
  location.assign(authorizeUrl(url, location.origin + callbackPath, await codeChallenge(verifier)));
}

export type Callback =
  | { kind: "error"; message: string }
  | { kind: "code"; code: string }
  | { kind: "tokens"; access_token: string; refresh_token: string; expires_at: number }
  | { kind: "none" };

export function parseCallback(search: string, hash: string, now = Date.now()): Callback {
  const query = new URLSearchParams(search.replace(/^\?/, ""));
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const get = (name: string) => query.get(name) || fragment.get(name) || "";
  if (get("error") || get("error_description") || get("error_code")) {
    const description = get("error_description").replace(/\+/g, " ").trim();
    const code = get("error") || get("error_code");
    if (code === "access_denied")
      return { kind: "error", message: "sign in cancelled" + (description ? " — " + description : "") };
    return { kind: "error", message: description || code || "sign in failed" };
  }
  const code = query.get("code");
  if (code) return { kind: "code", code };
  const access_token = get("access_token");
  const refresh_token = get("refresh_token");
  if (access_token && refresh_token) {
    const at = Number(get("expires_at"));
    const seconds = Number(get("expires_in"));
    const expires_at = at > 0 ? at : Math.round(now / 1000) + (seconds > 0 ? seconds : 3600);
    return { kind: "tokens", access_token, refresh_token, expires_at };
  }
  return { kind: "none" };
}

function takeVerifier() {
  try {
    const verifier = sessionStorage.getItem(pkceKey);
    sessionStorage.removeItem(pkceKey);
    return verifier;
  } catch {
    return null;
  }
}

/** Completes an OAuth (PKCE) or email-confirmation (implicit hash) redirect. Throws a terminal-style message. */
export async function finishCallback(search: string, hash: string) {
  const parsed = parseCallback(search, hash);
  if (parsed.kind === "error") throw Error(parsed.message);
  if (parsed.kind === "code") {
    const verifier = takeVerifier();
    if (!verifier)
      throw Error("sign in could not be verified — start Google sign in again in this browser");
    const result = await request(
      "token?grant_type=pkce",
      { auth_code: parsed.code, code_verifier: verifier },
      undefined,
      "sign in link expired or already used — try again",
    );
    if (!remember(result)) throw Error("sign in failed — no session returned");
    return;
  }
  if (parsed.kind === "tokens") {
    await request("user", undefined, parsed.access_token, "sign in link is invalid or expired — try again");
    remember(parsed);
    return;
  }
  throw Error("no sign in response found — start again from login");
}
