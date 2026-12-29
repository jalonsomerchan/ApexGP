import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { Race, physics, car } from "./engine";
import { initial, data } from "./save";
import { base } from "./cars";
import { tracks } from "./tracks";
import { drive } from "./ai";
import { score, season } from "./championship";
import { crossing, rank } from "./rules";
const gas = { power: 1, turn: 0, limit: false };
test("consumo, desgaste, aceleración y frenada", () => {
  const c = car(0, 0, base);
  for (let i = 0; i < 600; i++) physics(c, gas, 0, 0, 30, 1 / 60);
  expect(c.v).toBeGreaterThan(50);
  expect(c.wear).toBeGreaterThan(0);
  expect(c.fuel).toBeLessThan(35);
  const v = c.v;
  physics(c, { ...gas, power: -1 }, 0, 0, 30, 0.1);
  expect(c.v).toBeLessThan(v);
});
test("salida, sectores y vuelta", () => {
  expect(crossing(-1, 0, 500)).toBe(true);
  const r = new Race(initial(), 1);
  r.time = 0;
  r.me.d = -0.001;
  r.me.v = 30;
  r.step(0.01, gas);
  expect(r.me.times).toHaveLength(0);
  r.me.d = r.track.length - 0.01;
  r.time = 75;
  r.step(0.01, gas);
  expect(r.me.times[0]).toBeCloseTo(75);
});
test("carril y sanción", () => {
  const r = new Race(initial(), 1),
    c = r.me;
  r.time = 0;
  c.request = true;
  c.d = r.track.length - 170;
  c.v = 60;
  c.l = 6;
  for (let i = 0; i < 250; i++) r.step(0.016, gas);
  expect(c.pit).toBe(true);
  expect(c.penalty).toBe(5);
  expect(c.service).toBeGreaterThan(0);
  for (let i = 0; i < 1800; i++) r.step(0.016, { ...gas, limit: true });
  expect(c.pit).toBe(false);
  expect(c.stints).toEqual([1, 0]);
});
test("clasificación y puntos", () => {
  const r = new Race(initial(), 2);
  r.me.best = 30;
  expect(r.grid).toBe(1);
  expect(
    rank([
      { finish: 0, d: 50 },
      { finish: 8, d: 6 },
    ])[0].finish,
  ).toBe(8);
  const s = season();
  score(s, [1, 0]);
  expect(s.scores.slice(0, 2)).toEqual([18, 25]);
});
test("guardar y recuperar", async () => {
  const s = initial();
  s.team.name = "Test";
  await data.put(s, "test");
  expect(await data.get("test")).toEqual(s);
});
test.each(tracks)("IA completa $name", (t) => {
  const r = new Race({ ...initial(), track: t.id, rivals: 1, laps: 1 }, 0);
  for (let i = 0; i < 12000 && !r.done; i++) r.step(1 / 30, drive(r, r.me));
  expect(r.done).toBe(true);
  expect(r.me.sectors.every((x) => x > 0)).toBe(true);
  expect(r.me.damage).toBeLessThan(0.95);
});
test("parrilla completa con lluvia dinámica", () => {
  const r = new Race({ ...initial(), weather: 3, laps: 3 }, 3);
  let yellow = 0;
  for (let i = 0; i < 18000 && !r.done; i++) {
    r.step(1 / 30, drive(r, r.me));
    if (r.yellow || r.safe) yellow++;
  }
  expect(yellow / 30).toBeLessThan(r.time * 0.4);
  expect(r.cars.some((c) => c.stops.length)).toBe(true);
  expect(r.done).toBe(true);
});
test("recuperar el coche desde la hierba", () => {
  const c = car(0, 0, base);
  c.l = 11;
  for (let i = 0; i < 60; i++)
    physics(c, { ...gas, turn: -1 }, 0, 0, 30, 1 / 60);
  expect(c.l).toBeLessThan(9);
  expect(c.invalid).toBe(true);
});
test("un neumático de lluvia mejora el agarre en tormenta", () => {
  const cars = [car(0, 0, base), car(0, 0, { ...base, tyre: 4 })];
  cars.forEach((c) => physics(c, gas, 0, 0.92, 18, 1 / 60));
  expect(cars[1].grip).toBeGreaterThan(cars[0].grip);
});
test("temporada de veinte carreras y suma de constructores", () => {
  const s = season();
  for (const _ of tracks) score(s, driversById());
  expect(s.round).toBe(20);
  expect(s.scores[0] + s.scores[1]).toBe(860);
  function driversById() {
    return Array.from({ length: 20 }, (_, i) => i);
  }
});
test("clasificar con coche propio y aplicar última plaza", () => {
  const s = initial();
  s.team.pair = [12, 15];
  s.team.levels[0] = 2;
  const q = new Race(s, 4, undefined, true);
  expect(q.cars).toHaveLength(1);
  expect(q.me.driver).toBe(12);
  s.team.grid = q.grid;
  const race = new Race(s, 4);
  expect(race.me.slot).toBe(19);
  expect(race.me.levels[0]).toBe(2);
});
