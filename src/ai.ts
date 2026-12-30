import type { Car, Race } from "./engine";
import { clamp } from "./tracks";
import { signed } from "./rules";
import { brakingCapacity, cornerForces, steeringAuthority } from "./dynamics";

// Difficulty changes planning/reaction, not the opponents' engine or grip.
export function drive(r: Race, c: Car) {
  const n = r.track.length,
    s = signed(c.d, n),
    [pace, steady, , wet] = c.skill,
    level = Math.round(clamp(r.cfg.ai, 0, 2));
  const bravery =
    [0.83, 0.94, 1][level] *
    (1 + (pace - 85) / 300 + (r.rain * (wet - 85)) / 500);
  const look = Math.max(130, Math.min(280, c.v * 3.2));
  const reaction = c.v * [0.48, 0.23, 0.12][level];
  const kNow = r.track.at(c.d).k;
  const kAhead = r.track.at(c.d + Math.max(14, c.v * 0.45)).k;
  // Outside on approach, inside at the apex, return to the center on exit.
  const error =
    (Math.sin(r.time * 0.8 + c.id) * (100 - steady)) / [22, 38, 65][level];
  let lane = clamp(kNow * 240 - kAhead * 105, -4.8, 4.8) + error;
  let target = [79, 91, 104][level];
  const decel = brakingCapacity(c, kNow) * [0.67, 0.78, 0.86][level];
  for (let i = 0; i <= look; i += 5) {
    const k = Math.abs(r.track.at(c.d + i).k);
    const apex =
      Math.sqrt((19.5 * Math.max(0.25, c.grip)) / (k + 0.00015)) * bravery;
    target = Math.min(
      target,
      Math.sqrt(apex * apex + 2 * decel * Math.max(0, i - reaction)),
    );
  }
  const traffic = r.cars
    .filter((o) => o !== c && !o.pit && !o.finish)
    .map((o) => ({ o, gap: signed(o.d - c.d, n) }));
  const front = traffic
    .filter(({ o, gap }) => gap > 0 && gap < 52 && Math.abs(c.l - o.l) < 3.8)
    .sort((a, b) => a.gap - b.gap)[0];
  if (front && c.v >= front.o.v - 1) {
    // Select the available side rather than all rivals blindly choosing the same side.
    const options = [-5.7, 5.7].filter((v) => Math.abs(v - front.o.l) > 3.6);
    const score = (v: number) =>
      traffic.reduce(
        (penalty, { o, gap }) =>
          penalty +
          (Math.abs(gap) < 20 && Math.abs(v - o.l) < 3.8
            ? (21 - Math.abs(gap)) * 0.6
            : 0),
        Math.abs(v - c.l) * 0.3 + Math.abs(v - lane) * 0.15,
      );
    if (options.length) lane = options.sort((a, b) => score(a) - score(b))[0];
    // Brake only as much as needed to avoid the car in front until the pass is clear.
    if (front.gap < 22 && Math.abs(c.l - front.o.l) < 3.4) {
      target = Math.min(
        target,
        Math.max(0, front.o.v + Math.max(-7, (front.gap - 9) * 0.6)),
      );
    }
  }
  for (const { o, gap } of traffic) {
    if (Math.abs(gap) < 9 && Math.abs(o.l - c.l) < 4.2) {
      const side = c.l > o.l ? 1 : c.l < o.l ? -1 : c.id > o.id ? 1 : -1;
      lane = clamp(o.l + side * 4.1, -6.5, 6.5);
      if (gap > 0 && Math.abs(o.l - c.l) < 3.1)
        target = Math.min(target, Math.max(0, o.v - 3));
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
      r.rain > 0.36 !== c.setup.tyre >= 3 ||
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
    target = Math.min(target, 25 + Math.max(0, -s - 185) * 0.25);
  }
  if (c.d < 85) lane = c.slot % 2 ? 3 : -3;
  if (Math.abs(c.l) > 7.3) {
    lane = 0;
    target = Math.min(target, 35);
  }
  const { compensation } = cornerForces(c, kNow);
  const wantedSide = clamp(
    (lane - c.l) * [1.2, 1.65, 2.1][level] - c.side * 0.24,
    -10,
    10,
  );
  return {
    power: clamp((target - c.v) / (target >= c.v ? 3 : 7), -1, 1),
    turn: clamp(
      (wantedSide + compensation) / Math.max(1, steeringAuthority(c)),
      -1,
      1,
    ),
    limit: c.pit,
  };
}
