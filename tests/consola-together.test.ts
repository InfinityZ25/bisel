import { describe, expect, it } from "vitest";

import { panesFor, piece, shapeOf } from "../site/samples/consola/hairpin/panes.js";
import { lent } from "../site/samples/consola/hairpin/race.js";
import { begin, devicesOf, hand, more, other, settle, sit, stand, type Seat } from "../site/samples/consola/hairpin/seats.js";
import { rivals } from "../site/samples/consola/hairpin/who.js";
import { laid, marksOf } from "../site/samples/consola/pad.js";
import { begin as fresh, change } from "../site/samples/consola/save.js";

const said = (seats: readonly Seat[]) => seats.map(({ who, on }) => `${who} ${on}`).join(", ");

describe("a controller", () => {
  it("is known by what's printed on it, whichever browser speaks of it", () => {
    for (const id of ["DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", "054c-0ce6-DualSense Wireless Controller", "54c-ce6-Wireless Controller", "DualShock 4 v2"]) expect(marksOf(id), id).toBe("shapes");
    for (const id of ["Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)", "57e-2009-Pro Controller"]) expect(marksOf(id), id).toBe("swapped");
    for (const id of ["Xbox 360 Controller (XInput STANDARD GAMEPAD)", "045e-02ea-Gamepad", ""]) expect(marksOf(id), id).toBe("letters");
  });

  /** As a browser hands it over that doesn't know it: in the order it's soldered in, with the triggers and the cross on axes. */
  const raw = (down: number[], axes: number[]) => ({ id: "054c-0ce6-DualSense Wireless Controller", mapping: "", axes, buttons: Array.from({ length: 14 }, (_, index) => ({ pressed: down.includes(index), value: Number(down.includes(index)) })) }) as unknown as Gamepad;
  const rest = [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.2857];
  const pressed = (pad: Gamepad) => [...laid(pad).buttons.keys()].filter((index) => laid(pad).buttons[index].pressed);

  it("has everything where a page expects it, even if the browser doesn't know this one", () => {
    expect(pressed(raw([], rest))).toEqual([]);
    // The cross is the lowest, the circle on the right, then the square and the triangle.
    for (const [from, to] of [[1, 0], [2, 1], [0, 2], [3, 3], [4, 4], [5, 5], [9, 9]]) expect(pressed(raw([from], rest))).toEqual([to]);
    // The other stick isn't where the triggers are.
    expect(laid(raw([], [0.1, 0.2, 0.3, -1, -1, 0.4, 0, 0, 0, 1.2857])).axes).toEqual([0.1, 0.2, 0.3, 0.4]);
  });
  it("feels how far a trigger is pulled, and nothing before it's touched", () => {
    expect(laid(raw([], [0, 0, 0, 0, 0, 0])).buttons[7].value).toBe(0);
    expect(laid(raw([7], [0, 0, 0, -1, 1, 0])).buttons[7].value).toBe(1);
    expect(laid(raw([6], [0, 0, 0, 0, -1, 0])).buttons[6].value).toBeCloseTo(0.5);
  });
  it("knows all eight ways of the cross", () => {
    const ways = [[12], [12, 15], [15], [13, 15], [13], [13, 14], [14], [12, 14]];
    ways.forEach((want, eighth) => expect(pressed(raw([], [...rest.slice(0, 9), -1 + (eighth * 2) / 7]))).toEqual(want));
  });
  it("is left as it is when the browser knows it", () => {
    const pad = { ...raw([1], rest), mapping: "standard" } as Gamepad;
    expect(laid(pad)).toBe(pad);
  });
});

describe("who sits where", () => {
  it("has two at one keyboard sit as their keys do, and gives the arrows to whoever is next to a controller", () => {
    expect(said(begin("vera", devicesOf([], false)))).toBe("vera letters, teo arrows");
    expect(said(begin("nan", devicesOf([0], false)))).toBe("nan 0, vera arrows");
    expect(said(begin("vera", devicesOf([], true)))).toBe("vera finger");
  });
  it("gives the first who presses one the first seat, and the keyboard back to whoever is left", () => {
    let seats = begin("vera", devicesOf([], false));
    seats = settle(sit(seats, 0), "vera", devicesOf([0], false));
    expect(said(seats)).toBe("vera 0, teo arrows");
    seats = settle(sit(seats, 1), "vera", devicesOf([0, 1], false));
    expect(said(seats)).toBe("vera 0, teo 1");
    // From then on nobody has to give way, and there's room for two more.
    seats = sit(seats, 2);
    expect(said(seats)).toBe("vera 0, teo 1, nan 2");
    expect(said(more(seats, devicesOf([0, 1, 2], false)))).toBe("vera 0, teo 1, nan 2, guest arrows");
    expect(said(sit(sit(seats, 3), 4))).toBe("vera 0, teo 1, nan 2, guest 3");
  });
  it("shares a phone between a finger and a controller", () => {
    const seats = settle(begin("vera", devicesOf([], true)), "vera", devicesOf([0], true));
    expect(said(seats)).toBe("vera 0, teo finger");
  });
  it("lets go of whoever's controller has gone before the race, and keeps two if it can", () => {
    const seats = sit(sit(begin("vera", devicesOf([0, 1], false), 0), 1), 2);
    expect(said(seats)).toBe("vera 0, teo 1, nan 2");
    expect(said(settle(seats, "vera", devicesOf([0, 2], false)))).toBe("vera 0, nan 2");
    expect(said(settle(seats, "vera", devicesOf([2], false)))).toBe("nan 2, vera arrows");
    expect(said(settle(seats, "vera", []))).toBe("");
  });
  it("makes nobody the same as somebody else", () => {
    const two = begin("vera", devicesOf([0, 1], false));
    expect(said(other(two, 0))).toBe("nan 0, teo 1");
    expect(said(other(two, 0, -1))).toBe("guest 0, teo 1");
    const four = more(more(two, [0, 1, 2, 3]), [0, 1, 2, 3]);
    expect(said(four)).toBe("vera 0, teo 1, nan 2, guest 3");
    expect(said(other(four, 1))).toBe("vera 0, nan 1, teo 2, guest 3");
    expect(said(other(four, 0, -1))).toBe("guest 0, teo 1, nan 2, vera 3");
    expect(said(stand(four, 1))).toBe("vera 0, nan 2, guest 3");
  });
  it("hands somebody another controller in the middle of it", () => expect(said(hand(begin("vera", [0, 1]), 1, 3))).toBe("vera 0, teo 3"));
  it("fills up with the others, and never with one of themselves", () => {
    expect(rivals(["vera"]).map(({ id }) => id)).toEqual(["nan", "olu", "ines"]);
    expect(rivals(["vera", "nan"]).map(({ id }) => id)).toEqual(["olu", "ines"]);
    expect(rivals(["vera", "teo", "nan", "guest"])).toEqual([]);
  });
});

describe("one picture for several", () => {
  it("is divided so that nobody looks through a letterbox", () => {
    expect(shapeOf(1, 1280, 600)).toBe("one");
    expect(shapeOf(2, 1280, 600)).toBe("beside");
    expect(shapeOf(2, 390, 620)).toBe("over");
    expect(shapeOf(3, 390, 620)).toBe("quarters");
  });
  it("gives every bit of it to one of them, and what's behind the machine to those who end there", () => {
    for (const [count, width, height, foot] of [[1, 1280, 756, 122], [2, 1280, 756, 122], [2, 390, 800, 212], [4, 1280, 756, 122]]) {
      const panes = panesFor(count, width, height, foot);
      expect(panes).toHaveLength(count);
      expect(panes.reduce((all, pane) => all + pane.width * pane.height, 0)).toBeCloseTo(width * height);
      for (const pane of panes) expect(pane.foot).toBe(Math.abs(pane.y + pane.height - height) < 0.01 ? foot : 0);
    }
    expect(panesFor(3, 1280, 756, 122)).toEqual(panesFor(4, 1280, 756, 122).slice(0, 3));
  });
  it("starts as one, without a seam", () => {
    const eye = { x: 0, y: 200, z: 300, tx: 0, ty: 0, tz: 0, focal: 2.4, roll: 0, sx: 0.3, sy: 0.1 };
    const [width, height] = [1280, 756];
    /** Where something straight ahead and a little aside is, in pixels of the whole. */
    const at = (right: number, up: number, pane = { x: 0, y: 0, width, height, foot: 0 }) => {
      const own = piece(eye, width, height, pane);
      const aspect = pane.width / pane.height;
      return [pane.x + ((right * own.focal) / aspect + own.sx + 1) * (pane.width / 2), pane.y + (1 - up * own.focal - own.sy) * (pane.height / 2)];
    };
    for (const count of [2, 4]) for (const pane of panesFor(count, width, height, 122)) {
      const [[x, y], [wx, wy]] = [at(0.1, -0.07, pane), at(0.1, -0.07)];
      expect(x).toBeCloseTo(wx, 6);
      expect(y).toBeCloseTo(wy, 6);
    }
  });
});

describe("several in one race", () => {
  it("lends a little to whoever is behind, and nothing to whoever leads", () => {
    expect(lent(0, 1)).toBe(0);
    expect(lent(200, 1)).toBeGreaterThan(lent(60, 1));
    expect(lent(1e5, 1)).toBeLessThan(0.5);
  });
  it("keeps what each of them did as their own", () => {
    let save = change({ ...fresh(), who: "vera" }, { type: "lap", road: "lantern", time: 31, path: [0, 1, 2, 3], who: "teo" });
    expect(save.players.teo.laps.lantern).toBe(31);
    expect(save.players.vera.laps.lantern).toBeUndefined();
    save = change(save, { type: "win", trophy: "sofa", now: 1, who: "guest" });
    expect(Object.keys(save.players.guest.won)).toEqual(["sofa"]);
    expect(Object.keys(change(save, { type: "win", trophy: "sofa", now: 1 }).players.vera.won)).toEqual(["sofa"]);
    expect(save.who).toBe("vera");
  });
});
