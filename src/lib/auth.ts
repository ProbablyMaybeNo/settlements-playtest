const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const storageKey = "settlements.auth.v1";
type Session = { access_token: string; refresh_token: string; expires_at: number };
type Result = Partial<Session> & { email?: string; user_metadata?: { username?: string } };
async function request(path: string, body?: object, token?: string): Promise<Result> {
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
  if (!response.ok)
    throw Error(
      path === "signup"
        ? "sign up failed — check email and password"
        : "invalid credentials — try again or sign up",
    );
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
  return remember(
    await request(signup ? "signup" : "token?grant_type=password", {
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
