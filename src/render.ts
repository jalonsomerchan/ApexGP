import Phaser from "phaser";
import { Howl } from "howler";
import type { Race, Control } from "./engine";
import { clamp } from "./tracks";
import { pitOffset } from "./rules";
type C = CanvasRenderingContext2D;
function box(g: C, color: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function dot(g: C, color: string, x: number, y: number, r: number) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}
export function sprite(g: C, color: string, accent: string) {
  box(g, "#0006", -3, -1.25, 6.6, 3.2);
  box(g, "#161b21", -2.8, -1, 5, 2);
  for (const i of [-1, 1]) {
    box(g, "#111", -2.4, i * 1.25 - 0.42, 1.42, 0.84);
    box(g, "#111", 1.22, i * 1.25 - 0.39, 1.31, 0.78);
    box(g, "#4d5153", -2.22, i * 1.25 - 0.32, 0.17, 0.64);
    box(g, "#4d5153", 1.51, i * 1.25 - 0.3, 0.14, 0.6);
    box(g, color, -1.35, i * 0.76 - 0.28, 2.1, 0.56);
    box(g, accent, -0.89, i * 0.8 - 0.06, 1.45, 0.12);
  }
  box(g, color, -3, -1.32, 0.62, 2.64);
  box(g, "#171922", -2.9, -1.18, 0.27, 2.36);
  box(g, color, 2.55, -1.48, 0.5, 2.96);
  box(g, "#161922", 2.62, -1.38, 0.16, 2.76);
  box(g, color, -2.36, -0.56, 3.6, 1.12);
  box(g, accent, -2.28, -0.105, 5.22, 0.21);
  box(g, color, 1, -0.28, 1.9, 0.56);
  dot(g, "#131724", 0.28, 0, 0.52);
  dot(g, accent, 0.22, 0, 0.32);
  box(g, "#222", 0.32, -0.28, 0.13, 0.56);
}
function atlas(r: Race) {
  const a = document.createElement("canvas");
  a.width = 128 * 21;
  a.height = 80;
  const g = a.getContext("2d")!;
  r.cars.forEach((c) => {
    g.save();
    g.translate(c.id * 128 + 64, 40);
    g.scale(18, 18);
    sprite(g, c.color, c.accent);
    g.restore();
  });
  g.translate(2624, 40);
  dot(g, "#152c2277", 8, 6, 34);
  for (let i = 0; i < 20; i++)
    dot(
      g,
      ["#214634", "#29593d", "#376843", "#49794a"][i % 4],
      Math.sin(i * 7) * 22,
      Math.cos(i * 7) * 22,
      15,
    );
  return a;
}
export function launch(
  el: HTMLElement,
  r: Race,
  controls: () => Control,
  refresh: () => void,
) {
  const sheet = atlas(r),
    particles = Array.from({ length: 80 }, () => ({
      x: 0,
      y: 0,
      t: 0,
      spark: false,
    }));
  let idx = 0,
    last = 0,
    carry = 0,
    closed = false;
  const motor = new Howl({ src: ["/motor.wav"], loop: true, volume: 0 });
  const crash = new Howl({ src: ["/hit.wav"], volume: r.cfg.volume / 150 });
  let hit = 0;
  function paint(g: C, w: number, h: number) {
    const c = r.me,
      T = r.track,
      z =
        r.cfg.zoom *
        (h < 500 ? 0.76 : 1) *
        (1 +
          0.055 * Math.sin((c.d / T.length) * Math.PI * 2 * (3 + (T.id % 4)))),
      p = T.point(c.d, c.l),
      radius = (Math.hypot(w, h) / z) * 0.76 + 65;
    const visible = (q: { x: number; y: number }) =>
      Math.abs(q.x - p.x) < radius && Math.abs(q.y - p.y) < radius;
    const path = T.path
      .map((v, i) => (visible(v) ? i : -1))
      .filter((i) => i >= 0);
    box(g, ["#53774e", "#637f4b", "#717d54", "#ad8857"][T.id % 4], 0, 0, w, h);
    g.save();
    g.translate(w / 2, h * 0.67);
    g.scale(z, z);
    g.rotate(-Math.PI / 2 - T.at(c.d + 6).h);
    g.translate(-p.x, -p.y);
    function local(d: number, l: number, fn: () => void) {
      const q = T.point(d, l);
      g.save();
      g.translate(q.x, q.y);
      g.rotate(q.h);
      fn();
      g.restore();
    }
    for (const i of path) {
      const d = i * 6;
      if (r.cfg.quality && i % 3 === 0) {
        for (const side of [-1, 1])
          local(d, side * 52, () => {
            for (let j = 0; j < 5; j++) {
              const u = Math.sin(i * 37 + j * 18) * 15,
                v = side * (j * 17 + 10 * Math.cos(i * j + 13));
              g.drawImage(sheet, 2560, 0, 128, 80, u - 19, v - 12, 38, 24);
            }
          });
      }
      if (r.cfg.quality && i % 2 === 0)
        for (const side of [-1, 1])
          if (d > 280 && d < T.length - 250)
            local(d, side * (36 + 14 * Math.sin(i * 81)), () =>
              g.drawImage(sheet, 2560, 0, 128, 80, -13, -8, 26, 16),
            );
      if (i % 10 === 0)
        local(d, 0, () => box(g, "#142d2510", -30, -80, 60, 160));
    }
    function road(color: string, width: number, offset = 0) {
      g.beginPath();
      let prev = -2;
      for (const i of path) {
        const v = offset ? T.point(i * 6, offset) : T.path[i];
        if (i === prev + 1) g.lineTo(v.x, v.y);
        else g.moveTo(v.x, v.y);
        prev = i;
        if (i === T.path.length - 1) g.lineTo(T.path[0].x, T.path[0].y);
      }
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineJoin = "round";
      g.stroke();
    }
    road("#202b2a77", 39);
    road("#d0d5ce", 37);
    road("#374542", 36);
    road("#b8aa87", 35);
    if (r.cfg.quality === 2) {
      g.setLineDash([0.18, 0.7]);
      road("#3426101a", 35);
      g.setLineDash([]);
    }
    road("#418275", 26);
    road("#eeeee5", 21);
    g.setLineDash([4, 4]);
    road("#db3a31", 21);
    g.setLineDash([]);
    road("#fff", 18.8);
    road("#353a40", 18);
    road("#40444a", 17);
    road("#3c4045", 12);
    // Draw rubber on the asphalt, below every car. Group paths by opacity;
    // camera culling avoids drawing off-screen portions of the bounded history.
    for (let bucket = 0; bucket < 3; bucket++) {
      g.beginPath();
      for (const mark of r.skids.marks) {
        if (
          Math.min(2, Math.floor(mark.intensity * 3)) !== bucket ||
          !visible(mark.to[0])
        )
          continue;
        for (const wheel of [0, 1] as const) {
          g.moveTo(mark.from[wheel].x, mark.from[wheel].y);
          g.lineTo(mark.to[wheel].x, mark.to[wheel].y);
        }
      }
      g.strokeStyle = ["#13161955", "#10131588", "#101114b0"][bucket];
      g.lineWidth = 0.48 + 0.08 * bucket;
      g.lineCap = "round";
      g.stroke();
    }
    g.lineCap = "butt";
    for (const sector of [1, 2])
      local((T.length * sector) / 3, 0, () => {
        box(g, "#ffffffaa", 0, -9, 0.24, 18);
        box(g, "#171f28", -2, -15, 4, 4);
        g.rotate(Math.PI / 2);
        g.fillStyle = "white";
        g.font = "bold 2px sans-serif";
        g.fillText("S" + sector, -14.5, 0.75);
      });
    for (const i of path) {
      const d = i * 6;
      local(d, 0, () => {
        if (r.cfg.quality === 2)
          for (let j = 0; j < 7; j++)
            box(
              g,
              "#ffffff0d",
              j * 0.83 - 3,
              Math.sin(j * 25 + i) * 8,
              0.22,
              0.11,
            );
        if (Math.abs(T.at(d).k) > 0.004)
          for (const s of [-1, 1]) box(g, "#1114", -3, s * 0.92, 6.2, 0.46);
        if (r.cfg.line)
          box(
            g,
            Math.abs(T.at(d + 45).k) * c.v * c.v > 22
              ? "#ff6655aa"
              : "#81fede78",
            -2,
            clamp(T.at(d + 14).k * 200, -4, 4),
            3,
            0.25,
          );
      });
    }
    if (visible(T.at(0)) || visible(T.at(-165)) || visible(T.at(165))) {
      for (const width of [9, 8]) {
        g.beginPath();
        for (let i = -185; i <= 210; i++) {
          const v = T.point(i, pitOffset(i));
          g.lineTo(v.x, v.y);
        }
        g.lineWidth = width;
        g.strokeStyle = width === 9 ? "white" : "#595d62";
        g.stroke();
      }
      for (let i = -136; i < 130; i += 20)
        local(i, -23, () => {
          box(g, "#0005", -7, -8, 20, 20);
          box(g, "#212a32", -10, -9, 20, 16);
          box(g, "#afb8be", -10, -10, 20, 3);
          for (let j = 0; j < 90; j++)
            box(
              g,
              ["#dd4535", "#abb7be", "#344974", "#fbeabc"][
                Math.floor(4 * Math.abs(Math.sin(j * 51 + i))) % 4
              ],
              (j % 15) * 1.3 - 10,
              Math.floor(j / 15) * 2 - 6,
              1,
              1,
            );
        });
      for (let i = -90; i < 120; i += 15)
        local(i, 26, () => {
          box(g, "#0006", -5, -1, 16, 16);
          box(g, "#232833", -7.5, -3, 15, 14);
          box(g, "#bfc9d0", -7, -3, 14, 12);
          box(g, r.cars[Math.abs(i / 15) % r.cars.length].color, -7, -3, 14, 1);
          for (let j = 0; j < 7; j++)
            box(g, "#707d8955", -7 + j * 2, -2, 0.15, 11);
          for (let j = 0; j < 2; j++) {
            box(g, "#6e7985", -5 + j * 6, 2, 4, 4);
            dot(g, "#343c48", -3 + j * 6, 4, 1.4);
          }
          box(g, "#fff9", -7, -6, 0.2, 3);
        });
      for (let i = 0; i < 20; i++)
        local(-6 - 7 * i, i % 2 ? 3 : -3, () => {
          box(g, "white", 3, -2, 0.2, 4);
          for (const s of [-2, 2]) box(g, "white", 0, s, 3, 0.2);
        });
      local(0, 0, () => {
        for (let i = 0; i < 36; i++)
          box(
            g,
            (i + Math.floor(i / 18)) % 2 ? "#fff" : "#111",
            Math.floor(i / 18) - 1,
            (i % 18) - 9,
            1,
            1,
          );
        box(g, "white", -1, -9, 0.1, 18);
      });
      local(-158, 10, () => {
        g.fillStyle = "#ffdc48";
        g.font = "bold 3px sans-serif";
        g.fillText("BOX →", -5, 1);
      });
    }
    function vehicle(d: number, l: number, id: number, angle = 0) {
      if (visible(T.at(d)))
        local(d, l, () => {
          g.rotate(angle);
          g.drawImage(sheet, id * 128, 0, 128, 80, -3.56, -2.22, 7.12, 4.44);
        });
    }
    if (r.mode === 5 && r.record && c.started) {
      const v = r.record.trace[Math.floor((r.time - c.start) / 0.08)];
      if (v) {
        g.globalAlpha = 0.4;
        vehicle(v[0], v[1], c.id);
        g.globalAlpha = 1;
      }
    }
    if (r.safe) {
      const d = r.order[0].d + 19;
      local(d, 0, () => {
        box(g, "#eee", -3, -1.6, 6, 3.2);
        box(g, "#222", -2, -1, 4, 2);
        box(g, Math.sin(r.time * 24) > 0 ? "orange" : "yellow", 0, -1, 0.6, 2);
      });
    }
    for (const a of r.cars)
      if (!a.finish || a === c) {
        vehicle(a.d, a.l, a.id, clamp(a.side * 0.023, -0.32, 0.32));
        if (a.service)
          local(a.d, a.l, () => {
            for (const x of [-1.6, 1.8])
              for (const y of [-1, 1]) {
                dot(
                  g,
                  a.color,
                  x,
                  y * (2.5 + 0.34 * Math.sin(r.time * 11)),
                  0.66,
                );
                dot(g, "#222", x, y * 2.6, 0.38);
              }
          });
        if (r.cfg.quality === 2 && (a.hit || a.damage > 0.6 || a.skid > 0.55))
          Object.assign(
            particles[idx++ % 80],
            T.point(a.d - 2, a.l + Math.random() * 2 - 1),
            { spark: !!a.hit, t: 1 },
          );
      }
    for (const b of particles)
      if (b.t > 0) {
        g.globalAlpha = b.t;
        dot(
          g,
          b.spark ? "#ffbd38" : "#ddd8",
          b.x,
          b.y,
          b.spark ? 0.22 : 1.6 - b.t,
        );
        b.t -= 0.04;
      }
    g.restore();
    if (r.rain) {
      box(g, "rgba(32,55,80," + r.rain * 0.32 + ")", 0, 0, w, h);
      for (let i = 0; i < r.rain * 180; i++)
        box(
          g,
          "#dbefff70",
          (i * 739) % w,
          (i * 431 + r.time * 760 + 5000) % h,
          1,
          14,
        );
    }
  }
  class Main extends Phaser.Scene {
    create() {
      if (closed) return;
      const tex = this.textures.createCanvas(
        "view",
        this.scale.width,
        this.scale.height,
      )!;
      const img = this.add.image(0, 0, "view").setOrigin(0);
      this.events.on("update", (now: number, delta: number) => {
        if (closed) return;
        if (r.paused || r.done) {
          motor.pause();
          return;
        }
        const input = controls();
        carry += Math.min(0.1, delta / 1000);
        while (carry >= 1 / 60 && !r.done) {
          r.step(1 / 60, input);
          carry -= 1 / 60;
        }
        if (!motor.playing() && r.cfg.volume) motor.play();
        motor.volume(r.cfg.volume * 0.002);
        motor.rate(0.65 + r.me.v * 0.012 + (r.me.v % 12) * 0.034);
        if (r.me.hit > hit) crash.play();
        hit = r.me.hit;
        const { width, height } = this.scale;
        if (tex.width !== width || tex.height !== height) {
          tex.setSize(width, height);
          img.setSize(width, height);
        }
        paint(tex.context, width, height);
        if (now - last > 65 || r.done) {
          refresh();
          last = now;
        }
      });
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: el,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: el.clientWidth,
      height: el.clientHeight,
    },
    scene: Main,
    banner: false,
    audio: { noAudio: true },
  });
  return () => {
    closed = true;
    motor.unload();
    crash.unload();
    game.destroy(true);
  };
}
