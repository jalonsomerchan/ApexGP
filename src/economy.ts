import { season } from "./championship";
export const team = () => ({
  ...season(),
  name: "",
  logo: "◆",
  color: "#f53429",
  accent: "#ffffff",
  second: "#ffcb36",
  cash: 12,
  levels: [0, 0, 0, 0, 0],
  pair: [0, 1],
});
export const cost = (level: number) => 2 + level;
export const income = (pos: number) =>
  2 + (pos <= 10 ? 2 : 0) + (pos <= 3 ? 3 : 0);
