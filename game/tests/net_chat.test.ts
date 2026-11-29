import { describe, expect, it } from "vitest";
import { createLevelState } from "../src/engine.js";
import {
  applySnapshotDelta,
  extractSnapshotDelta,
  inputsEqual,
} from "../src/net.js";
import { emptyInput } from "../src/types.js";
import { MAX_CHAT_LEN, sanitizeChatText } from "../worker/chat_utils.js";

describe("Milestone C — Netcode Delta Trim & Chat Sanitization", () => {
  it("extractSnapshotDelta omits static platforms/hints/banter and applySnapshotDelta restores them", () => {
    const state = createLevelState(0);
    const delta = extractSnapshotDelta(state);

    expect("platforms" in delta).toBe(false);
    expect("hints" in delta).toBe(false);
    expect("banter" in delta).toBe(false);

    const mutatedDelta = {
      ...delta,
      elapsedSec: 12.5,
      totalSunseeds: 4,
      foxy: { ...delta.foxy, x: 420 },
    };
    const merged = applySnapshotDelta(state, mutatedDelta);

    expect(merged.elapsedSec).toBe(12.5);
    expect(merged.totalSunseeds).toBe(4);
    expect(merged.foxy.x).toBe(420);
    expect(merged.platforms).toBe(state.platforms);
    expect(merged.hints).toBe(state.hints);
    expect(merged.banter).toBe(state.banter);
  });

  it("inputsEqual accurately detects input changes for Guest delta sending", () => {
    const a = emptyInput();
    const b = emptyInput();
    expect(inputsEqual(a, b)).toBe(true);
    expect(inputsEqual(a, { ...b, jump: true })).toBe(false);
    expect(inputsEqual(a, { ...b, ability2: true })).toBe(false);
  });

  it("sanitizeChatText strips control characters, trims, and enforces 140-char cap", () => {
    expect(sanitizeChatText(null)).toBeNull();
    expect(sanitizeChatText("   \n\t\r  ")).toBeNull();
    expect(sanitizeChatText("  hello\u0007\nworld  ")).toBe("hello world");

    const overlong = "a".repeat(200);
    const cleaned = sanitizeChatText(overlong);
    expect(cleaned).not.toBeNull();
    expect(cleaned!.length).toBe(MAX_CHAT_LEN);
  });
});
