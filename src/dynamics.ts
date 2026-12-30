import { clamp } from "./tracks";
import type { Car } from "./engine";

// The same physical limits are used by every driver, including the player.
export function brakingCapacity(c: Car, curvature: number) {
  const load = (Math.abs(curvature) * c.v * c.v) / Math.max(1, 21 * c.grip);
  const lateralReserve = Math.sqrt(1 - Math.min(0.9, load * 0.72) ** 2);
  return (32 + c.levels[2] * 1.8) * c.grip * Math.max(0.48, lateralReserve);
}
export function braking(c: Car, pedal: number, curvature: number) {
  const pressure = clamp(-pedal);
  const balance = 1 - Math.abs(c.setup.bias - 55) * 0.003;
  const demand = pressure * (36 + c.levels[2] * 1.8);
  const capacity = brakingCapacity(c, curvature) * balance;
  // Heavy braking/steering consumes grip. Lock-up has diminishing returns.
  const lock = clamp(((demand - capacity) / Math.max(1, capacity)) * 0.85);
  const force = Math.min(demand, capacity) * (1 - 0.14 * lock);
  return { force, lock };
}
export function steeringAuthority(c: Car) {
  return (10 + c.setup.spring * 0.045 + c.levels[4] * 0.45) * c.grip;
}
export function cornerForces(c: Car, k: number) {
  const drift = k * c.v * c.v;
  const excess = Math.sign(drift) * Math.max(0, Math.abs(drift) - 20 * c.grip);
  return {
    drift,
    excess,
    compensation: clamp(excess * 0.42, -25, 25) + drift * 0.07,
  };
}
