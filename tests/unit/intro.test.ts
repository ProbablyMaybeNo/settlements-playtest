import { expect, it } from "vitest";
import { intro } from "../../src/data/intro";

it("preserves the five pillars and battle flow in packet order", () => {
  expect(JSON.stringify(intro)).not.toMatch(/placeholder/i);
  expect(intro.pillars.map(([title]) => title)).toEqual([
    "The battlefield is the weapon.",
    "Combat is brutal and consequential.",
    "Civilians, not superheroes.",
    "Scars tell the story.",
    "Simple rules, complex outcomes.",
  ]);
  expect(intro.flow.map(([title]) => title)).toEqual([
    "Set up",
    "Initiative",
    "Activate",
    "React",
    "End phase",
  ]);
  expect(intro.flow[4][1]).toContain("Repeat for six rounds.");
});
