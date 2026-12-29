export const points = (pos: number) =>
  [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][pos] || 0;
export const season = () => ({
  round: 0,
  pilots: Array<number>(20).fill(0),
  scores: Array<number>(20).fill(0),
  year: 1,
  grid: 0,
  car: 0,
});
export function score(
  s: ReturnType<typeof season>,
  order: number[],
  roster = order,
) {
  roster.forEach((id, i) => (s.pilots[id] += points(i)));
  order.forEach((id, i) => (s.scores[id] += points(i)));
  s.round++;
  s.grid = 0;
}
