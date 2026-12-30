import { expect, test } from "vitest";
import { car, physics, Race } from "./engine";
import { drive } from "./ai";
import { base } from "./cars";
import { initial } from "./save";
import { tracks } from "./tracks";
import { SkidMarks } from "./skids";
const braking = (pedal: number) => ({ power: -pedal, turn: 0, limit: false });

test("la frenada es proporcional y el gatillo parcial no actúa como un freno completo", () => {
  const cars = [0, 0.25, 0.5, 1].map(() => car(0, 0, base));
  cars.forEach((c, i) => {
    c.v = 70;
    physics(c, braking([0, 0.25, 0.5, 1][i]), 0, 0, 30, 0.2);
  });
  expect(cars[0].v).toBeGreaterThan(cars[1].v);
  expect(cars[1].v).toBeGreaterThan(cars[2].v);
  expect(cars[2].v).toBeGreaterThan(cars[3].v);
  expect(cars[3].v).toBeLessThan(65);
  expect(cars[1].skid).toBe(0);
});
test("neumáticos y adherencia limitan el freno y generan derrape por exceso de velocidad", () => {
  const dry = car(0, 0, base),
    wet = car(0, 0, base),
    corner = car(0, 0, base);
  for (const c of [dry, wet, corner]) c.v = 65;
  physics(dry, braking(1), 0, 0, 30, 0.15);
  physics(wet, braking(1), 0, 0.9, 18, 0.15);
  physics(corner, braking(1), 0.015, 0, 30, 0.15);
  expect(dry.v).toBeLessThan(wet.v);
  expect(dry.v).toBeLessThan(corner.v);
  expect(wet.skid).toBeGreaterThan(dry.skid);
  expect(corner.skid).toBeGreaterThan(0.55);
});
test("marcas dobles en metros de circuito, continuidad en meta y memoria acotada", () => {
  const t = tracks[0],
    s = new SkidMarks(5);
  const n = t.length;
  s.sample(t, 0, n - 1, 0, 0, 0.8);
  s.sample(t, 0, n + 1, 0, 0, 0.8);
  expect(s.marks.length).toBe(1);
  const m = s.marks[0];
  expect(Math.hypot(m.to[0].x - m.to[1].x, m.to[0].y - m.to[1].y)).toBeCloseTo(
    2.5,
  );
  expect(
    Math.hypot(m.to[0].x - m.from[0].x, m.to[0].y - m.from[0].y),
  ).toBeLessThan(4);
  s.sample(t, 0, n + 2, 0, 0, 0); // grip recovered: break the line
  s.sample(t, 0, n + 5, 0, 0, 1);
  expect(s.marks.length).toBe(1);
  s.sample(t, 0, n + 7, 9, 0, 1); // off the road
  expect(s.marks.length).toBe(1);
  for (let i = 8; i < 100; i += 2) s.sample(t, 0, n + i, 0, 0, 0.9);
  expect(s.marks).toHaveLength(5);
  expect(new Race(initial(), 1).skids.marks).toHaveLength(0);
});
test("el simulador deja marcas durante una frenada fuerte pero no al circular normalmente", () => {
  const r = new Race(initial(), 1);
  r.time = 0;
  r.me.d = 30;
  r.me.l = 0;
  r.me.v = 75;
  r.rain = 0.8; // neumático de seco sobre asfalto mojado
  for (let i = 0; i < 30; i++) r.step(1 / 60, braking(1));
  expect(r.skids.marks.length).toBeGreaterThan(3);
  const before = r.skids.marks.length;
  r.paused = true;
  r.step(1 / 60, braking(1));
  expect(r.skids.marks).toHaveLength(before);
});

test.each([0, 2, 8, 19])(
  "la IA profesional y élite mejora los tiempos sin salirse de la pista %i",
  (track) => {
    const times = [0, 1, 2].map((ai) => {
      const r = new Race({ ...initial(), track, ai, rivals: 0, laps: 1 }, 0);
      for (let i = 0; i < 18000 && !r.done; i++) r.step(1 / 30, drive(r, r.me));
      expect(r.done).toBe(true);
      expect(r.me.damage).toBeLessThan(0.05);
      expect(r.me.best).toBeLessThan(Infinity);
      return r.me.times[0];
    });
    expect(times[1]).toBeLessThan(times[0] * 0.96);
    expect(times[2]).toBeLessThan(times[1] * 0.98);
  },
);
