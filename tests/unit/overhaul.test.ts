import { afterEach, it, expect, vi } from "vitest";
import { modules } from "../../src/components/shell/modules";
import { submissionAnswers } from "../../src/components/feedback/model";
import { GET } from "../../src/app/api/testing-progress/route";
import { fallback, equipment, steps } from "../../src/data/testing";
import { changelog } from "../../src/data/changelog";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
it("indexes the menu and modules in keyboard order", () => {
  expect(modules.map((m) => m.path)).toEqual([
    "/",
    "/testing",
    "/battle",
    "/rules",
    "/roster",
    "/settlement",
    "/map",
  ]);
  expect(modules.map((m) => m.number).join("")).toBe("⁰¹²³⁴⁵⁶");
});
it("keeps three play steps, six equipment groups and newest release first", () => {
  expect(steps).toHaveLength(3);
  expect(equipment).toHaveLength(6);
  expect(steps[1].items[1]).toHaveLength(7);
  expect(changelog.length).toBeGreaterThan(0);
  expect(changelog.map((c) => c[1])).toEqual(
    changelog
      .map((c) => c[1])
      .sort()
      .reverse(),
  );
});
it("keeps full-only fields out of a quick note", () => {
  const answers = { category: "Balance", summary: "test", rounds: "2", code: "test", name: "tester" };
  expect(submissionAnswers(answers, false)).not.toHaveProperty("name");
  expect(submissionAnswers(answers, true)).toMatchObject(answers);
});
it("uses guest mode without auth configuration", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
  const { authenticate, identity } = await import("../../src/lib/auth");
  expect(await identity()).toBe("");
  await expect(authenticate("a@b.c", "abc", false, "")).rejects.toThrow(/continue as guest/);
});
it("registers an optional handle and validates the persisted session", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test");
  const store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k),
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("window", new EventTarget());
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: "example" }))
    .mockResolvedValueOnce(Response.json({ user_metadata: { username: "pilot" } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  const { authenticate, identity, guest } = await import("../../src/lib/auth");
  expect(await authenticate("a@b.c", "abc", true, "pilot")).toBe(true);
  expect(JSON.parse(fetch.mock.calls[0][1].body).data).toEqual({ username: "pilot" });
  expect(await identity()).toBe("@pilot");
  guest();
  expect(await identity()).toBe("");
  expect(fetch.mock.calls.map(([url]) => url.split("/").pop())).toEqual(["signup", "user", "logout"]);
});
it("uses the snapshot for missing configuration and unavailable counts", async () => {
  vi.stubEnv("SUPABASE_URL", "");
  expect(await (await GET()).json()).toEqual(fallback);
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("unavailable")));
  expect(await (await GET()).json()).toEqual(fallback);
});
it("reads only counts and never returns credentials", async () => {
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "private");
  const fetch = vi.fn(
    async (url: URL) =>
      new Response(null, {
        headers: { "content-range": "*/" + (url.pathname.endsWith("flags") ? 5 : 7) },
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const result = await (await GET()).json();
  expect(result).toEqual({ ...fallback, battles: 7, flags: 5, resolved: 0, reviewed: 0, live: true });
  expect(fetch).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ method: "HEAD" }));
});
