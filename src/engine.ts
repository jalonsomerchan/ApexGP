import { colors, base, type Setup } from "./cars";
import { drivers } from "./drivers";
import { clamp, tracks, mod } from "./tracks";
import { crossing, rank, signed, pitOffset } from "./rules";
import { drive } from "./ai";
import { braking, cornerForces, steeringAuthority } from "./dynamics";
import { SkidMarks } from "./skids";
import type { Save, RecordLap } from "./save";
export type Control = { power: number; turn: number; limit: boolean };
export function car(
  id: number,
  slot: number,
  setup: Setup,
  driver = id,
  levels = [0, 0, 0, 0, 0],
) {
  return {
    id,
    slot,
    driver,
    skill: drivers[driver].s,
    name: drivers[driver].name,
    color: colors[id >> 1],
    accent: "#fff",
    levels,
    setup: { ...setup },
    d: -6 - slot * 7,
    l: slot % 2 ? 3 : -3,
    v: 0,
    side: 0,
    skid: 0,
    grip: 1,
    fuel: setup.fuel,
    wear: 0,
    damage: 0,
    slip: false,
    request: false,
    pit: false,
    serviced: false,
    service: 0,
    entry: 0,
    penalty: 0,
    finish: 0,
    hit: 0,
    started: false,
    invalid: false,
    start: 0,
    sector: 0,
    sectors: [0, 0, 0],
    times: [] as number[],
    stints: [setup.tyre],
    stops: [] as number[],
    best: Infinity,
  };
}
export type Car = ReturnType<typeof car>;
export function physics(
  c: Car,
  u: Control,
  k: number,
  rain: number,
  temp: number,
  dt: number,
) {
  const { wing, bias, spring, gear, tyre } = c.setup,
    [motor, aero, , reliable, chassis] = c.levels;
  const off = Math.abs(c.l) > 9 && !c.pit;
  const mismatch = Math.abs(rain - [0, 0, 0, 0.47, 0.95][tyre]);
  c.grip =
    (1 + rain * (c.skill[3] - 85) * 0.003 + (c.skill[1] - 85) * 0.0008) *
    [1.11, 1, 0.94, 0.96, 0.93][tyre] *
    clamp(1 - mismatch * 0.76, 0.32) *
    (1 - 0.48 * c.wear) *
    (1 - 0.24 * c.damage) *
    (0.84 +
      wing * 0.003 +
      aero * 0.035 +
      chassis * 0.025 +
      (spring - 50) * (0.001 - rain * 0.003) -
      c.fuel * 0.001 -
      Math.abs(temp - 28) * 0.003);
  const top =
    (82 +
      (c.skill[0] - 85) * 0.12 +
      gear * 0.15 -
      wing * 0.13 +
      motor * 3 +
      ((c.id >> 1) % 3) * 1.6) *
      (1 - c.damage * 0.38) +
    (c.slip ? 6 : 0);
  const accel =
    (15 - gear * 0.06 + motor * 0.65 - c.fuel * 0.025) * (c.slip ? 1.18 : 1);
  const { drift, excess, compensation } = cornerForces(c, k);
  const brakingState = braking(c, u.power, k);
  c.side +=
    (clamp(u.turn, -1, 1) *
      steeringAuthority(c) *
      (1 - 0.2 * brakingState.lock) -
      compensation -
      c.side) *
    Math.min(1, dt * 7);
  if (!c.pit) c.l += c.side * dt * clamp(c.v / 10);
  const dv =
    u.power >= 0
      ? u.power * accel * (1 - 0.65 * clamp(c.v / top)) - (u.power ? 0 : 4)
      : -brakingState.force;
  c.skid =
    !c.pit && !off && c.v > 10
      ? clamp(
          (Math.abs(excess) / (20 * Math.max(0.35, c.grip))) * 0.6 +
            Math.max(0, Math.abs(c.side) - 6) / 15 +
            brakingState.lock,
        )
      : 0;
  c.v = clamp(
    c.v + dt * (dv - (off ? Math.min(25, c.v * 0.88) : 0)),
    0,
    Math.max(c.fuel ? top : 14, c.v - dt * 14),
  );
  if (c.pit && u.limit) c.v = Math.min(c.v, 22.2);
  if (off) {
    c.invalid = true;
    c.damage = clamp(c.damage + dt * 0.022 * (1 - reliable * 0.13));
  }
  if (!c.pit && Math.abs(c.l) > 14) {
    c.l = Math.sign(c.l) * 12;
    c.side = 0;
    c.v *= 0.55;
    c.hit = 0.55;
    c.damage = clamp(c.damage + 0.09 * (1 - reliable * 0.13));
  }
  c.fuel = Math.max(
    0,
    c.fuel - c.v * dt * 0.00072 * (1 + 0.18 * Math.max(0, u.power)),
  );
  c.wear = clamp(
    c.wear +
      (c.v *
        dt *
        [1.65, 1, 0.64, 1.15, 1.25][tyre] *
        (1 +
          Math.abs(drift) / 90 +
          spring / 240 +
          Math.abs(temp - 26) / 45 +
          Math.abs(bias - 55) / 65 +
          mismatch * 2 +
          (90 - c.skill[2]) / 75)) /
        38000,
  );
}
export class Race {
  cfg: Save;
  mode: number;
  track;
  cars: Car[] = [];
  me: Car;
  laps: number;
  time = -3.5;
  rain = 0;
  temp = 28;
  yellow = 0;
  safe = 0;
  done = false;
  paused = false;
  trace: number[][] = [];
  skids = new SkidMarks();
  record?: RecordLap;
  newBest = false;
  notice = "";
  until = 0;
  order: Car[] = [];
  qual: number[] = [];
  constructor(cfg: Save, mode: number, record?: RecordLap, qualifying = false) {
    this.cfg = cfg;
    this.mode = qualifying ? 2 : mode;
    this.track = tracks[cfg.track];
    this.record = record;
    this.laps =
      this.mode === 2 ? 3 : mode === 1 || mode === 5 ? Infinity : cfg.laps;
    this.rain = [0, 0.48, 0.92, 0][cfg.weather];
    const t = cfg.team,
      own = mode === 4,
      player = own ? 0 : cfg.car * 2;
    const ids = Array.from({ length: 20 }, (_, i) => i)
      .filter((i) => i !== player)
      .slice(
        0,
        qualifying ? 0 : mode === 3 || own ? 19 : mode === 0 ? cfg.rivals : 0,
      );
    ids.splice(
      Math.min(
        ids.length + 1,
        (own ? t.grid : mode === 3 ? cfg.cup.grid : cfg.grid) ||
          Math.floor(ids.length / 2) + 1,
      ) - 1,
      0,
      player,
    );
    const roster = own
      ? [
          ...t.pair,
          ...drivers.map((_, i) => i).filter((i) => !t.pair.includes(i)),
        ]
      : drivers.map((_, i) => i);
    this.cars = ids.map((id, i) => {
      const c = car(
        id,
        i,
        id === player
          ? cfg.setup
          : {
              ...base,
              tyre: this.rain > 0.7 ? 4 : this.rain ? 3 : id % 3,
              fuel: Math.min(95, cfg.laps * this.track.length * 0.0009 + 2),
            },
        roster[id],
        own && id < 2 ? t.levels : undefined,
      );
      if (own && id < 2) {
        c.color = t.color;
        c.accent = id ? t.second : t.accent;
      }
      return c;
    });
    this.me = this.cars.find((c) => c.id === player)!;
    this.order = [...this.cars];
    this.qual = drivers
      .slice(0, 19)
      .map(
        (d) =>
          this.track.length /
          (37 +
            cfg.ai * 5 +
            d.s[0] * 0.105 -
            this.track.level * 2 -
            this.rain * 11),
      )
      .sort((a, b) => a - b);
  }
  limiter = false;
  toggleLimit() {
    this.limiter = !this.limiter;
  }
  togglePit() {
    if (!this.me.pit) this.me.request = !this.me.request;
  }
  pause() {
    this.paused = !this.paused;
  }
  zoom(n: number) {
    this.cfg.zoom = clamp(this.cfg.zoom + n, 2, 10);
  }
  compound(i: number) {
    this.me.setup.next = i;
  }
  repairs() {
    this.me.setup.repair = !this.me.setup.repair;
  }
  get grid() {
    return 1 + this.qual.filter((t) => t < this.me.best).length;
  }
  say(s: string) {
    this.notice = s;
    this.until = this.time + 4;
  }
  step(dt: number, input: Control) {
    if (this.done || this.paused) return;
    this.time += dt;
    if (this.time < 0) return;
    const n = this.track.length;
    this.yellow = Math.max(0, this.yellow - dt);
    this.safe = Math.max(0, this.safe - dt);
    if (this.cfg.weather === 3)
      this.rain = clamp(0.42 - 0.56 * Math.cos(this.time / 31));
    this.temp = 30 + (this.track.id % 8) - this.rain * 16;
    for (const c of this.cars) {
      if (c.finish) {
        this.skids.stop(c.id);
        continue;
      }
      const me = c === this.me,
        s = signed(c.d, n),
        u = me ? input : drive(this, c);
      c.hit = Math.max(0, c.hit - dt);
      if (
        c.setup.stop &&
        c.times.length + 1 === c.setup.stop &&
        c.d > 250 &&
        !c.serviced &&
        !c.pit
      )
        c.request = true;
      if (c.request && c.d > 0 && s >= -185 && s < -136 && c.l > 3 && !c.pit) {
        c.pit = true;
        c.entry = this.time;
        c.penalty = 0;
        c.serviced = false;
        c.invalid = true;
      }
      if (c.pit) {
        c.l = Math.max(s < 0 ? 5 : 0, pitOffset(s));
        if (s > -108 && s < 110 && c.v > 22.3 && !u.limit) {
          c.penalty = 5;
          if (me) this.say("Exceso en boxes · +5 s");
        }
        if (s >= -42 && !c.serviced) {
          if (!c.service)
            c.service = 2.6 + (c.setup.repair ? c.damage * 6 : 0) + c.penalty;
          c.service -= dt;
          c.v = 0;
          c.skid = 0;
          this.skids.stop(c.id);
          if (c.service <= 0) {
            c.service = 0;
            c.serviced = true;
            c.wear = 0;
            c.setup.tyre = c.setup.next;
            c.fuel = Math.max(c.fuel, c.setup.fuel);
            if (c.setup.repair) c.damage = 0;
            c.stints.push(c.setup.tyre);
            c.stops.push(c.times.length + 1);
            c.request = false;
            c.setup.stop = 0;
          }
          continue;
        }
        if (s >= 210) {
          c.pit = false;
          c.serviced = false;
          if (me)
            this.say(
              "Boxes · " +
                (this.time - c.entry).toFixed(1) +
                " s · pérdida estimada +" +
                Math.max(0, this.time - c.entry - 395 / 75).toFixed(1) +
                " s",
            );
        }
      }
      c.slip = this.cars.some(
        (o) =>
          o !== c &&
          !o.finish &&
          !o.pit &&
          o.d > c.d + 5 &&
          o.d < c.d + 38 &&
          Math.abs(o.l - c.l) < 2.5,
      );
      physics(c, u, this.track.at(c.d).k, this.rain, this.temp, dt);
      if (this.safe && !c.pit) {
        const front = this.order[this.order.indexOf(c) - 1];
        c.v = Math.min(
          c.v,
          30,
          front && !front.finish && !front.pit
            ? Math.max(0, (front.d - c.d - 6) / dt)
            : 30,
        );
      } else if (this.yellow) c.v = Math.min(48, c.v);
      const old = c.d;
      c.d += dt * c.v;
      this.skids.sample(this.track, c.id, c.d, c.l, c.side, c.skid);
      if (me && c.started && this.time - c.start > this.trace.length * 0.08)
        this.trace.push([c.d % n, c.l]);
      if (
        c.started &&
        c.sector < 2 &&
        mod(c.d, n) >= ((c.sector + 1) * n) / 3
      ) {
        c.sectors[c.sector] =
          this.time -
          c.start -
          c.sectors.slice(0, c.sector).reduce((a, b) => a + b, 0);
        c.sector++;
      }
      if (crossing(old, c.d, n)) {
        if (c.started) {
          const lap = this.time - c.start;
          c.times.push(lap);
          c.sectors[2] = lap - c.sectors[0] - c.sectors[1];
          if (!c.invalid) {
            c.best = Math.min(c.best, lap);
            if (me && lap < (this.record?.time ?? Infinity)) {
              this.record = { time: lap, trace: this.trace };
              this.newBest = true;
            }
          } else if (me) this.say("Vuelta no válida para récord");
          if (c.times.length >= this.laps) c.finish = this.time;
        }
        c.started = true;
        c.sector = 0;
        c.invalid = c.pit;
        c.start = this.time;
        if (me) this.trace = [];
      }
    }
    for (const a of this.cars)
      for (const b of this.cars) {
        if (
          a.id >= b.id ||
          a.finish ||
          b.finish ||
          a.pit ||
          b.pit ||
          a.hit ||
          b.hit ||
          Math.abs(signed(a.d - b.d, n)) > 5.6 ||
          Math.abs(a.l - b.l) > 2.7
        )
          continue;
        const force = Math.abs(a.v - b.v);
        for (const c of [a, b]) {
          c.hit = 0.75;
          c.damage = clamp(
            c.damage + (0.04 + force * 0.003) * (1 - c.levels[3] * 0.13),
          );
          c.v *= 0.78;
        }
        const sign = a.l > b.l ? 1 : -1;
        a.l += sign * 1.6;
        b.l -= sign * 1.6;
        if (force > 8 || a === this.me || b === this.me) this.yellow = 2.5;
        if (force > 33 && !this.safe) this.safe = 10;
      }
    this.order = rank(this.cars);
    this.done = !!this.me.finish;
  }
}
