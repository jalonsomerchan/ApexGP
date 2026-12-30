import type { Track } from "./tracks";
import { clamp } from "./tracks";

type Point = { x: number; y: number };
type WheelPair = [Point, Point];
export type SkidMark = { from: WheelPair; to: WheelPair; intensity: number };
type Sample = { wheels: WheelPair; d: number; l: number };

// Store a bounded ring of segments rather than painting an ever-growing texture.
// Track coordinates stay fixed as the camera moves, zooms or crosses the finish line.
export class SkidMarks {
  readonly marks: SkidMark[] = [];
  private cursor = 0;
  private last = new Map<number, Sample>();
  private readonly capacity: number;
  constructor(capacity = 2400) {
    this.capacity = Math.max(1, Math.floor(capacity));
  }
  stop(id: number) {
    this.last.delete(id);
  }
  sample(
    track: Track,
    id: number,
    d: number,
    l: number,
    side: number,
    intensity: number,
  ) {
    if (intensity < 0.12 || Math.abs(l) > 7.3) {
      this.stop(id);
      return;
    }
    const old = this.last.get(id);
    if (old && Math.hypot(d - old.d, l - old.l) < 1.4) return;
    const p = track.point(d, l);
    const angle = p.h + clamp(side * 0.023, -0.32, 0.32);
    const rear = -1.7;
    const wheel = (offset: number) => ({
      x: p.x + rear * Math.cos(angle) - offset * Math.sin(angle),
      y: p.y + rear * Math.sin(angle) + offset * Math.cos(angle),
    });
    const wheels: WheelPair = [wheel(-1.25), wheel(1.25)];
    this.last.set(id, { wheels, d, l });
    if (!old || Math.hypot(d - old.d, l - old.l) > 8) return;
    const mark = { from: old.wheels, to: wheels, intensity: clamp(intensity) };
    if (this.marks.length < this.capacity) this.marks.push(mark);
    else this.marks[this.cursor++ % this.capacity] = mark;
  }
}
