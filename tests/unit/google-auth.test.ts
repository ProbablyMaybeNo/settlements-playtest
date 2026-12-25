import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Store = Map<string, string>;
function storage(store: Store) {
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  };
}
let local: Store;
let session: Store;
beforeEach(() => {
  local = new Map();
  session = new Map();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
  vi.stubGlobal("localStorage", storage(local));
  vi.stubGlobal("sessionStorage", storage(session));
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("location", { origin: "https://app.test", assign: vi.fn() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
const load = () => import("../../src/lib/auth");

describe("PKCE", () => {
  it("creates a 43-character unreserved verifier from 32 random bytes", async () => {
    const { createVerifier } = await load();
    const verifier = createVerifier();
    expect(verifier).toHaveLength(43);
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]+$/);
    expect(createVerifier()).not.toBe(verifier);
  });
  it("matches the RFC 7636 appendix B S256 challenge vector", async () => {
    const { codeChallenge } = await load();
    expect(await codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });
  it("builds the Supabase authorize URL with encoded redirect and lowercase s256", async () => {
    const { authorizeUrl } = await load();
    const target = new URL(
      authorizeUrl("https://example.supabase.co/", "https://app.test/auth/callback", "abc-_"),
    );
    expect(target.origin + target.pathname).toBe("https://example.supabase.co/auth/v1/authorize");
    expect(Object.fromEntries(target.searchParams)).toEqual({
      provider: "google",
      redirect_to: "https://app.test/auth/callback",
      code_challenge: "abc-_",
      code_challenge_method: "s256",
    });
    expect(target.search).toContain("redirect_to=https%3A%2F%2Fapp.test%2Fauth%2Fcallback");
  });
  it("stores the verifier in sessionStorage before redirecting to Google", async () => {
    const { startGoogle, pkceKey, codeChallenge } = await load();
    await startGoogle();
    const verifier = session.get(pkceKey)!;
    expect(pkceKey).toBe("settlements.auth.pkce");
    const target = new URL((location.assign as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(target.searchParams.get("code_challenge")).toBe(await codeChallenge(verifier));
    expect(target.searchParams.get("redirect_to")).toBe("https://app.test/auth/callback");
  });
  it("refuses Google sign in when Supabase is not configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { startGoogle } = await load();
    await expect(startGoogle()).rejects.toThrow(/continue as guest/);
    expect(location.assign).not.toHaveBeenCalled();
  });
});

describe("callback parsing", () => {
  it("reads a PKCE code", async () => {
    const { parseCallback } = await load();
    expect(parseCallback("?code=abc", "")).toEqual({ kind: "code", code: "abc" });
  });
  it("reads implicit hash tokens and derives expires_at from expires_in", async () => {
    const { parseCallback } = await load();
    expect(
      parseCallback("", "#access_token=at&refresh_token=rt&expires_in=3600&token_type=bearer", 1_000_000),
    ).toEqual({ kind: "tokens", access_token: "at", refresh_token: "rt", expires_at: 4600 });
    expect(parseCallback("", "#access_token=at&refresh_token=rt&expires_at=99&expires_in=3600")).toEqual({
      kind: "tokens",
      access_token: "at",
      refresh_token: "rt",
      expires_at: 99,
    });
  });
  it("reads errors from the query or the hash", async () => {
    const { parseCallback } = await load();
    expect(parseCallback("?error=access_denied&error_description=cancelled", "")).toEqual({
      kind: "error",
      message: "sign in cancelled — cancelled",
    });
    expect(parseCallback("", "#error=server_error&error_description=Email+link+is+invalid")).toEqual({
      kind: "error",
      message: "Email link is invalid",
    });
  });
  it("reports nothing usable", async () => {
    const { parseCallback } = await load();
    expect(parseCallback("", "")).toEqual({ kind: "none" });
    expect(parseCallback("", "#access_token=only")).toEqual({ kind: "none" });
  });
});

describe("finishing the callback", () => {
  it("exchanges the code with auth_code and code_verifier, stores the session and clears the verifier", async () => {
    const { finishCallback, pkceKey } = await load();
    session.set(pkceKey, "verifier-1");
    const fetch = vi.fn().mockResolvedValue(
      Response.json({ access_token: "at", refresh_token: "rt", expires_at: 123 }),
    );
    vi.stubGlobal("fetch", fetch);
    await finishCallback("?code=test-code", "");
    expect(fetch.mock.calls[0][0]).toBe("https://example.supabase.co/auth/v1/token?grant_type=pkce");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      auth_code: "test-code",
      code_verifier: "verifier-1",
    });
    expect(fetch.mock.calls[0][1].headers.apikey).toBe("test-key");
    expect(JSON.parse(local.get("settlements.auth.v1")!)).toEqual({
      access_token: "at",
      refresh_token: "rt",
      expires_at: 123,
    });
    expect(local.get("settlements.authMode")).toBe("signed-in");
    expect(session.has(pkceKey)).toBe(false);
  });
  it("fails clearly without a stored verifier and does not call Supabase", async () => {
    const { finishCallback } = await load();
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(finishCallback("?code=test-code", "")).rejects.toThrow(/could not be verified/);
    expect(fetch).not.toHaveBeenCalled();
    expect(local.has("settlements.auth.v1")).toBe(false);
  });
  it("reports an expired or reused code and clears the verifier", async () => {
    const { finishCallback, pkceKey } = await load();
    session.set(pkceKey, "verifier-1");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 404 })));
    await expect(finishCallback("?code=used", "")).rejects.toThrow(/expired or already used/);
    expect(session.has(pkceKey)).toBe(false);
    expect(local.has("settlements.auth.v1")).toBe(false);
  });
  it("verifies hash tokens with /user before storing them", async () => {
    const { finishCallback } = await load();
    const fetch = vi.fn().mockResolvedValue(Response.json({ email: "g@example.test" }));
    vi.stubGlobal("fetch", fetch);
    await finishCallback("", "#access_token=at&refresh_token=rt&expires_in=3600");
    expect(fetch.mock.calls[0][0]).toBe("https://example.supabase.co/auth/v1/user");
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer at");
    const saved = JSON.parse(local.get("settlements.auth.v1")!);
    expect(saved.access_token).toBe("at");
    expect(saved.refresh_token).toBe("rt");
    expect(saved.expires_at).toBeGreaterThan(Date.now() / 1000 + 3500);
    expect(local.get("settlements.authMode")).toBe("signed-in");
  });
  it("rejects hash tokens that /user refuses", async () => {
    const { finishCallback } = await load();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
    await expect(finishCallback("", "#access_token=bad&refresh_token=rt&expires_in=60")).rejects.toThrow(
      /invalid or expired/,
    );
    expect(local.has("settlements.auth.v1")).toBe(false);
  });
  it("surfaces redirect errors", async () => {
    const { finishCallback } = await load();
    await expect(finishCallback("?error=access_denied&error_description=cancelled", "")).rejects.toThrow(
      "sign in cancelled — cancelled",
    );
    await expect(finishCallback("", "")).rejects.toThrow(/no sign in response/);
  });
});

describe("email sign up", () => {
  it("asks Supabase to send confirmation links to /auth/callback", async () => {
    const { authenticate } = await load();
    const fetch = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetch);
    expect(await authenticate("a@b.c", "abc", true, "")).toBe(false);
    expect(fetch.mock.calls[0][0]).toBe(
      "https://example.supabase.co/auth/v1/signup?redirect_to=" +
        encodeURIComponent("https://app.test/auth/callback"),
    );
  });
  it("keeps the sign up failure message", async () => {
    const { authenticate } = await load();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 422 })));
    await expect(authenticate("a@b.c", "abc", true, "")).rejects.toThrow("sign up failed");
  });
});
