import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * What's turned, slid or thrown, when it's taken at an awkward moment: on its
 * way back from past an end, on its way somewhere else, or in a fieldset that
 * is switched off. These gestures are made inside the page, a frame at a time,
 * so each lands where the thing is at that moment however slow the machine is.
 */

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
  await page.evaluate(() => {
    const frames = async (count: number) => {
      for (let index = 0; index < count; index += 1) await new Promise(requestAnimationFrame);
    };
    const hand = (type: string, x: number, y: number, on: EventTarget = window) => on.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "mouse", bubbles: true, cancelable: true }));
    const middle = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    Object.assign(window, { frames, hand, middle });
  });
};
declare const frames: (count: number) => Promise<void>;
declare const hand: (type: string, x: number, y: number, on?: EventTarget) => void;
declare const middle: (element: Element) => { x: number; y: number };

const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

test("a slider caught on its way back from past its end stays under the finger, and gives again", async ({ page }) => {
  await open(page, "slider");
  const thumb = demo(page, "Basic").locator(".bisel-slider-thumb");
  await thumb.scrollIntoViewIfNeeded();
  const seen = await thumb.evaluate(async (element) => {
    const track = element.parentElement!;
    const past = () => parseFloat(element.style.getPropertyValue("--over")) || 0;
    const end = track.getBoundingClientRect().right;
    let { x, y } = middle(element);
    hand("pointerdown", x, y, track);
    hand("pointermove", end + 200, y);
    await frames(2);
    hand("pointerup", end + 200, y);
    await frames(2);
    ({ x, y } = middle(element));
    hand("pointerdown", x, y, track);
    hand("pointermove", x + 1, y);
    await frames(1);
    const jumped = Math.abs(middle(element).x - x);
    hand("pointermove", end + 250, y);
    // Long enough for anything still running home to have got there.
    await frames(40);
    const held = past();
    hand("pointerup", end + 250, y);
    return { jumped, held };
  });
  expect(seen.jumped).toBeLessThan(3);
  expect(seen.held).toBeGreaterThan(12);
  await expect.poll(() => thumb.evaluate((element) => parseFloat(element.style.getPropertyValue("--over")))).toBe(0);
  await expect(demo(page, "Basic").getByRole("slider")).toHaveValue("90");
});

test("a ring caught on its way back from past its end stays under the finger", async ({ page }) => {
  await open(page, "dial");
  const ring = demo(page, "Thermostat").locator(".bisel-dial");
  await ring.scrollIntoViewIfNeeded();
  const jumped = await ring.evaluate(async (element) => {
    const thumb = element.querySelector(".bisel-dial-thumb")!;
    const centre = middle(element);
    const around = Math.hypot(middle(thumb).x - centre.x, middle(thumb).y - centre.y);
    const angle = () => parseFloat(element.style.getPropertyValue("--turn"));
    const at = (degrees: number) => [centre.x + around * Math.sin((degrees * Math.PI) / 180), centre.y - around * Math.cos((degrees * Math.PI) / 180)] as const;
    let turned = angle();
    hand("pointerdown", ...at(turned), thumb);
    for (; turned < 170; turned += 10) hand("pointermove", ...at(turned));
    await frames(2);
    hand("pointerup", ...at(turned));
    await frames(2);
    const caught = angle();
    hand("pointerdown", ...at(caught), thumb);
    hand("pointermove", ...at(caught + 0.5));
    await frames(1);
    const off = Math.abs(angle() - caught);
    hand("pointerup", ...at(caught + 0.5));
    return off;
  });
  expect(jumped).toBeLessThan(1.5);
});

test("pressed on its way somewhere and let go, a thumb and a knob go on there", async ({ page }) => {
  const pressOnItsWay = (button: Locator, held: string, aside: number) =>
    button.evaluate(
      async (element, { held, aside }) => {
        (element as HTMLButtonElement).click();
        await frames(4);
        const it = element.closest("[data-demo]")!.querySelector(held)!;
        const { x, y } = middle(it);
        hand("pointerdown", x + aside, y, it);
        await frames(6);
        hand("pointerup", x + aside, y);
      },
      { held, aside },
    );
  await open(page, "slider");
  const slider = demo(page, "Basic");
  await slider.scrollIntoViewIfNeeded();
  await pressOnItsWay(slider.getByRole("button", { name: "80°" }), ".bisel-slider-thumb", 0);
  await expect.poll(() => slider.locator(".bisel-slider-thumb").evaluate((element) => Number(element.style.getPropertyValue("--at")))).toBeCloseTo(80 / 90, 3);
  await expect(slider.getByRole("slider")).toHaveValue("80");

  await open(page, "dial");
  const dial = demo(page, "Basic");
  await dial.scrollIntoViewIfNeeded();
  // On its rim, where a hand takes it to go round.
  await pressOnItsWay(dial.getByRole("button", { name: "100", exact: true }), ".bisel-dial", 50);
  await expect.poll(() => dial.locator(".bisel-dial").evaluate((element) => parseFloat(element.style.getPropertyValue("--turn")))).toBe(135);
  await expect(dial.getByRole("slider")).toHaveValue("100");
});

test("a drum taken by hand after the mouse's wheel stays in the hand", async ({ page }) => {
  await open(page, "wheel-picker");
  const wheel = demo(page, "List").locator(".bisel-wheel");
  await wheel.scrollIntoViewIfNeeded();
  const [taken, later] = await wheel.evaluate(async (element) => {
    const drawn = () => [...element.querySelectorAll<HTMLElement>(".bisel-wheel-near .bisel-wheel-rows > span")].map((row) => row.style.transform).join();
    const { x, y } = middle(element);
    element.dispatchEvent(new WheelEvent("wheel", { deltaY: 30, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    await frames(2);
    hand("pointerdown", x, y, element);
    hand("pointermove", x, y - 50);
    await frames(1);
    const before = drawn();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await frames(10);
    const after = drawn();
    hand("pointerup", x, y - 50);
    return [before, after];
  });
  expect(later).toBe(taken);
});

test("from the keyboard a stepper at its end doesn't shake", async ({ page }) => {
  await open(page, "stepper");
  const figure = demo(page, "Basic").getByRole("spinbutton");
  await figure.focus();
  await page.keyboard.press("End");
  await expect(figure).toHaveAttribute("aria-valuenow", "12");
  const most = figure.evaluate(async (element) => {
    let most = 0;
    for (let index = 0; index < 60; index += 1) {
      await frames(1);
      most = Math.max(most, Math.abs(parseFloat(element.parentElement!.style.getPropertyValue("--lean")) || 0));
    }
    return most;
  });
  await page.keyboard.press("ArrowUp");
  expect(await most).toBe(0);
});

/** The controls of "Every control, in one form" that a hand moves, by the name they send. */
const everything = (page: Page) => {
  const form = demo(page, "Everything");
  const around = (name: string) => form.getByRole("slider", { name, exact: true }).locator("..");
  return {
    form,
    parts: [around("Finish"), form.getByRole("group", { name: "Between" }), around("Humidity"), form.getByRole("radiogroup", { name: "Service" }), form.getByRole("spinbutton", { name: "How many" }).locator(".."), form.getByRole("listbox", { name: "Day" }).locator("..")],
    send: () => form.getByRole("button", { name: "Send" }).click(),
    sent: async () => {
      const rows = await form.locator('dl[aria-label="What was sent"] > div').evaluateAll((all) => all.map((row) => [...row.children].map((each) => each.textContent).join(" ")));
      return rows.filter((row) => /^(count|finish|between|humidity|service|day)/.test(row));
    },
  };
};
const asGiven = ["count 2", "finish 40", "between-from 20", "between-to 60", "humidity 45", "service 4", "day Tuesday"];
const pull = async (page: Page, part: Locator) => {
  await part.scrollIntoViewIfNeeded();
  const box = (await part.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y - 40, { steps: 6 });
  await page.mouse.up();
};

test("in a fieldset that's switched off nothing can be moved", async ({ page }) => {
  await open(page, "form");
  const { form, parts, send, sent } = everything(page);
  await form.getByRole("button", { name: "Switch the fields off" }).click();
  for (const part of parts) await pull(page, part);
  await form.getByRole("button", { name: "Switch the fields on" }).click();
  await send();
  await expect.poll(sent).toEqual(asGiven);
});

test("resetting a form puts back what was slid, turned, given and thrown", async ({ page }) => {
  await open(page, "form");
  const { form, parts, send, sent } = everything(page);
  for (const part of parts) await pull(page, part);
  await send();
  await expect.poll(async () => (await sent()).filter((row) => asGiven.includes(row))).toEqual(["between-from 20"]);
  await form.getByRole("button", { name: "Reset" }).click();
  await send();
  await expect.poll(sent).toEqual(asGiven);
  await expect.poll(() => parts[0].locator(".bisel-slider-thumb").evaluate((element) => element.style.getPropertyValue("--at"))).toBe("0.4");
});

test("the label of a field with several parts names them all and presses none", async ({ page }) => {
  await open(page, "form");
  const { form } = everything(page);
  await form.locator("label", { hasText: /^Service$/ }).click();
  await expect(form.getByRole("radiogroup", { name: "Service" }).locator("input:checked")).toHaveValue("4");
  await expect(form.getByRole("group", { name: "Between" }).getByRole("slider", { name: /Between/ })).toHaveCount(2);
});
