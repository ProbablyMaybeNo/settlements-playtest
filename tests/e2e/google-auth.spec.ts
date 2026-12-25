import { test, expect, type Page } from "@playwright/test";
import { screens, checkTui } from "./tui";

const supabase = "https://example.supabase.co";

async function configure(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { process: unknown }).process = {
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-publishable-key",
      },
    };
  });
}

test("login shows a terminal Google button that starts Supabase PKCE", async ({ page }) => {
  await configure(page);
  await page.goto("/login");
  const google = page.getByRole("button", { name: "[ CONTINUE WITH GOOGLE ]" });
  await expect(google).toBeVisible();
  await expect(google).toHaveCSS("border-radius", "0px");
  let target = "";
  await page.route(supabase + "/auth/v1/authorize**", async (route) => {
    target = route.request().url();
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>google</p>" });
  });
  let verifier: string | null = null;
  await page.exposeFunction("capturePkce", (value: string) => {
    verifier = value;
  });
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "settlements.auth.pkce")
        void (window as unknown as { capturePkce: (v: string) => Promise<void> }).capturePkce(value);
      return original.call(this, key, value);
    };
  });
  await google.click();
  await expect.poll(() => target).not.toBe("");
  const url = new URL(target);
  expect(url.origin + url.pathname).toBe(supabase + "/auth/v1/authorize");
  expect(url.searchParams.get("provider")).toBe("google");
  expect(url.searchParams.get("redirect_to")).toBe("http://localhost:3000/auth/callback");
  expect(url.searchParams.get("code_challenge_method")).toBe("s256");
  const challenge = url.searchParams.get("code_challenge") ?? "";
  expect(challenge).toMatch(/^[A-Za-z0-9\-_]{43}$/);
  await expect.poll(() => verifier).not.toBeNull();
  expect(verifier).toMatch(/^[A-Za-z0-9\-_]{43}$/);
  const digest = await page.evaluate(async (v) => {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v!));
    return btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }, verifier);
  expect(challenge).toBe(digest);
});

test("Google button is keyboard reachable and stays in the terminal style", async ({ page }) => {
  await page.goto("/login");
  const google = page.getByRole("button", { name: "[ CONTINUE WITH GOOGLE ]" });
  await google.focus();
  await expect(google).toBeFocused();
  for (const screen of screens) {
    await page.setViewportSize(screen);
    await page.goto("/login");
    await expect(google).toBeVisible();
    await checkTui(page);
  }
});

test("callback exchanges a PKCE code and signs in", async ({ page }) => {
  await configure(page);
  await page.addInitScript(() => sessionStorage.setItem("settlements.auth.pkce", "seeded-verifier"));
  let body: unknown;
  let called = "";
  await page.route(supabase + "/auth/v1/token?grant_type=pkce", async (route) => {
    called = route.request().url();
    body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: "access-test",
        refresh_token: "refresh-test",
        expires_at: 4102444800,
        expires_in: 3600,
        token_type: "bearer",
      }),
    });
  });
  await page.route(supabase + "/auth/v1/user", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ email: "g@example.test" }) }),
  );
  await page.goto("/auth/callback?code=test-code");
  await expect(page).toHaveURL("http://localhost:3000/");
  expect(called).toContain("/auth/v1/token?grant_type=pkce");
  expect(body).toEqual({ auth_code: "test-code", code_verifier: "seeded-verifier" });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("settlements.auth.v1") || "null"))).toEqual({
    access_token: "access-test",
    refresh_token: "refresh-test",
    expires_at: 4102444800,
  });
  expect(await page.evaluate(() => localStorage.getItem("settlements.authMode"))).toBe("signed-in");
  expect(await page.evaluate(() => sessionStorage.getItem("settlements.auth.pkce"))).toBeNull();
});

test("callback shows an error and a link back to login", async ({ page }) => {
  await page.goto("/auth/callback?error=access_denied&error_description=cancelled");
  await expect(page.locator("p[role=alert]")).toContainText("sign in cancelled");
  await expect(page.locator("p[role=alert]")).toContainText("cancelled");
  await page.getByRole("link", { name: "[ ← back to login ]" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("callback without a stored verifier stops with a message", async ({ page }) => {
  await configure(page);
  await page.goto("/auth/callback?code=test-code");
  await expect(page.locator("p[role=alert]")).toContainText("could not be verified");
  await expect(page.getByRole("link", { name: "[ ← back to login ]" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("settlements.authMode"))).not.toBe("signed-in");
});

test("callback accepts implicit hash tokens and strips the hash", async ({ page }) => {
  await configure(page);
  await page.route(supabase + "/auth/v1/user", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ email: "confirm@example.test" }),
    }),
  );
  await page.goto("/auth/callback#access_token=hash-access&refresh_token=hash-refresh&expires_in=3600&token_type=bearer&type=signup");
  await expect(page).toHaveURL("http://localhost:3000/");
  expect(await page.evaluate(() => location.hash)).toBe("");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("settlements.auth.v1") || "null"));
  expect(saved.access_token).toBe("hash-access");
  expect(saved.refresh_token).toBe("hash-refresh");
  expect(saved.expires_at).toBeGreaterThan(Date.now() / 1000 + 3500);
  expect(await page.evaluate(() => localStorage.getItem("settlements.authMode"))).toBe("signed-in");
});
