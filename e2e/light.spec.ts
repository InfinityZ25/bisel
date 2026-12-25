import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo=${name}]`);
const middle = async (thing: Locator, across = 0.5, down = 0.5) => {
  await thing.scrollIntoViewIfNeeded();
  const box = (await thing.boundingBox())!;
  return { x: box.x + box.width * across, y: box.y + box.height * down };
};
const point = async (page: Page, thing: Locator, across?: number, down?: number) => {
  const { x, y } = await middle(thing, across, down);
  await page.mouse.move(x - 5, y - 5);
  await page.mouse.move(x, y);
  return { x, y };
};
type Box = { x: number; y: number; width: number; height: number };
/** The pixels of a part of the window as they are on the screen, in rows of red, green and blue. */
const pixels = async (page: Page, clip: Box) => {
  const picture = (await page.screenshot({ clip, animations: "allow", scale: "css" })).toString("base64");
  return page.evaluate(async (picture) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
    const pen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, image.width, image.height);
    return Array.from({ length: image.height }, (_, y) => Array.from({ length: image.width }, (_, x) => [...data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)]));
  }, picture);
};
const apart = (one: number[], other: number[]) => Math.max(...one.map((value, index) => Math.abs(value - other[index])));
const mean = (rows: number[][][]) => rows.flat(2).reduce((sum, value) => sum + value, 0) / rows.flat(2).length;
/** What was asked of the next frames, how long that took, and what's still waiting for one. */
const countFrames = (page: Page) =>
  page.addInitScript(() => {
    const counted = Object.assign(window, { frames: 0, spent: 0, waiting: new Set<number>() });
    const [ask, cancel] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
    window.requestAnimationFrame = (draw) => {
      const id = ask((now) => {
        counted.waiting.delete(id);
        counted.frames++;
        const start = performance.now();
        draw(now);
        counted.spent += performance.now() - start;
      });
      counted.waiting.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      counted.waiting.delete(id);
      cancel(id);
    };
  });
type Counted = { frames: number; spent: number; waiting: Set<number> };
const start = (page: Page) => page.evaluate(() => void Object.assign(window, { frames: 0, spent: 0 }));
/** Half a second in which nothing asks for a frame, and nothing's waiting for one: a machine without a graphics card can take longer than that over a single one. */
const rests = (page: Page) => expect.poll(async () => {
  await start(page);
  await page.waitForTimeout(500);
  const { frames, waiting } = await counted(page);
  return frames + waiting;
}).toBe(0);
/** A computer without a graphics card draws in the same time this is counted in. */
const slow = Boolean(process.env.CI || process.env.SLOW);
const counted = (page: Page) => page.evaluate(() => {
  const { frames, spent, waiting } = window as unknown as Counted;
  return { frames, spent, waiting: waiting.size };
});

test("three hundred things follow the lamp in under a millisecond a frame, and rest when it does", async ({ page }) => {
  await countFrames(page);
  await open(page, "/components/lit/");
  const studs = demo(page, "Rivets");
  await expect(studs.locator("i")).toHaveCount(300);
  const { x, y } = await point(page, studs);
  await page.waitForTimeout(700);
  // The quickest of a few goes: other things run on the computer that tests this.
  let least = Number.POSITIVE_INFINITY;
  for (let go = 0; go < 4; go++) {
    await start(page);
    for (let step = 0; step < 24; step++) await page.mouse.move(x + 180 * Math.sin(step / 4 + go), y + 60 * Math.cos(step / 3));
    const { frames, spent } = await counted(page);
    expect(frames).toBeGreaterThan(5);
    least = Math.min(least, spent / frames);
  }
  expect(least).toBeLessThan(slow ? 10 : 1);

  // Every one of them has turned its bright side to the light.
  await page.mouse.move(x, y);
  await rests(page);
  const wrong = await studs.locator("span.grid").evaluateAll((all, light) => all.filter((stud) => {
    const box = stud.getBoundingClientRect();
    const [dx, dy] = [light.x - box.x - box.width / 2, light.y - box.y - box.height / 2];
    if (Math.hypot(dx, dy) < 20) return false;
    const { a, b } = new DOMMatrix(getComputedStyle(stud.firstElementChild!).transform);
    const off = Math.atan2(b, a) - Math.atan2(dx, -dy);
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.06;
  }).length, { x, y });
  expect(wrong).toBe(0);
});

test("the light is on the edge itself, and the shadow falls away from it", async ({ page }) => {
  await countFrames(page);
  await open(page, "/components/lit/");
  const card = demo(page, "Corners").locator(".bisel-lit").nth(1);
  const light = await point(page, card, 0.1, 0.5);
  await expect(card).toHaveAttribute("data-lit", "");
  // The lamp takes no more than so much of the way in a frame: a slow machine gets it there later.
  await rests(page);
  const drawn = await card.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const edge = element.querySelector<HTMLElement>(":scope > .bisel-lamp-edge")!;
    const ring = edge.getBoundingClientRect();
    const spot = edge.firstElementChild!.getBoundingClientRect();
    const cast = new DOMMatrix(getComputedStyle(element.querySelector(".bisel-lamp-shadow")!).transform);
    const corners = (from: Element) => { const look = getComputedStyle(from); return [look.borderTopLeftRadius, look.borderTopRightRadius, look.borderBottomRightRadius, look.borderBottomLeftRadius].join(); };
    return { off: [ring.x - box.x, ring.y - box.y, ring.width - box.width, ring.height - box.height], same: corners(edge) === corners(element), spot: { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 }, shadow: { left: cast.e - (box.width * (cast.a - 1)) / 2, right: cast.e + (box.width * (cast.a - 1)) / 2 } };
  });
  expect(drawn.off).toEqual([0, 0, 0, 0]);
  expect(drawn.same).toBe(true);
  expect(Math.hypot(drawn.spot.x - light.x, drawn.spot.y - light.y)).toBeLessThan(1.5);
  // Over its left end: next to nothing on that side, and a good deal on the other.
  expect(drawn.shadow.right).toBeGreaterThan(3);
  expect(Math.abs(drawn.shadow.left)).toBeLessThan(drawn.shadow.right / 4);

  await page.mouse.move(2, 2);
  await expect(card).not.toHaveAttribute("data-lit");
});

for (const scheme of ["light", "dark"] as const)
  test(`across an edge that's lit there is one line, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, "/components/lit/");
    const card = demo(page, "Group").locator(".bisel-lit").first();
    const light = await point(page, card, 0.08, 0.5);
    await expect(card).toHaveAttribute("data-lit", "");
    await page.waitForTimeout(600);
    const box = (await card.boundingBox())!;
    const left = Math.round(box.x);
    const [across] = await pixels(page, { x: left - 5, y: Math.round(light.y), width: 12, height: 1 });
    // Five pixels of the ground, with a little of the shadow, then the line, and then the card's face at once.
    const line = across.map((each) => apart(each, across[0]) > 40 && apart(each, across[11]) > 40);
    expect(line.map(Number).join("")).toMatch(/^0*10*$/);
    expect(Math.abs(line.indexOf(true) - 5)).toBeLessThanOrEqual(1);
  });

test("a surface at a card's height has a card's shadow, and at a menu's height a menu's", async ({ page }) => {
  await open(page, "/components/surface/");
  const wrong = await page.evaluate(() => {
    const wrong: string[] = [];
    // Its line and what falls outside of it. Not the light inside its edge, which is on what it's made of, nor what this theme leaves out.
    const falls = (element: Element) => getComputedStyle(element).boxShadow.split(/,(?![^(]*\))/).map((each) => each.trim()).filter((each) => !each.includes("inset") && !/(rgba?\([^)]*, 0\)|\/ 0\))/.test(each)).sort().join("\n");
    for (const appearance of ["light", "dark"]) for (const cast of ["soft", "crisp", "long", "deep", "hard", "neon"]) {
      document.documentElement.dataset.appearance = appearance;
      const told = document.body.appendChild(Object.assign(document.createElement("div"), { className: "bisel-surface" }));
      told.dataset.cast = cast;
      const says = getComputedStyle(told);
      const theme = document.body.appendChild(Object.assign(document.createElement("div"), { className: "bisel-theme" }));
      for (const name of ["base", "far", "blur", "soft", "near", "wide", "light", "colour", "px", "rim"]) if (says.getPropertyValue(`--bisel-cast-${name}`)) theme.style.setProperty(`--bisel-cast-${name}`, says.getPropertyValue(`--bisel-cast-${name}`));
      for (const [height, name] of [["1", "card"], ["3", "float"]]) {
        const own = theme.appendChild(Object.assign(document.createElement("div"), { className: "bisel-surface" }));
        own.dataset.height = height;
        const other = theme.appendChild(document.createElement("div"));
        other.style.boxShadow = `var(--bisel-shadow-${name})`;
        if (!falls(own) || falls(own) !== falls(other)) wrong.push(`${appearance} ${cast} ${name}:\n${falls(own)}\nand not\n${falls(other)}`);
      }
      theme.remove();
      told.remove();
    }
    return wrong;
  });
  expect(wrong).toEqual([]);
});

test("the lamp falls on a picture as well, and what it doesn't reach is darker", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/components/lit/");
  const picture = demo(page, "Group").locator(".bisel-lit-print").first();
  await picture.scrollIntoViewIfNeeded();
  const box = (await picture.boundingBox())!;
  const part = (across: number, down: number) => pixels(page, { x: Math.round(box.x + box.width * across), y: Math.round(box.y + box.height * down), width: 24, height: 24 }).then(mean);
  const [near, far] = [await part(0.2, 0.2), await part(0.75, 0.75)];
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.move(box.x + box.width * 0.2 + 12, box.y + box.height * 0.2 + 12);
  await page.waitForTimeout(700);
  expect(await part(0.2, 0.2)).toBeGreaterThan(near * 1.08);
  expect(await part(0.75, 0.75)).toBeLessThan(far);
});

test("however far a shadow goes, what it's in gets no larger", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, "/components/lit/");
  const plate = demo(page, "Group");
  // In the least it can lie in: something that scrolls, with nothing round the cards.
  const bare = (element: Element) => Object.assign((element as HTMLElement).style, { overflow: "auto", padding: "0" });
  await plate.evaluate(bare);
  const sizes = () => plate.evaluate((element) => [document.documentElement.scrollWidth, document.documentElement.scrollHeight, element.scrollWidth, element.scrollHeight]);
  const before = await sizes();
  const card = plate.locator(".bisel-lit").first();
  await card.evaluate((element) => (element.dataset.height = "4"));
  for (const [across, down] of [[0.02, 0.05], [0.98, 0.95]]) {
    await point(page, card, across, down);
    await expect(card).toHaveAttribute("data-lit", "");
    await page.waitForTimeout(400);
    const now = await sizes();
    expect(now.filter((size, index) => size > before[index]), now.join()).toEqual([]);
  }

  await open(page, "/components/tilt/");
  const box = demo(page, "Depth");
  await box.evaluate(bare);
  const size = () => box.evaluate((element) => [element.scrollWidth, element.scrollHeight]);
  const still = await size();
  await point(page, box.locator(".bisel-tilt"), 0.95, 0.05);
  await expect(box.locator(".bisel-tilt")).toHaveAttribute("data-leaning", "");
  await page.waitForTimeout(400);
  const [wide, long] = await size();
  expect(wide).toBeLessThanOrEqual(still[0]);
  // Firefox forgets, once a thing has moved, that what holds it takes no notice. A card that leans is a few pixels longer there.
  expect(long).toBeLessThanOrEqual(still[1] + (browserName === "firefox" ? 48 : 0));
});

test("in a group it goes from one card to the next across what they lie on", async ({ page }) => {
  await open(page, "/components/lit/");
  const group = demo(page, "Group").locator(".bisel-lit-group");
  const cards = group.locator(".bisel-lit");
  const box = (await cards.first().boundingBox())!;
  await cards.first().scrollIntoViewIfNeeded();
  const now = (await cards.first().boundingBox())!;
  await page.mouse.move(now.x + box.width - 30, now.y + box.height);
  await page.mouse.move(now.x + box.width - 20, now.y + box.height + 8);
  // Between them it's on the ground, and on the edges of both sides.
  await expect(group).toHaveAttribute("data-lit", "");
  await expect(cards.first()).toHaveAttribute("data-lit", "");
  await expect(cards.nth(3)).toHaveAttribute("data-lit", "");
});

test("a finger brings the light and takes it away again", async ({ page }) => {
  await open(page, "/components/lit/");
  const card = demo(page, "Group").locator(".bisel-lit").first();
  const at = await middle(card);
  const finger = (type: string) => card.evaluate((element, [kind, x, y]) => element.dispatchEvent(new PointerEvent(kind as string, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: "touch", clientX: x as number, clientY: y as number })), [type, at.x, at.y]);
  await finger("pointerdown");
  await expect(card).toHaveAttribute("data-lit", "");
  await finger("pointerup");
  await expect(card).not.toHaveAttribute("data-lit");
});

test("a finger that scrolls past lights nothing and tilts nothing", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Only here can a finger be sent that the page itself scrolls under");
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const fingers = await context.newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => fingers.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  for (const [path, name, what, sign] of [["tilt", "Foils", ".bisel-tilt", "data-leaning"], ["lit", "Group", ".bisel-lit", "data-lit"]]) {
    await open(page, `/components/${path}/`);
    const card = demo(page, name).locator(what).first();
    const { x, y } = await middle(card, 0.3, 0.8);
    await card.evaluate((element, attribute) => {
      const seen = Object.assign(window, { seen: 0 });
      new MutationObserver(() => seen.seen++).observe(element, { attributeFilter: [attribute] });
    }, sign);
    const from = await page.evaluate(() => scrollY);
    for (const slow of [8, 45]) {
      await finger("touchStart", x, y);
      for (let step = 1; step <= 10; step++) {
        await page.waitForTimeout(slow);
        await finger("touchMove", x + 1, y - step * 8);
      }
      await finger("touchEnd");
    }
    expect(await page.evaluate(() => scrollY), path).toBeGreaterThan(from + 60);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as unknown as { seen: number }).seen), path).toBe(0);

    // Laid on it and kept there, it does.
    const at = await middle(card);
    await finger("touchStart", at.x, at.y);
    await expect(card).toHaveAttribute(sign, "");
    await finger("touchEnd");
    await expect(card).not.toHaveAttribute(sign);
  }
  await context.close();
});

test("from the keyboard the light is where the focus is", async ({ page, browserName }) => {
  await open(page, "/components/lit/");
  const beams = demo(page, "Beams");
  const card = beams.locator(".bisel-lit").first();
  await card.scrollIntoViewIfNeeded();
  await beams.getByRole("button", { name: "Send" }).focus();
  // Safari goes from button to button only with this key held.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(beams.getByRole("button", { name: "Start" })).toBeFocused();
  await expect(beams.locator(".bisel-lit").nth(1)).toHaveAttribute("data-lit", "");
  await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
  await expect(card).toHaveAttribute("data-lit", "");
});

test("a card leans to the hand, and nothing is left on it afterwards", async ({ page }) => {
  await open(page, "/components/tilt/");
  const card = demo(page, "Foils").locator(".bisel-tilt").first();
  const plane = card.locator(".bisel-tilt-plane");
  const words = card.getByText("The Lamp");
  const turn = () => plane.evaluate((element) => element.style.transform);
  await point(page, card, 0.9, 0.1);
  await expect.poll(async () => Number(/rotateY\((-?[\d.]+)rad/.exec(await turn())?.[1])).toBeGreaterThan(0.1);
  expect(Number(/rotateX\((-?[\d.]+)rad/.exec(await turn())?.[1])).toBeGreaterThan(0.05);
  // The name stands higher than the card, so it has slid over it.
  expect(await words.evaluate((element) => (element.closest("[data-depth]") as HTMLElement).style.transform)).toContain("scale(1.0");
  await page.mouse.move(2, 2);
  await expect.poll(turn).toBe("");
  expect(await words.evaluate((element) => (element.closest("[data-depth]") as HTMLElement).style.transform)).toBe("");
  await expect(card).not.toHaveAttribute("data-leaning");
  await expect(card).not.toHaveAttribute("data-moving");
});

test("a card comes back without swinging in a settled theme, and once past it in a lively one, and never goes under the page", async ({ page }) => {
  await open(page, "/components/tilt/");
  const card = demo(page, "Foils").locator(".bisel-tilt").first();
  const back = async (lively: number) => {
    await card.evaluate((element, lively) => element.style.setProperty("--bisel-lively", String(lively)), lively);
    await point(page, card, 0.92, 0.5);
    await page.waitForTimeout(900);
    await card.evaluate((element) => {
      const plane = element.querySelector<HTMLElement>(".bisel-tilt-plane")!;
      const seen: number[][] = Object.assign(window, { seen: [] }).seen;
      new MutationObserver(() => {
        const at = /translateZ\((-?[\d.]+)px\) rotateX\((-?[\d.]+)rad\) rotateY\((-?[\d.]+)rad/.exec(plane.style.transform);
        if (at) seen.push(at.slice(1).map(Number));
      }).observe(plane, { attributeFilter: ["style"] });
    });
    await page.mouse.move(2, 2);
    await expect(card).not.toHaveAttribute("data-leaning");
    const seen = await page.evaluate(() => (window as unknown as { seen: number[][] }).seen);
    return { lowest: Math.min(...seen.map(([up]) => up)), past: Math.min(...seen.map(([, , across]) => across)), from: Math.max(...seen.map(([, , across]) => across)) };
  };
  const settled = await back(0);
  expect(settled.from).toBeGreaterThan(0.1);
  expect(settled.past).toBeGreaterThan(-0.002);
  expect(settled.lowest).toBeGreaterThanOrEqual(0);
  const lively = await back(2);
  expect(lively.past).toBeLessThan(-0.01);
  expect(lively.past).toBeGreaterThan(-lively.from / 3);
  expect(lively.lowest).toBeGreaterThanOrEqual(0);
});

test("from the keyboard a card that leans is lit where the focus is, and lies still", async ({ page }) => {
  await open(page, "/components/tilt/");
  const card = demo(page, "Foils").locator(".bisel-tilt").first();
  await card.scrollIntoViewIfNeeded();
  await page.keyboard.press("Tab");
  await card.locator(".bisel-tilt-plane").evaluate((element) => {
    const button = element.appendChild(Object.assign(document.createElement("button"), { textContent: "Turn over" }));
    button.style.cssText = "position: absolute; inset-inline-end: 0; bottom: 0";
    button.focus();
  });
  await expect(card).toHaveAttribute("data-still", "");
  const light = await card.locator(".bisel-foil").evaluate(({ style }) => ["--x", "--y", "--lift"].map((name) => Number(style.getPropertyValue(name))));
  expect(light[0]).toBeGreaterThan(0.3);
  expect(light[1]).toBeGreaterThan(0.7);
  expect(light[2]).toBe(1);
  const [plane, whole] = [(await card.locator(".bisel-tilt-plane").boundingBox())!, (await card.boundingBox())!];
  for (const side of ["x", "y", "width", "height"] as const) expect(plane[side]).toBeCloseTo(whole[side], 1);
  await card.getByRole("button").evaluate((element) => element.blur());
  await expect(card).not.toHaveAttribute("data-leaning");
});

test("a beam runs once round what changed, and goes round while something works", async ({ page }) => {
  // Where each light was sent from, as a share of its edge.
  await page.addInitScript(() => {
    const sent: { x: number; y: number }[] = Object.assign(window, { sent: [] }).sent;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const edge = this.closest<HTMLElement>(".bisel-beam");
      const first = Array.isArray(frames) ? String(frames[0].transform ?? "") : "";
      if (edge && first) {
        const [x, y] = first.match(/-?[\d.]+/g)!.map(Number);
        sent.push({ x: x / edge.offsetWidth, y: y / edge.offsetHeight });
      }
      return animate.call(this, frames, options);
    };
  });
  await open(page, "/components/lit/");
  const beams = demo(page, "Beams");
  const sent = () => page.evaluate(() => (window as unknown as { sent: { x: number; y: number }[] }).sent);
  const running = (index: number) => beams.locator(".bisel-beam").nth(index).evaluate((element) => element.getAnimations({ subtree: true }).filter((each) => each.playState === "running").length);
  await beams.scrollIntoViewIfNeeded();
  expect(await sent()).toEqual([]);
  await beams.getByRole("button", { name: "Send" }).click();
  await expect(beams.getByText("Sent once")).toBeVisible();
  // It set off from the button, at the bottom and nearer the end, once, and that was all.
  await expect.poll(async () => (await sent()).length).toBe(10);
  const [from] = await sent();
  expect(from.y).toBeGreaterThan(0.7);
  expect(from.x).toBeGreaterThan(0.7);
  await expect.poll(() => running(0), { timeout: 8000 }).toBe(0);
  expect((await sent()).length).toBe(10);

  await beams.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(3000);
  expect(await running(1)).toBeGreaterThan(5);
  await beams.getByRole("button", { name: "Stop" }).click();
  await expect.poll(() => running(1)).toBe(0);
});

test("with less motion the light still falls and nothing leans or runs", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/components/tilt/");
  const card = demo(page, "Foils").locator(".bisel-tilt").first();
  await point(page, card, 0.9, 0.1);
  await expect(card).toHaveAttribute("data-leaning", "");
  const [plane, whole] = [(await card.locator(".bisel-tilt-plane").boundingBox())!, (await card.boundingBox())!];
  for (const side of ["x", "y", "width", "height"] as const) expect(plane[side]).toBeCloseTo(whole[side], 1);
  expect(Number(await card.locator(".bisel-foil").evaluate((element) => (element as HTMLElement).style.getPropertyValue("--x")))).toBeGreaterThan(0.5);

  await open(page, "/components/lit/");
  const beam = demo(page, "Beams").locator(".bisel-beam").first();
  await demo(page, "Beams").getByRole("button", { name: "Send" }).click();
  await expect(beam).toHaveAttribute("data-whole", "");
  await expect(beam).not.toHaveAttribute("data-whole", { timeout: 4000 });
});

test("a picture throws its colours on the wall, and a film only while it plays", async ({ page }) => {
  await countFrames(page);
  await open(page, "/components/aura/");
  const wall = demo(page, "Wall").locator(".bisel-aura canvas");
  await wall.scrollIntoViewIfNeeded();
  await expect(wall).toHaveAttribute("data-lit", "");
  const middleOf = () => wall.evaluate((canvas) => [...(canvas as HTMLCanvasElement).getContext("2d")!.getImageData(16, 10, 1, 1).data.slice(0, 3)]);
  const [red, , blue] = await middleOf();
  expect(red).toBeGreaterThan(blue);
  await demo(page, "Wall").getByText("Lamp", { exact: true }).click();
  await expect.poll(async () => (await middleOf()).join(), { timeout: 4000 }).not.toBe([red, blue].join());

  await demo(page, "Film").scrollIntoViewIfNeeded();
  await rests(page);
});

test("the light on the wall has a layer, or Safari leaves half of it as it was", async ({ page }) => {
  await open(page, "/components/aura/");
  // A screenshot draws the page again and hides it, so this asks for the layer and not for the colours.
  for (const light of await page.locator(".bisel-aura-light").all()) expect(await light.evaluate((canvas) => getComputedStyle(canvas).transform)).not.toBe("none");
  expect(await page.locator(".bisel-aura-light").count()).toBeGreaterThan(1);
});

test("the light on the wall is the film's, and not an icon's that comes before it", async ({ page }) => {
  await open(page, "/components/aura/");
  const aura = demo(page, "Film").locator(".bisel-aura");
  const wall = aura.locator(".bisel-aura-light");
  await aura.scrollIntoViewIfNeeded();
  await expect(wall).toHaveAttribute("data-lit", "");
  const colours = () => wall.evaluate((canvas) => [...(canvas as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 32, 20).data]);
  const before = await colours();
  // A mark in the corner, as large as they get, and something is loaded: it looks again at what it's lit by.
  await aura.evaluate((element) => {
    const mark = document.createElement("div");
    mark.innerHTML = '<svg viewBox="0 0 24 24" width="96" height="96" style="position:absolute;top:0"><rect width="24" height="24" fill="red"/></svg>';
    element.children[1].before(mark);
    mark.dispatchEvent(new Event("load"));
  });
  await page.waitForTimeout(700);
  const after = await colours();
  expect(Math.max(...after.map((value, index) => Math.abs(value - before[index])))).toBeLessThan(6);
});

/** The lamp on the desk in the guide, and the card in the middle of it. */
const theDesk = (page: Page) => {
  const desk = page.locator("figure .bisel-lit-group").first();
  const lamp = desk.getByRole("slider", { name: "Lamp", exact: true });
  const at = async () => { const box = (await lamp.boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
  const carry = async (across: number, down: number) => {
    const [from, box] = [await at(), (await desk.boundingBox())!];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(box.x + across, box.y + down, { steps: 8 });
    await page.mouse.up();
  };
  return { desk, lamp, at, carry, sheet: desk.locator('.bisel-lit:has(> p:text-is("Glass")), .bisel-lit:has(> p:text-is("Solid")), .bisel-lit:has(> p:text-is("Metal"))') };
};

test("the desk: one lamp, and everything on it agrees", async ({ page }) => {
  await open(page, "/docs/light/");
  const { desk, lamp, at, carry, sheet } = theDesk(page);
  const shadow = () => sheet.locator(".bisel-lamp-shadow").first().evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).e);
  // It starts to the right of the sheet, so the shadow is to the left.
  await expect.poll(shadow).toBeLessThan(-8);
  await expect(lamp).toHaveAttribute("aria-valuetext", "Right of the card, near the top");

  // Dragged across, the shadow swings over.
  await carry(60, 200);
  const box = (await desk.boundingBox())!;
  const to = await at();
  expect(Math.hypot(to.x - box.x - 60, to.y - box.y - 200)).toBeLessThan(3);
  await expect.poll(shadow).toBeGreaterThan(8);
  await expect(lamp).toHaveAttribute("aria-valuetext", "Left of the card, halfway down");

  // The keys do the same.
  await lamp.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => Math.round((await at()).x - to.x)).toBe(120);

  await page.getByRole("radio", { name: "Metal" }).check({ force: true });
  await page.getByRole("slider", { name: "Height" }).fill("0");
  await expect(desk.getByText("Lying flat, with a soft shadow.")).toBeVisible();
  await expect(page.locator("figure code").first()).toHaveText('<Surface material="metal" height={0} cast="soft" />');
  // Lying flat it has none.
  await expect.poll(async () => Math.abs(await shadow())).toBe(0);

  // Moving the sun puts the lamp out, and touching the lamp lights it again.
  await page.getByRole("slider", { name: "Where the sun is" }).fill("0.5");
  await expect(page.getByRole("radio", { name: "Sun", exact: true }).last()).toBeChecked();
  await expect(sheet).not.toHaveAttribute("data-lit");
  await lamp.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(sheet).toHaveAttribute("data-lit", "");

  // Out of sight, the lamp is in the hand again.
  const card = page.locator(".bisel-lit").filter({ hasText: "Finished this year" });
  await point(page, card);
  await expect(card).toHaveAttribute("data-lit", "");
});

test("no shadow falls towards the lamp, whichever it is and wherever the sun stands", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "/docs/light/");
  const { desk, carry, sheet } = theDesk(page);
  await page.getByRole("radio", { name: "Solid", exact: true }).check({ force: true });
  // To the right of the card and in the middle of its height, clear of everything else.
  const [ground, box] = [(await desk.boundingBox())!, (await sheet.boundingBox())!];
  await carry(box.x - ground.x + box.width + 90, box.y - ground.y + box.height / 2);
  const strips = async () => {
    const rows = await pixels(page, { x: Math.round(box.x) - 28, y: Math.round(box.y + box.height) - 50, width: Math.round(box.width) + 56, height: 8 });
    return [rows.map((row) => row.slice(-26)), rows.map((row) => row.slice(0, 26))];
  };
  const put = (away: boolean) => sheet.locator(":scope > .bisel-lamp-cast").evaluate((element, away) => (element.style.visibility = away ? "hidden" : ""), away);
  const wrong: string[] = [];
  for (const cast of ["Soft", "Crisp", "Long", "Deep", "Hard"]) {
    await page.getByRole("radio", { name: cast }).check({ force: true });
    for (const sun of [-1, 1]) {
      await desk.evaluate((element, sun) => element.style.setProperty("--bisel-sun", String(sun)), sun);
      await page.mouse.move(2, 2);
      await page.waitForTimeout(350);
      const drawn = await strips();
      await put(true);
      const without = await strips();
      await put(false);
      const [towards, away] = drawn.map((strip, side) => mean(without[side]) - mean(strip));
      if (away < 1.5 || towards > away * 0.25) wrong.push(`${cast}, sun ${sun}: ${towards.toFixed(1)} darker towards the lamp and ${away.toFixed(1)} away from it`);
    }
  }
  expect(wrong).toEqual([]);
});

test("on a phone the card and what changes it are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, "/docs/light/");
  const { sheet } = theDesk(page);
  const header = await page.locator("header").first().evaluate((element) => (["sticky", "fixed"].includes(getComputedStyle(element).position) ? element.getBoundingClientRect().height : 0));
  for (const [knob, control] of [["Height", page.getByRole("slider", { name: "Height" })], ["Sun", page.getByRole("slider", { name: "Where the sun is" })], ["Material", page.getByRole("radio", { name: "Paper" })], ["Shadow", page.getByRole("radio", { name: "Neon" })]] as const) {
    await page.getByRole("radiogroup", { name: "What to change" }).getByText(knob, { exact: true }).click();
    await control.evaluate((element) => element.scrollIntoView({ block: "end" }));
    await page.evaluate(() => scrollBy(0, 16));
    const [card, hand] = [(await sheet.boundingBox())!, (await control.boundingBox())!];
    expect(card.y, knob).toBeGreaterThanOrEqual(header);
    expect(hand.y + hand.height, knob).toBeLessThanOrEqual(664);
    expect(hand.y, knob).toBeGreaterThan(card.y + card.height);
  }
});

test("no page of it is wider than a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/docs/light/", "/components/surface/", "/components/lit/", "/components/tilt/", "/components/aura/"]) {
    await open(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test("what’s made of something has a plain ground and an outline in forced colours", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours");
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "/components/surface/");
  const glass = demo(page, "Materials").locator('[data-material="glass"]');
  const look = await glass.evaluate((element) => { const { backgroundColor, borderTopWidth } = getComputedStyle(element); return { backgroundColor, borderTopWidth }; });
  expect(look.borderTopWidth).toBe("1px");
  expect(look.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  await expect(glass.locator(".bisel-stuff")).toBeHidden();
});

test("in forced colours a card that leans has an outline, and what's stamped on it is still a drawing", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours");
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "/components/tilt/");
  const card = demo(page, "Foils").locator(".bisel-tilt").first();
  const [outline, words] = await card.locator(".bisel-tilt-plane").evaluate((element) => { const { borderTopWidth, borderTopStyle, borderTopColor, color } = getComputedStyle(element); return [`${borderTopWidth} ${borderTopStyle}`, borderTopColor === color]; });
  expect(outline).toBe("1px solid");
  expect(words).toBe(true);
  await expect(card.getByText("The Lamp")).toBeVisible();
  await expect(card.locator(".bisel-foil")).toBeVisible();
  await point(page, card);
  for (const gone of ["glare", "edge", "shade"]) await expect(card.locator(`.bisel-tilt-${gone}`)).toBeHidden();

  // And a picture on a lit card isn't behind that card's ground.
  await open(page, "/components/lit/");
  const picture = demo(page, "Group").locator(".bisel-lit-print").first();
  await picture.scrollIntoViewIfNeeded();
  const box = (await picture.boundingBox())!;
  const [row] = await pixels(page, { x: Math.round(box.x + 20), y: Math.round(box.y + box.height / 2), width: Math.round(box.width - 40), height: 1 });
  expect(new Set(row.map(String)).size).toBeGreaterThan(5);
});
