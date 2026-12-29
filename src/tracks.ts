// Coordenadas en decámetros. La recta común reserva espacio para el paddock.
const layouts: [string, number, string][] = [
  ["Valle Alpino", 1, "96 0 110 17 89 35 65 30 55 60 17 62 0 40 14 19"],
  ["Costa Brava", 2, "115 0 129 25 100 48 94 24 72 26 45 63 12 55 2 28"],
  [
    "Puerto Azul",
    3,
    "90 0 105 13 83 29 109 52 96 74 52 74 53 40 24 42 17 65 -9 48 0 15",
  ],
  [
    "Sierra Roja",
    2,
    "126 0 145 22 120 31 130 58 100 66 58 28 23 58 -8 52 0 21",
  ],
  ["Lago Norte", 1, "100 0 120 20 100 60 67 70 27 59 -8 25"],
  [
    "Dunas de Sal",
    3,
    "108 0 124 14 96 23 120 46 109 68 80 46 68 68 40 75 29 34 -8 38 1 11",
  ],
  ["Monte Claro", 2, "90 0 93 29 129 37 120 75 65 68 65 30 10 54 -6 21"],
  ["Isla Verde", 1, "115 0 111 33 65 45 38 82 0 61 10 29"],
  [
    "Bahía Lunar",
    3,
    "135 0 150 17 120 27 90 18 76 41 110 71 80 88 43 47 7 72 -9 32",
  ],
  ["Pinar Real", 2, "98 0 131 28 109 59 83 32 74 62 22 74 -8 44 14 28"],
  ["Sol de Oriente", 1, "144 0 161 33 127 48 74 32 8 65 0 20"],
  [
    "Río Negro",
    3,
    "99 0 116 25 147 32 141 66 99 72 83 42 52 68 29 60 38 28 -4 30",
  ],
  ["Paso del Viento", 2, "110 0 150 41 112 78 72 44 25 87 5 64 28 32 -9 24"],
  [
    "Las Canteras",
    3,
    "92 0 104 18 88 43 118 64 95 86 55 86 61 52 43 28 7 55 -16 31",
  ],
  ["Cabo Sur", 1, "120 0 143 26 125 73 97 76 52 35 8 45 0 17"],
  ["Aurora", 2, "101 0 119 35 153 51 115 87 65 75 75 33 32 60 1 37"],
  [
    "Estrecho",
    3,
    "157 0 156 26 114 20 89 47 149 73 102 89 57 56 26 79 -9 65 0 23",
  ],
  ["Bosque Alto", 2, "96 0 144 25 115 45 93 80 65 58 43 84 1 74 -21 38 18 24"],
  ["Gran Meseta", 1, "165 0 175 32 105 70 42 75 12 46 -20 31 0 11"],
  [
    "Corona del Sol",
    3,
    "111 0 146 30 111 39 134 77 103 93 64 42 47 74 13 90 -18 50 21 32 2 16",
  ],
];
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const mod = (x: number, n: number) => ((x % n) + n) % n;
export function track(
  [name, level, str]: (typeof layouts)[number],
  id: number,
) {
  const a = ("50 0 " + str + " 20 0").split(" ").map(Number);
  const p = (i: number) => a[mod(i, a.length)] * 10;
  const raw: { x: number; y: number; d: number }[] = [];
  let length = 0;
  for (let i = 0; i < a.length; i += 2)
    for (let j = 0; j < 300; j++) {
      const t = j / 300;
      function axis(k: number) {
        const [A, B, C, D] = [-2, 0, 2, 4].map((o) => p(k + o));
        return (
          B +
          0.5 *
            t *
            (C -
              A +
              t * (2 * A - 5 * B + 4 * C - D + t * (3 * B - A - 3 * C + D)))
        );
      }
      const x = axis(i),
        y = axis(i + 1),
        prev = raw.at(-1);
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      raw.push({ x, y, d: length });
    }
  length = Math.floor(length);
  let j = 0;
  const path = Array.from({ length }, (_, d) => {
    while (raw[j + 1].d < d) j++;
    const u = raw[j],
      v = raw[j + 1],
      f = (d - u.d) / (v.d - u.d);
    return { x: u.x + (v.x - u.x) * f, y: u.y + (v.y - u.y) * f, h: 0, k: 0 };
  });
  const at = (d: number) => path[mod(Math.floor(d), length)];
  path.forEach(
    (v, i) =>
      (v.h = Math.atan2(at(i + 4).y - at(i - 4).y, at(i + 4).x - at(i - 4).x)),
  );
  path.forEach((v, i) => (v.k = Math.sin(at(i + 12).h - at(i - 12).h) / 24));
  function point(d: number, l = 0) {
    const v = at(d),
      w = at(d + 1),
      f = d - Math.floor(d);
    return {
      ...v,
      x: v.x + f * (w.x - v.x) - Math.sin(v.h) * l,
      y: v.y + f * (w.y - v.y) + Math.cos(v.h) * l,
    };
  }
  const xs = path.map((v) => v.x),
    ys = path.map((v) => v.y);
  return {
    name,
    id,
    level,
    length,
    at,
    point,
    path: path.filter((_, i) => !(i % 6)),
    box: [
      Math.min(...xs) - 50,
      Math.min(...ys) - 50,
      Math.max(...xs) - Math.min(...xs) + 100,
      Math.max(...ys) - Math.min(...ys) + 100,
    ].join(" "),
  };
}
export const tracks = layouts.map(track);
export type Track = (typeof tracks)[number];
