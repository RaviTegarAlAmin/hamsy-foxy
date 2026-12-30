import { describe, expect, it } from "vitest";
import {
  clampStickOffset,
  getTouchLabels,
  resolveStickDirection,
} from "../src/touch.js";

describe("Touch virtual joystick geometry", () => {
  it("keeps small drags unmodified and clamps long diagonals onto the base radius", () => {
    const inner = clampStickOffset(10, -12, 40);
    expect(inner).toEqual({ x: 10, y: -12, distance: Math.hypot(10, -12) });

    const outer = clampStickOffset(300, 400, 30);
    expect(outer.distance).toBeCloseTo(30, 6);
    expect(Math.hypot(outer.x, outer.y)).toBeCloseTo(30, 6);
    expect(outer.x).toBeCloseTo(18, 6);
    expect(outer.y).toBeCloseTo(24, 6);
  });

  it("activates left/right only beyond the horizontal deadzone", () => {
    expect(resolveStickDirection(-8, 8)).toBeNull();
    expect(resolveStickDirection(8, 8)).toBeNull();
    expect(resolveStickDirection(-8.5, 8)).toBe("left");
    expect(resolveStickDirection(8.5, 8)).toBe("right");
    // Pure vertical drags must not steer horizontally.
    expect(resolveStickDirection(0, 8)).toBeNull();
  });
});

describe("getTouchLabels ability gating", () => {
  it("returns null for unavailable tools so their radial buttons hide", () => {
    expect(getTouchLabels("foxy", { foxy: ["dash"], hamsy: [] })).toEqual({
      ability1: "DASH",
      ability2: null,
      ability3: null,
    });
    expect(getTouchLabels("hamsy", { foxy: [], hamsy: ["roll", "jetpack"] })).toEqual({
      ability1: "ROLL",
      ability2: "JET",
      ability3: null,
    });
  });
});
