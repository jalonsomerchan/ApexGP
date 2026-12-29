import type { Car, Race } from "./engine";
import { clamp } from "./tracks";
import { signed } from "./rules";
export function drive(r: Race, c: Car) {
  const n = r.track.length,
    s = signed(c.d, n),
    [pace, steady, , wet] = c.skill;
  const error = (Math.sin(r.time * 0.8 + c.id) * (100 - steady)) / 18;
  let lane = clamp(r.track.at(c.d + 18).k * 220, -4, 4) + error;
  let target = 95;
  for (let i = 0; i < 145; i += 8) {
    const k = Math.abs(r.track.at(c.d + i).k);
    target = Math.min(target, Math.sqrt((19 * c.grip) / (k + 0.0002) + 35 * i));
  }
  target *=
    0.73 + 0.085 * r.cfg.ai + (pace - 85) / 300 + (r.rain * (wet - 95)) / 180;
  for (const o of r.cars) {
    if (o === c || o.pit || o.finish) continue;
    const gap = signed(o.d - c.d, n);
    if (gap > 0 && gap < 32 && c.v >= o.v - 2) {
      lane = o.l > 0 ? -5 : 5;
      if (gap < 10 && Math.abs(c.l - o.l) < 3)
        target = Math.min(target, o.v * 0.9);
    } else if (gap < -7 && gap > -19 && o.v > c.v) lane = clamp(o.l, -3, 3);
  }
  for (const o of r.cars) {
    if (o === c || o.pit || o.finish) continue;
    const gap = signed(o.d - c.d, n);
    if (Math.abs(gap) < 8 && Math.abs(o.l - c.l) < 4.4) {
      const side = c.l > o.l ? 1 : -1;
      lane = clamp(o.l + side * 4.2, -6.5, 6.5);
      if (gap > 0 && Math.abs(o.l - c.l) < 3.2)
        target = Math.min(target, o.v * 0.75);
    }
  }
  if (
    c.times.length + 1 < r.laps &&
    c.d > 250 &&
    s < 0 &&
    s > -350 &&
    (c.fuel < 5 ||
      c.wear > 0.62 ||
      c.damage > 0.45 ||
      r.rain > 0.36 != c.setup.tyre >= 3 ||
      (r.rain > 0.75 && c.setup.tyre === 3))
  ) {
    c.request = true;
    c.setup.next =
      r.rain > 0.66
        ? 4
        : r.rain > 0.32
          ? 3
          : n * (r.laps - c.d / n) > 12000
            ? 2
            : 1;
  }
  if (c.request && s < 0 && s > -260) {
    lane = 6;
    target = Math.min(target, 27);
  }
  if (c.d < 85) lane = c.slot % 2 ? 3 : -3;
  return {
    power: target > c.v ? 1 : target < c.v - 2 ? -1 : 0,
    turn: clamp((lane - c.l) * 0.35, -1, 1),
    limit: c.pit,
  };
}
