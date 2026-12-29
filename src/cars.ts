export const teams = [
  "Vértice",
  "Nord",
  "Sable",
  "Helix",
  "Delta",
  "Orion",
  "Ámbar",
  "Fénix",
  "Atlas",
  "Pulse",
];
export const colors = [
  "#ff302b",
  "#14cbff",
  "#ffbf24",
  "#78ed44",
  "#9566ff",
  "#f4f4ff",
  "#ff7a0a",
  "#fa4793",
  "#24ebc4",
  "#507aff",
];
export const tyres = ["Blando", "Medio", "Duro", "Intermedio", "Lluvia"];
export const rubber = ["#ff4646", "#ffe050", "#fff", "#43ef80", "#41baff"];
export const base = {
  wing: 50,
  bias: 55,
  spring: 50,
  gear: 50,
  tyre: 1,
  fuel: 35,
  stop: 0,
  next: 0,
  repair: true,
};
export const presets = [
  base,
  { ...base, wing: 20, gear: 90, spring: 70 },
  { ...base, wing: 90, gear: 25, spring: 20, tyre: 4, next: 3 },
];
export type Setup = typeof base;

export const weather = ["Soleado", "Lluvia ligera", "Tormenta", "Dinámico"];
