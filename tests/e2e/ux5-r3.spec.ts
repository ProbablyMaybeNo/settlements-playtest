import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-shortcuts-ready", "true");
  await page.evaluate(() => document.fonts.ready);
}

async function startBattle(page: Page) {
  await page.goto("/battle/setup");
  await ready(page);
  await page.getByRole("button", { name: /start battle with selected crews/ }).click();
  await expect(page).toHaveURL(/\/battle\/scratchpad/);
  await expect(page.locator(".pad")).toBeVisible();
  await ready(page);
}

async function wipeBoth(page: Page, tied = false) {
  await page.evaluate((tied) => {
    const key = "settlements.scratchpad.v1";
    const game = JSON.parse(localStorage.getItem(key)!);
    for (const side of ["red", "blue"]) {
      for (const { id } of game.crews[side].fighters) {
        game.fighters[id].casualty = "DOWN";
        game.fighters[id].downRound = 2;
      }
    }
    game.vp = tied ? { red: 2, blue: 2 } : { red: 1, blue: 3 };
    game.round = 2;
    game.phase = "INITIATIVE";
    localStorage.setItem(key, JSON.stringify(game));
  }, tied);
  await page.reload();
  await expect(page.locator(".battle-over")).toBeVisible();
  await ready(page);
}

async function checkTargets(page: Page, label: string) {
  const result = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll("dialog[open]")];
    const root: ParentNode = dialogs.at(-1) ?? document;
    const failures: string[] = [];
    let count = 0;
    const fields: HTMLElement[] = [];
    const allControls = [...root.querySelectorAll<HTMLElement>(
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]',
    )];
    const isInlineSentenceLink = (el: Element) => {
        const block = el.closest("article :is(p, li, td, th)");
        if (!block || !el.matches("a[href], [data-inspect-id]")) return false;
        const copy = block.cloneNode(true) as Element;
        copy.querySelectorAll("a[href], [data-inspect-id], ul, ol").forEach((node) => node.remove());
        return /[\p{L}\p{N}]/u.test(copy.textContent ?? "");
      };
    for (const el of allControls) {
      // Inline links within sentences are exempt from the minimum target size.
      if (isInlineSentenceLink(el)) continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      // The off-screen keyboard skip link is the existing agreed exception.
      if (el.getAttribute("href") === "#content") continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      count++;
      let width = r.width;
      let height = r.height;
      for (const name of ["::before", "::after"]) {
        const ps = getComputedStyle(el, name);
        if (ps.content === "none" || ps.position !== "absolute" || ps.display === "none") continue;
        const kind = el.getAttribute("data-hit-area");
        if (
          parseFloat(ps.minWidth) >= 44 || parseFloat(ps.minHeight) >= 44 ||
          (kind === "before" && name === "::before") ||
          ((kind === "after" || kind === "result") && name === "::after")
        ) {
          width = Math.max(width, parseFloat(ps.width) || 0, parseFloat(ps.minWidth) || 0);
          height = Math.max(height, parseFloat(ps.height) || 0, parseFloat(ps.minHeight) || 0);
        }
      }
      if (el.matches("input, select, textarea")) {
        if (width < 44 || height < 44) fields.push(el);
        continue;
      }
      // Dense controls may share space at the midpoint; isolated controls must remain 44×44.
      const desired = (rect: DOMRect) => {
        const w = Math.max(44, rect.width);
        const h = Math.max(44, rect.height);
        return {
          left: rect.left + (rect.width - w) / 2,
          top: rect.top + (rect.height - h) / 2,
          right: rect.right - (rect.width - w) / 2,
          bottom: rect.bottom - (rect.height - h) / 2,
        };
      };
      const own = desired(el.matches("a[data-result]") ? el.closest("tr")!.getBoundingClientRect() : r);
      const dense = allControls.some((other) => {
        if (other === el || other.getAttribute("href") === "#content" || !other.checkVisibility()) return false;
        const o = other.matches("a[data-result]") ? other.closest("tr")!.getBoundingClientRect() : other.getBoundingClientRect();
        if (!o.width || !o.height) return false;
        const d = desired(o);
        return Math.min(own.right, d.right) - Math.max(own.left, d.left) > 0.1 &&
          Math.min(own.bottom, d.bottom) - Math.max(own.top, d.top) > 0.1;
      });
      const minimum = dense ? 24 : 44;
      if (width < minimum - 0.01 || height < minimum - 0.01) {
        failures.push(
          (el.getAttribute("aria-label") || el.innerText || el.tagName).trim().slice(0, 60) +
            ": " + width.toFixed(1) + "×" + height.toFixed(1),
        );
      }
    }
    return {
      count,
      failures,
      fields: fields.length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(result.count, label).toBeGreaterThan(0);
  expect(result.failures, label).toEqual([]);
  expect(result.overflow, label).toBeLessThanOrEqual(0);

  // Form controls use an extended click area rather than pseudo-elements.
  if (result.fields) {
    const dialogs = page.locator("dialog[open]");
    const scope = (await dialogs.count()) ? dialogs.last() : page.locator("body");
    const fields = scope.locator('input:not([type="hidden"]):visible, select:visible, textarea:visible');
    for (const field of await fields.all()) {
      const box = await field.boundingBox();
      if (!box || (box.width >= 44 && box.height >= 44)) continue;
      await field.scrollIntoViewIfNeeded();
      // Center the field so its expanded area isn't cut off by the scrolling pane.
      await field.evaluate((el) => el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
      // Choose a point within the expanded area, preferring space away from neighboring controls.
      const point = await field.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const offsets = (el.getAttribute("data-hit-offsets") ?? "").split(",").map(Number);
        const [left, top, right, bottom] = offsets.length === 4 ? offsets : [0, 0, 0, 0];
        const dy = Math.min(3, (44 - r.height) / 3);
        const dx = Math.min(3, (44 - r.width) / 3);
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const points = [
          ...(dy > 0 ? [
            { x: cx, y: r.top - (top < 0 ? Math.min(dy, -top / 2) : dy) },
            { x: cx, y: r.bottom + (bottom > 0 ? Math.min(dy, bottom / 2) : dy) },
          ] : []),
          ...(dx > 0 ? [
            { x: r.left - (left < 0 ? Math.min(dx, -left / 2) : dx), y: cy },
            { x: r.right + (right > 0 ? Math.min(dx, right / 2) : dx), y: cy },
          ] : []),
        ];
        const others = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea, button, a[href], summary')]
          .filter((e) => e !== el && e.checkVisibility())
          .map((e) => e.getBoundingClientRect())
          .filter((e) => e.width && e.height);
        const distance = (e: DOMRect, p: { x: number; y: number }) =>
          Math.hypot(Math.max(e.left - p.x, 0, p.x - e.right), Math.max(e.top - p.y, 0, p.y - e.bottom)) ||
          (p.x >= e.left && p.x < e.right && p.y >= e.top && p.y < e.bottom ? -1 : 0);
        const score = (p: { x: number; y: number }) =>
          Math.min(...others.map((e) => distance(e, p)));
        return points.sort((a, b) => score(b) - score(a))[0];
      });
      const { x, y } = point;
      // Suppress native pickers while checking the extended form-field click area.
      await field.evaluate((el: HTMLElement) => {
        (document.activeElement as HTMLElement | null)?.blur();
        if (el instanceof HTMLSelectElement) el.showPicker = () => {};
      });
      await page.mouse.click(x, y);
      await expect(field, label + " extended form field").toBeFocused();
    }
  }
}

for (const [width, height] of [[390, 844], [320, 700], [768, 1024]] as const) {
  test.describe("R3-01 at " + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test("R3-01: phone and tablet controls have 44×44 hit areas", async ({ page }) => {
      for (const route of ["/battle/setup", "/rules?mode=browse", "/rules/V2-015", "/roster"]) {
        await page.goto(route);
        await ready(page);
        await checkTargets(page, route + " at " + width);
      }

      // A pointer just outside the visible control still activates the expanded target.
      await page.goto("/battle/setup");
      await ready(page);
      const step = page.locator(".checklist .step > button").first();
      await step.scrollIntoViewIfNeeded();
      const before = await step.getAttribute("aria-pressed");
      const box = (await step.boundingBox())!;
      const hit = await page.evaluate(({ box }) => {
        const el = document.elementFromPoint(box.x + box.width / 2, box.y - 2);
        return el === document.querySelector(".checklist .step > button");
      }, { box });
      expect(hit).toBe(true);
      await page.mouse.click(box.x + box.width / 2, box.y - 2);
      await expect(step).not.toHaveAttribute("aria-pressed", before ?? "");

      await startBattle(page);
      await checkTargets(page, "tracker at " + width);
      await wipeBoth(page);
      await page.locator(".battle-over button").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.locator("details").evaluateAll((nodes) => nodes.forEach((n) => { (n as HTMLDetailsElement).open = true; }));
      await checkTargets(page, "report at " + width);
    });
  });
}


type HitBox = { left: number; top: number; right: number; bottom: number };

async function checkSeparateHitAreas(page: Page, label: string) {
  await page.evaluate(() => new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  ));
  const result = await page.evaluate(() => {
    const selector =
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]';
    const dialogs = [...document.querySelectorAll("dialog[open]")];
    const root: ParentNode = dialogs.at(-1) ?? document;
    const failures: string[] = [];
    const intersect = (a: HitBox, b: HitBox) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

    const isInlineSentenceLink = (el: Element) => {
        const block = el.closest("article :is(p, li, td, th)");
        if (!block || !el.matches("a[href], [data-inspect-id]")) return false;
        const copy = block.cloneNode(true) as Element;
        copy.querySelectorAll("a[href], [data-inspect-id], ul, ol").forEach((node) => node.remove());
        return /[\p{L}\p{N}]/u.test(copy.textContent ?? "");
      };
    const items = [...root.querySelectorAll<HTMLElement>(selector)].flatMap((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.getAttribute("href") === "#content" ||
          !el.checkVisibility({ checkVisibilityCSS: true })) return [];
      const name = (el.getAttribute("aria-label") || el.innerText || el.tagName).trim().replace(/\s+/g, " ").slice(0, 55);
      const kind = el.getAttribute("data-hit-area");
      let area: HitBox = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      if (kind === "before" || kind === "after" || kind === "result") {
        const ps = getComputedStyle(el, kind === "before" ? "::before" : "::after");
        const container = kind === "result" ? el.closest("tr")! : el;
        const c = container.getBoundingClientRect();
        const cs = getComputedStyle(container);
        const left = c.left + (parseFloat(cs.borderLeftWidth) || 0) + parseFloat(ps.left);
        const top = c.top + (parseFloat(cs.borderTopWidth) || 0) + parseFloat(ps.top);
        const matrix = ps.transform === "none" ? new DOMMatrix() : new DOMMatrix(ps.transform);
        // The control itself also receives taps on its visible border.
        area = {
          left: Math.min(r.left, left + matrix.m41),
          top: Math.min(r.top, top + matrix.m42),
          right: Math.max(r.right, left + matrix.m41 + parseFloat(ps.width)),
          bottom: Math.max(r.bottom, top + matrix.m42 + parseFloat(ps.height)),
        };
      } else if (kind === "none") {
        const offsets = (el.getAttribute("data-hit-offsets") ?? "").split(",").map(Number);
        if (offsets.length !== 4 || offsets.some((n) => !Number.isFinite(n))) {
          failures.push(name + ": missing hit-area offsets");
        } else {
          area = {
            left: r.left + offsets[0],
            top: r.top + offsets[1],
            right: r.right + offsets[2],
            bottom: r.bottom + offsets[3],
          };
        }
      } else {
        failures.push(name + ": missing hit area");
      }

      const clip: HitBox = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
      let group: Element | null = null;
      const chain: Element[] = [];
      for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        chain.unshift(parent);
      }
      for (const parent of chain) {
        const cs = getComputedStyle(parent);
        const p = parent.getBoundingClientRect();
        if (!parent.matches(".tui-table td")) {
          const clipX = ["auto", "scroll", "hidden", "clip"].includes(cs.overflowX);
          const clipY = ["auto", "scroll", "hidden", "clip"].includes(cs.overflowY);
          if (clipX) {
            clip.left = Math.max(clip.left, p.left + parent.clientLeft);
            clip.right = Math.min(clip.right, p.left + parent.clientLeft + parent.clientWidth);
          }
          if (clipY) {
            clip.top = Math.max(clip.top, p.top + parent.clientTop);
            clip.bottom = Math.min(clip.bottom, p.top + parent.clientTop + parent.clientHeight);
          }
          if (clipX || clipY) group = parent;
        }
        if (cs.position === "fixed" || cs.position === "sticky") group = parent;
        if (cs.position === "fixed" && parent instanceof HTMLDialogElement) {
          Object.assign(clip, { left: p.left, top: p.top, right: p.right, bottom: p.bottom });
        }
      }
      const clipped = (box: HitBox): HitBox => ({
        left: Math.max(box.left, clip.left),
        top: Math.max(box.top, clip.top),
        right: Math.min(box.right, clip.right),
        bottom: Math.min(box.bottom, clip.bottom),
      });

      const source = el.matches("a[data-result]") ? el.closest("tr")!.getBoundingClientRect() : r;
      const w = Math.max(44, source.width);
      const h = Math.max(44, source.height);
      const desired = {
        left: source.left + (source.width - w) / 2,
        top: source.top + (source.height - h) / 2,
        right: source.right - (source.width - w) / 2,
        bottom: source.bottom - (source.height - h) / 2,
      };
      return [{ name, area, desired, visible: clipped(area), clippedDesired: clipped(desired), group, inline: isInlineSentenceLink(el) }];
    });

    let overlaps = 0;
    const dense = new Set<number>();
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const same = a.group === b.group;
        const overlapsHere = same ? intersect(a.area, b.area) : intersect(a.visible, b.visible);
        if (overlapsHere) {
          overlaps++;
          if (overlaps <= 20) failures.push("overlap: " + a.name + " / " + b.name);
        }
        const xBox = same ? a.desired : a.clippedDesired;
        const yBox = same ? b.desired : b.clippedDesired;
        const x = Math.min(xBox.right, yBox.right) - Math.max(xBox.left, yBox.left);
        const y = Math.min(xBox.bottom, yBox.bottom) - Math.max(xBox.top, yBox.top);
        if (x > 0.1 && y > 0.1) {
          dense.add(i);
          dense.add(j);
        }
      }
    }
    items.forEach((item, index) => {
      // Inline sentence links are exempt from minimum sizes, but still checked for overlap above.
      if (item.inline) return;
      const minimum = dense.has(index) ? 24 : 44;
      const width = item.area.right - item.area.left;
      const height = item.area.bottom - item.area.top;
      if (width < minimum - 0.05 || height < minimum - 0.05) {
        failures.push(
          item.name + ": " + width.toFixed(2) + "×" + height.toFixed(2) +
          " (minimum " + minimum + ")",
        );
      }
    });
    return { count: items.length, failures };
  });
  expect(result.count, label).toBeGreaterThan(0);
  expect(result.failures, label).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), label + " axe target-size").toEqual([]);
}

for (const [width, height] of [[390, 844], [768, 1024]] as const) {
  test.describe("R3-01 separate hit areas at " + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test("R3-01: hit areas do not overlap and retain their required sizes", async ({ page }) => {
      for (const route of ["/battle/setup", "/rules?mode=browse", "/rules/V2-015", "/roster"]) {
        await page.goto(route);
        await ready(page);
        await checkSeparateHitAreas(page, route + " at " + width);
      }
      await startBattle(page);
      await checkSeparateHitAreas(page, "tracker at " + width);
      await wipeBoth(page);
      await page.locator(".battle-over button").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.locator("dialog details").evaluateAll((nodes) =>
        nodes.forEach((node) => { (node as HTMLDetailsElement).open = true; }),
      );
      await checkSeparateHitAreas(page, "report at " + width);
    });
  });
}

for (const [name, trigger] of [
  ["setup", /SETUP TEST BATTLE/],
  ["round reader", /how a round works/],
  ["feedback", /LOG TEST FEEDBACK/],
] as const) {
  for (const close of ["Escape", "close button"] as const) {
    test("R3-02: one Back leaves Testing after closing " + name + " with " + close, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await ready(page);
      await page.getByRole("link", { name: /Testing/ }).first().click();
      await expect(page).toHaveURL(/\/testing$/);
      await page.getByRole("button", { name: trigger }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect.poll(() => page.evaluate(() => Boolean(window.history.state?.settlementsDialog))).toBe(true);
      if (close === "Escape") await page.keyboard.press("Escape");
      else await dialog.getByRole("button", { name: /close/i }).first().click();
      await expect(dialog).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => Boolean(window.history.state?.settlementsDialog))).toBe(false);
      await expect(page).toHaveURL(/\/testing$/);
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
    });
  }
}

test("R3-02: Back with an open dialog, switching dialogs and links from dialogs still work", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("link", { name: /Testing/ }).first().click();
  await expect(page).toHaveURL(/\/testing$/);
  await page.getByRole("button", { name: "[→ how a round works]", exact: true }).click();
  await page.getByRole("dialog").getByText(/need table setup/).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("SETUP TEST BATTLE");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/testing$/);

  await page.getByRole("button", { name: /SETUP TEST BATTLE/ }).first().click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("SETUP TEST BATTLE");
  await page.getByRole("dialog").getByRole("link", { name: "[open full guide ↗]" }).click();
  await expect(page).toHaveURL(/\/rules\?mode=learn/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/testing$/);
});

for (const tied of [false, true]) {
  test("R3-03: desktop crew lists are fully visible when both crews are wiped, " + (tied ? "draw" : "VP winner"), async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startBattle(page);
    for (const crew of ["red", "blue"]) {
      const rows = page.locator('.crew[data-crew="' + crew + '"] tbody tr[data-selected]');
      for (const row of await rows.all()) {
        const state = row.locator("button[data-state]");
        await state.click();
        await state.click();
        await expect(state).toHaveAttribute("data-state", "DOWN");
      }
    }
    if (tied) await wipeBoth(page, true);

    for (const guide of ["open", "closed"] as const) {
      if (guide === "closed") await page.getByRole("button", { name: /hide guide/ }).click();
      for (const crew of ["red", "blue"]) {
        const pane = page.locator('.crew[data-crew="' + crew + '"]');
        await pane.locator("tbody tr[data-selected]").last().locator("button[data-fighter]").click();
        const clipped = await pane.evaluate((el) => {
          const body = el.querySelector<HTMLElement>(":scope > .tui-pane-body")!;
          const outer = body.getBoundingClientRect();
          const problems: string[] = [];
          if (body.scrollHeight > body.clientHeight + 1) problems.push("crew list scrolls: " + body.scrollHeight + " > " + body.clientHeight);
          for (const button of body.querySelectorAll<HTMLElement>("button")) {
            if (!button.checkVisibility()) continue;
            const r = button.getBoundingClientRect();
            if (r.top < outer.top - 0.5 || r.bottom > outer.bottom + 0.5 ||
                r.left < outer.left - 0.5 || r.right > outer.right + 0.5) {
              problems.push(button.getAttribute("aria-label") || button.innerText);
            }
          }
          return problems;
        });
        expect(clipped, crew + ", guide " + guide).toEqual([]);
        await expect(pane.locator("tbody tr[data-selected]")).toHaveCount(6);
      }
      const { violations } = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => n.target.join(" "))), "guide " + guide).toEqual([]);
    }

    // Every fighter remains correctable after the battle ends.
    for (const crew of ["red", "blue"]) {
      const rows = page.locator('.crew[data-crew="' + crew + '"] tbody tr[data-selected]');
      for (const row of await rows.all()) {
        const stress = row.getByRole("button", { name: /Increase .* stress/ }).first();
        await stress.click();
        await expect(row.locator('[aria-label$=" stress"] .tui-num')).toHaveText("1/5");
      }
    }
  });
}
