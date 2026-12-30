import { describe, it, expect } from "vitest";
import { gamepadAction, MenuRepeater } from "./menuInput";

function pad(button = -1, axes = [0,0]) {
  return { buttons: Array.from({length:16}, (_,i)=>({pressed:i===button,value:i===button?1:0,touched:i===button})), axes };
}
describe("Gamepad menus",()=>{
  it("supports D-pad, both buttons, analogue stick and dead zone",()=>{
    expect(gamepadAction(pad(0))).toBe("accept");
    expect(gamepadAction(pad(1))).toBe("back");
    expect(gamepadAction(pad(12))).toBe("up");
    expect(gamepadAction(pad(13))).toBe("down");
    expect(gamepadAction(pad(14))).toBe("left");
    expect(gamepadAction(pad(15))).toBe("right");
    expect(gamepadAction(pad(-1,[.65,.2]))).toBe("right");
    expect(gamepadAction(pad(-1,[-.65,.2]))).toBe("left");
    expect(gamepadAction(pad(-1,[.3,-.74]))).toBe("up");
    expect(gamepadAction(pad(-1,[.2,.25]))).toBe(null);
    expect(gamepadAction(null)).toBe(null);
  });
  it("accept and back fire once until released",()=>{
    const r=new MenuRepeater();
    expect(r.sample(null,0,true)).toBe(null);
    expect(r.sample("accept",100,true)).toBe("accept");
    expect(r.sample("accept",1000,true)).toBe(null);
    expect(r.sample(null,1100,true)).toBe(null);
    expect(r.sample("accept",1150,true)).toBe("accept");
    expect(r.sample("back",1200,true)).toBe("back");
    expect(r.sample("back",2000,true)).toBe(null);
  });
  it("directions repeat only after delay at a bounded interval",()=>{
    const r=new MenuRepeater();r.sample(null,0,true);
    expect(r.sample("down",100,true)).toBe("down");
    expect(r.sample("down",400,true)).toBe(null);
    expect(r.sample("down",450,true)).toBe("down");
    expect(r.sample("down",500,true)).toBe(null);
    expect(r.sample("down",560,true)).toBe("down");
  });
  it("does not re-activate a held button when a menu becomes enabled",()=>{
    const r=new MenuRepeater();
    r.sample("accept",0,false);
    expect(r.sample("accept",100,true)).toBe(null);
    r.sample(null,150,true);
    expect(r.sample("accept",200,true)).toBe("accept");
  });
});
