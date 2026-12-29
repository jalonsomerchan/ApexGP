import { mod } from "./tracks";
export const pitOffset = (d: number) =>
  18 * Math.min(1, Math.max(0, (d + 185) / 85), Math.max(0, (210 - d) / 90));
export const signed = (d: number, n: number) => mod(d + n / 2, n) - n / 2;
export const crossing = (before: number, after: number, n: number) =>
  Math.floor(before / n) < Math.floor(after / n);
export const rank = <T extends { d: number; finish: number }>(cars: T[]) =>
  [...cars].sort((a, b) =>
    a.finish && b.finish
      ? a.finish - b.finish
      : a.finish
        ? -1
        : b.finish
          ? 1
          : b.d - a.d,
  );
export const clock = (t: number) =>
  t ? new Date(Math.round(t * 1000)).toISOString().slice(14, 23) : "--:--.---";
