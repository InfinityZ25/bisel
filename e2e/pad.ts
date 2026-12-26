import type { Page } from "@playwright/test";

type Held = { pad: { axes: number[]; buttons: { pressed: boolean; value: number }[] }; shook: number };
const names = ["a", "b", "x", "y", "l", "r", "lt", "rt", "view", "menu", "", "", "up", "down", "left", "right"] as const;
type Name = Exclude<(typeof names)[number], "">;

/** Whoever plays on the machine that the tests run on isn't to play in them. */
export const hidePads = (page: Page) =>
  page.addInitScript(() => {
    navigator.getGamepads = () => [];
    addEventListener("gamepadconnected", (event) => event.isTrusted && event.stopImmediatePropagation(), true);
  });

/** A pad that isn't there. Asked for before the page is opened, and plugged in once it's up. */
export async function makePad(page: Page, id = "Some pad") {
  await page.addInitScript((id) => {
    const pad = { connected: true, index: 0, id, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: async () => void (window as unknown as Held).shook++ } };
    Object.assign(window, { pad, shook: 0 });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  }, id);
  /** It's looked at once a picture, however long those take here. */
  const looked = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const set = async (name: Name, down: boolean) => {
    await page.evaluate(([button, pressed]) => void Object.assign((window as unknown as Held).pad.buttons[button], { pressed, value: Number(pressed) }), [names.indexOf(name), down] as const);
    await looked();
  };
  return {
    plug: () => page.evaluate(() => dispatchEvent(new Event("gamepadconnected"))),
    down: (name: Name) => set(name, true),
    up: (name: Name) => set(name, false),
    async press(name: Name) {
      await set(name, true);
      await set(name, false);
    },
    async lean(x: number, y: number) {
      await page.evaluate((to) => void (window as unknown as Held).pad.axes.splice(0, 2, ...to), [x, y]);
      await looked();
    },
    /** The other stick. */
    async aim(x: number, y: number) {
      await page.evaluate((to) => void (window as unknown as Held).pad.axes.splice(2, 2, ...to), [x, y]);
      await looked();
    },
    shook: () => page.evaluate(() => (window as unknown as Held).shook),
  };
}
