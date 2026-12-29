import Dexie from "dexie";
import { base } from "./cars";
import { team } from "./economy";
import { season } from "./championship";
export const initial = () => ({
  setup: { ...base },
  team: team(),
  cup: season(),
  track: 0,
  laps: 3,
  ai: 1,
  weather: 0,
  car: 0,
  rivals: 9,
  zoom: 5,
  quality: 2,
  volume: 35,
  touch: 0,
  size: 64,
  line: true,
  gridTrack: 0,
  grid: 0,
  keys: [
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyB",
    "KeyL",
    "Escape",
  ],
});
export type Save = ReturnType<typeof initial>;
export type RecordLap = { time: number; trace: number[][] };
const db = new Dexie("ApexGP");
db.version(1).stores({ data: "" });
export const data = db.table("data");
