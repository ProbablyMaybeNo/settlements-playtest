import { expect, it } from "vitest";
import { intro } from "../../src/data/intro";

it("keeps the five pillars and the six-round scenario in the compact overview", () => {
  expect(intro.pillars).toHaveLength(5);
  expect(intro.flow.map(([title]) => title)).toEqual([
    "set up",
    "initiative",
    "activate",
    "end phase",
    "win",
  ]);
  expect(intro.flow[4][1]).toContain("rnd 6");
  expect(intro.session[3][1]).toContain("Lights at the Gate");
});
