import type {
  BirdRope,
  BrassGate,
  BrassValve,
  ClockworkDecoy,
  FoxyState,
  GearBridge,
  HamsyState,
  PressurePlate,
  Rect,
} from "../types.js";

/**
 * Self-contained configuration & activation component for role-locked Copper Plates,
 * Brass Gear Bridges, Brass Portcullis Gates, and unlocked Bird-Ropes.
 */
export const MECHANISM_CONFIG = {
  bridgeAnimSpeed: 7,
  gateAnimSpeed: 7,
  plateSensorPadTop: 8,
  plateSensorPadBottom: 2,
} as const;

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function stepMechanisms(
  foxy: FoxyState,
  hamsy: HamsyState,
  decoy: ClockworkDecoy | null,
  valves: BrassValve[],
  plates: PressurePlate[],
  bridges: GearBridge[],
  gates: BrassGate[],
  birdRopes: BirdRope[],
  dt: number,
): void {
  for (const p of plates) {
    const sensor: Rect = {
      x: p.x,
      y: p.y - MECHANISM_CONFIG.plateSensorPadTop,
      w: p.w,
      h:
        p.h +
        MECHANISM_CONFIG.plateSensorPadTop +
        MECHANISM_CONFIG.plateSensorPadBottom,
    };
    const fOn = overlaps(foxy, sensor);
    const hOn = overlaps(hamsy, sensor);
    const dOn = decoy
      ? overlaps({ x: decoy.x, y: decoy.y, w: 16, h: 18 }, sensor)
      : false;

    if (p.weightRule === "hamsy") p.pressed = hOn;
    else if (p.weightRule === "foxy") p.pressed = fOn || dOn;
    else p.pressed = fOn || hOn || dOn;
  }

  const isOn = (id: string): boolean => {
    const v = valves.find((x) => x.id === id);
    if (v) return v.activated;
    const p = plates.find((x) => x.id === id);
    if (p) return p.pressed;
    return false;
  };

  for (const b of bridges) {
    const triggered = b.controlledBy.length > 0 && b.controlledBy.some(isOn);
    b.extended = b.defaultExtended || triggered;
    const target = b.extended ? 1 : 0;
    b.progress +=
      (target - b.progress) * Math.min(1, dt * MECHANISM_CONFIG.bridgeAnimSpeed);
  }

  for (const g of gates) {
    if (g.controlledBy.length > 0) {
      const ok = g.requireAll
        ? g.controlledBy.every(isOn)
        : g.controlledBy.some(isOn);
      g.open = ok;
    }
    const target = g.open ? 1 : 0;
    g.openProgress +=
      (target - g.openProgress) * Math.min(1, dt * MECHANISM_CONFIG.gateAnimSpeed);
  }

  for (const r of birdRopes) {
    if (r.unlockedBy && r.unlockedBy.length > 0) {
      r.unlocked = r.unlockedBy.some(isOn);
    }
  }
}
