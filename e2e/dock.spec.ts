import { expect, test, type Locator, type Page } from "@playwright/test";

/* The bars that stay: a dock, a tab bar and a rail, by mouse, by finger, from the keyboard and read out. */

const open = async (page: Page, slug: string) => {
  await page.goto(`/bisel/components/${slug}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
const middle = async (locator: Locator) => {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** A finger put down on an element and taken along, a frame at a time. `null` lifts it. */
const finger = (on: Locator, points: ([number, number] | null)[]) =>
  on.evaluate(async (element, points) => {
    let last = points[0]!;
    const fire = (type: string, [clientX, clientY]: [number, number], to: EventTarget) => to.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX, clientY, buttons: type === "pointerup" ? 0 : 1 }));
    fire("pointerdown", last, element);
    for (const point of points.slice(1)) {
      await new Promise(requestAnimationFrame);
      if (point) fire("pointermove", (last = point), window);
      else fire("pointerup", last, window);
    }
  }, points);
/** Until it's where it was the last time it was looked at. */
const settled = async (locator: Locator) => {
  let last = "";
  await expect.poll(async () => {
    const now = JSON.stringify(await locator.boundingBox());
    const same = now === last;
    last = now;
    return same;
  }, { intervals: [120] }).toBe(true);
};
const along = (from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) => Array.from({ length: steps + 1 }, (_, index) => [from.x + ((to.x - from.x) * index) / steps, from.y + ((to.y - from.y) * index) / steps] as [number, number]);

test("a dock swells under the pointer, its edges stay where they should, and it lies flat again", async ({ page }) => {
  await open(page, "dock");
  const dock = demo(page, "Many").getByRole("navigation");
  await dock.scrollIntoViewIfNeeded();
  const places = dock.getByRole("button");
  await expect(places).toHaveCount(20);
  const flat = await boxOf(places.nth(10));
  await page.mouse.move(flat.x + flat.width / 2, flat.y + flat.height / 2);
  await expect.poll(async () => (await boxOf(places.nth(10))).width / flat.width).toBeGreaterThan(1.8);
  const [near, far] = [await boxOf(places.nth(11)), await boxOf(places.nth(19))];
  expect(near.width).toBeGreaterThan(far.width * 1.3);
  // What's pointed at is still what's under the pointer, and it says its name.
  await expect(dock.locator("[data-hot]").getByRole("button")).toHaveAccessibleName((await places.nth(10).textContent())!);
  await expect(dock.locator("[data-hot] .bisel-dock-label")).toBeVisible();

  // Run along it: neighbours always touch, and its two ends never go past where they're allowed to.
  const frame = await boxOf(dock);
  const seen = await dock.evaluate(async (element, y) => {
    const cells = [...element.querySelectorAll(".bisel-dock-place")];
    const [low, high] = ["low", "high"].map((end) => element.querySelector(`[data-end=${end}] > .bisel-dock-face`)!);
    const list = element.querySelector("ul")!.getBoundingClientRect();
    let [gap, out] = [0, 0];
    for (let step = 0; step <= 40; step++) {
      const x = list.left + 1 + ((list.width - 2) * step) / 40;
      element.querySelector(".bisel-dock-stand")!.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y, pointerType: "mouse" }));
      await new Promise(requestAnimationFrame);
      const boxes = cells.map((cell) => cell.getBoundingClientRect());
      for (let index = 1; index < boxes.length; index++) gap = Math.max(gap, Math.abs(boxes[index].left - boxes[index - 1].right));
      out = Math.max(out, element.getBoundingClientRect().left - low.getBoundingClientRect().left, high.getBoundingClientRect().right - element.getBoundingClientRect().right);
    }
    return { gap, out };
  }, flat.y + flat.height / 2);
  expect(seen.gap).toBeLessThan(0.1);
  expect(seen.out).toBeLessThan(1);
  expect(frame.width).toBeGreaterThan(0);

  await page.mouse.move(5, 5);
  await expect(dock).not.toHaveAttribute("data-live", "");
  expect(Math.abs((await boxOf(places.nth(10))).x - flat.x)).toBeLessThan(0.5);
});

test("what's pressed in a dock opens, says where you are, and asks while it's on its way", async ({ page }) => {
  await open(page, "dock");
  const dock = demo(page, "Desk").getByRole("navigation", { name: "Desk" });
  const talk = dock.getByRole("button", { name: "Talk" });
  await talk.scrollIntoViewIfNeeded();
  await expect(dock.getByRole("button", { name: "Places" })).toHaveAttribute("aria-current", "page");
  const at = await middle(talk);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(talk).toHaveAttribute("aria-current", "page");
  const mark = dock.locator("[data-id=talk] .bisel-dock-mark");
  await expect(mark).toHaveAttribute("data-asking", "true");
  await expect(mark).toHaveAttribute("data-open", "true");
  await expect(mark).not.toHaveAttribute("data-asking", "true");
  await expect(dock.getByRole("button", { name: /Post/ })).toHaveAccessibleName(/3/);
});

test("a dock's order is changed by dragging, and with Alt and an arrow", async ({ page }) => {
  await open(page, "dock");
  const dock = demo(page, "Desk").getByRole("navigation", { name: "Desk" });
  await dock.scrollIntoViewIfNeeded();
  const order = () => dock.locator("li[data-id]").evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.id).join(" "));
  expect(await order()).toBe("places post talk day clock pictures songs notes folder bin");
  const [from, to] = [await middle(dock.locator("[data-id=places]")), await middle(dock.locator("[data-id=day]"))];
  await page.mouse.move(from.x + 9, from.y - 6);
  const icon = dock.locator("[data-id=places] .bisel-dock-body");
  await expect.poll(async () => (await boxOf(icon)).width).toBeGreaterThan(60);
  await settled(icon);
  const taken = await middle(icon);
  await page.mouse.down();
  await page.mouse.move(from.x + 19, from.y - 26, { steps: 3 });
  await expect(dock.locator("[data-held]")).toHaveCount(1);
  // It hangs from where it was taken by.
  await expect.poll(async () => { const now = await middle(icon); return Math.hypot(now.x - taken.x - 10, now.y - taken.y + 20); }).toBeLessThan(1);
  await page.mouse.move(to.x, to.y - 30, { steps: 10 });
  await page.mouse.up();
  await expect.poll(order).toBe("post talk day places clock pictures songs notes folder bin");
  // Putting it down isn't pressing it, and the first one still has its place.
  await expect(dock.locator("[data-held]")).toHaveCount(0);
  await page.mouse.move(5, 5);
  await expect(dock).not.toHaveAttribute("data-live", "");

  await dock.getByRole("button", { name: "Places" }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await expect.poll(order).toBe("post talk day clock places pictures songs notes folder bin");
  await expect(dock.getByRole("button", { name: "Places" })).toBeFocused();
  await expect(dock.getByRole("status")).toContainText("Places");
  await page.keyboard.press("Home");
  await expect(dock.getByRole("button", { name: /Post/ })).toBeFocused();
  // Said without a pointer too.
  await expect(dock.locator("[data-id=post] .bisel-dock-label")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(dock.getByRole("button", { name: "Bin" })).toBeFocused();
  // There's nowhere further along its own stretch.
  await page.keyboard.press("Alt+ArrowRight");
  expect(await order()).toBe("post talk day clock places pictures songs notes folder bin");
});

test("a name in a dock is where its icon is, whoever asked for it before", async ({ page }) => {
  await open(page, "dock");
  const dock = demo(page, "Desk").getByRole("navigation", { name: "Desk" });
  const post = dock.locator("[data-id=post]");
  await post.scrollIntoViewIfNeeded();
  const flat = await boxOf(post);
  await page.mouse.move(flat.x + 8, flat.y + 20, { steps: 4 });
  await expect(dock).toHaveAttribute("data-live", "");
  await settled(post.locator(".bisel-dock-body"));
  await page.mouse.move(5, 5);
  await expect(dock).not.toHaveAttribute("data-live", "");
  await dock.getByRole("button", { name: "Places" }).focus();
  await page.keyboard.press("ArrowRight");
  const label = post.locator(".bisel-dock-label");
  await expect(label).toBeVisible();
  await expect.poll(async () => Math.abs((await middle(label)).x - (await middle(post.locator(".bisel-dock-body"))).x)).toBeLessThanOrEqual(1);
  const [above, icon] = [await boxOf(label), await boxOf(post.locator(".bisel-dock-body"))];
  expect(icon.y - above.y - above.height).toBeGreaterThan(0);
  expect(icon.y - above.y - above.height).toBeLessThan(16);
});

test("a dock longer than a phone keeps its icons big enough for a thumb, and all of it can be reached", async ({ page, browser, browserName, baseURL }) => {
  // One of the three can't be told that it's a phone.
  if (browserName !== "firefox") {
    const phone = await browser.newPage({ baseURL, viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
    await open(phone, "dock");
    for (const name of ["Desk", "Everything"]) expect((await boxOf(phone.getByRole("navigation", { name }).locator("li[data-id]").nth(2))).width, name).toBeGreaterThanOrEqual(27);
    await phone.close();
  }
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "dock");
  const dock = page.getByRole("navigation", { name: "Everything" });
  await dock.scrollIntoViewIfNeeded();
  const items = dock.locator("li[data-id]");
  const frame = await boxOf(dock);
  const inside = async (item: Locator) => { const box = await boxOf(item); return box.x >= frame.x - 1 && box.x + box.width <= frame.x + frame.width + 1; };
  const many = await items.count();
  expect((await boxOf(items.nth(3))).width).toBeGreaterThanOrEqual(19);
  const y = (await middle(items.first())).y;
  const stand = dock.locator(".bisel-dock-stand");
  for (const [to, last] of [[frame.x + frame.width - 16, many - 1], [frame.x + 16, 0]]) {
    await finger(stand, along({ x: frame.x + frame.width / 2, y }, { x: to, y }, 20));
    const end = items.nth(last);
    await expect(end).toHaveAttribute("data-hot", "");
    await settled(end.locator(".bisel-dock-body"));
    expect((await boxOf(end.locator(".bisel-dock-body"))).width).toBeGreaterThan(30);
    expect(await inside(end.locator(".bisel-dock-body"))).toBe(true);
    // Lifted well above it, nothing's chosen.
    await stand.evaluate((_, { x, y }) => { for (const type of ["pointermove", "pointerup"]) window.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y })); }, { x: to, y: y - 300 });
    await expect(dock).not.toHaveAttribute("data-live", "");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a finger slid along a dock opens what it's let go on, and away from it nothing", async ({ page }) => {
  await open(page, "dock");
  const dock = demo(page, "Desk").getByRole("navigation", { name: "Desk" });
  await dock.scrollIntoViewIfNeeded();
  const stand = dock.locator(".bisel-dock-stand");
  const [from, to] = [await middle(dock.locator("[data-id=places]")), await middle(dock.locator("[data-id=songs]"))];
  await finger(stand, along(from, to));
  // It's drawn a frame after the finger was there.
  await settled(dock.locator("[data-id=songs] .bisel-dock-body"));
  await expect(dock.locator("[data-hot]")).toHaveCount(1);
  const name = await dock.locator("[data-hot]").getAttribute("data-id");
  await stand.evaluate((_, { x, y }) => window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, pointerType: "touch", clientX: x, clientY: y })), to);
  await expect(dock.locator(`[data-id=${name}] button`)).toHaveAttribute("aria-current", "page");
  await finger(stand, [...along(from, { x: from.x + 60, y: from.y }), ...along({ x: from.x + 60, y: from.y }, { x: from.x + 60, y: from.y - 200 }), null]);
  await expect(dock.locator(`[data-id=${name}] button`)).toHaveAttribute("aria-current", "page");
  await expect(dock).not.toHaveAttribute("data-live", "");
});

const bars = [["Lamp", "today"], ["Float", "walks"], ["Notch", "talk"], ["Blocks", "walks"]] as const;

test("what shows where you are gets there in every kind of tab bar", async ({ page }) => {
  await open(page, "tab-bar");
  for (const [name] of bars) {
    const bar = demo(page, name).getByRole("navigation");
    await bar.scrollIntoViewIfNeeded();
    // Once each, however many copies of the row there are to look at.
    await expect(bar.getByRole("button", { name: "You" })).toHaveCount(1);
    await bar.getByRole("button", { name: "You" }).click();
    await expect(bar.locator("[aria-current=page]")).toHaveText("You");
    const cell = await middle(bar.getByRole("button", { name: "You" }));
    if (name === "Lamp" || name === "Notch") {
      const piece = bar.locator(name === "Lamp" ? ".bisel-tabbar-lamp" : ".bisel-tabbar-ball");
      await expect.poll(async () => Math.abs((await middle(piece)).x - cell.x)).toBeLessThan(1);
    }
    if (name === "Float") {
      const path = () => bar.locator(".bisel-tabbar-over").evaluate((element) => element.style.clipPath.match(/-?[\d.]+/g)!.map(Number));
      const row = await boxOf(bar.locator("ul"));
      // Half way between its ends, as they're drawn.
      await expect.poll(async () => {
        const numbers = await path();
        return Math.abs(numbers[0] - (cell.x - row.x)) < 40;
      }).toBe(true);
    }
    if (name === "Blocks") await expect.poll(async () => (await boxOf(bar.getByRole("button", { name: "You" }))).y - (await boxOf(bar.getByRole("button", { name: "Today" }))).y).toBeCloseTo(4, 0);
  }
});

test("a tab bar takes no room but its own, is all gone when it goes, and a count stays with its place", async ({ page }) => {
  await open(page, "tab-bar");
  for (const [name] of bars) {
    const bar = demo(page, name).getByRole("navigation");
    await bar.scrollIntoViewIfNeeded();
    const seen = await bar.evaluate(async (element: HTMLElement) => {
      const { scrollHeight, clientHeight, scrollWidth, clientWidth } = element.offsetParent!;
      const foot = element.offsetParent!.getBoundingClientRect().bottom;
      const over: number[] = [];
      for (const safe of ["0px", "34px"]) {
        element.style.setProperty("--safe", safe);
        element.setAttribute("data-at-once", "");
        element.setAttribute("data-away", "");
        await new Promise(requestAnimationFrame);
        const parts = [...element.querySelectorAll(".bisel-tabbar-body, .bisel-tabbar-ball, .bisel-place-badge")].map((part) => part.getBoundingClientRect()).filter((box) => box.width);
        over.push(foot - Math.min(...parts.map((box) => box.top)));
      }
      for (const name of ["data-away", "data-at-once"]) element.removeAttribute(name);
      element.style.removeProperty("--safe");
      return { more: [scrollHeight - clientHeight, scrollWidth - clientWidth], over };
    });
    expect(seen.more, name).toEqual([0, 0]);
    for (const over of seen.over) expect(over, name).toBeLessThanOrEqual(0);
  }
  // Three wait in Talk, and none where the ball goes to.
  const notch = demo(page, "Notch").getByRole("navigation");
  const carried = notch.locator(".bisel-tabbar-carried .bisel-place-badge");
  const ball = notch.locator(".bisel-tabbar-ball");
  await notch.scrollIntoViewIfNeeded();
  await expect(notch.getByRole("button", { name: /Talk/ })).toHaveAccessibleName(/^Talk\s?, 3 new$/);
  const shown = () => carried.evaluateAll((all) => all.filter((each) => { let opacity = 1; for (let at: Element | null = each; at && !at.matches(".bisel-tabbar-ball"); at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity); return opacity > 0.05; }).map((each) => each.textContent));
  await expect.poll(shown).toEqual(["3"]);
  await notch.getByRole("button", { name: "You" }).click();
  await settled(ball);
  expect(await shown()).toEqual([]);
});

test("a finger takes the selection along, and it stays where it's let go", async ({ page }) => {
  await open(page, "tab-bar");
  for (const name of ["Lamp", "Notch", "Float", "Blocks"]) {
    const bar = demo(page, name).getByRole("navigation");
    await bar.scrollIntoViewIfNeeded();
    const row = bar.locator("ul");
    const [from, to] = [await middle(bar.getByRole("button", { name: "Today" })), await middle(bar.getByRole("button", { name: "You" }))];
    await finger(row, along(from, to, 14));
    await expect(bar.locator("li[data-on]")).toHaveAttribute("data-id", "you");
    // Nothing has been chosen until it's let go.
    await expect(bar.getByRole("button", { name: "You" })).not.toHaveAttribute("aria-current", "page");
    if (name === "Lamp") await expect.poll(async () => Math.abs((await middle(bar.locator(".bisel-tabbar-lamp"))).x - to.x)).toBeLessThan(1);
    await row.evaluate((_, { x, y }) => window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, pointerType: "touch", clientX: x, clientY: y })), to);
    await expect(bar.getByRole("button", { name: "You" })).toHaveAttribute("aria-current", "page");
  }
});

test("a tab bar from the keyboard: from one to the next, and there at once", async ({ page }) => {
  await open(page, "tab-bar");
  const bar = demo(page, "Lamp").getByRole("navigation");
  await bar.getByRole("button", { name: "Today" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(bar.getByRole("button", { name: "You" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { name: "You" })).toHaveAttribute("aria-current", "page");
  const to = await middle(bar.getByRole("button", { name: "You" }));
  expect(Math.abs((await middle(bar.locator(".bisel-tabbar-lamp"))).x - to.x)).toBeLessThan(1);
});

test("a tab bar goes while the page is read and comes back at the first scroll up", async ({ page }) => {
  await open(page, "tab-bar");
  const phone = demo(page, "Float");
  const bar = phone.getByRole("navigation");
  // The page round its phone isn't what it's the bar of.
  for (const by of [200, 200, 200]) await page.evaluate((by) => new Promise<void>((heard) => { window.addEventListener("scroll", () => requestAnimationFrame(() => heard()), { once: true }); window.scrollBy(0, by); }), by);
  await expect(bar).not.toHaveAttribute("data-away", "");
  await phone.scrollIntoViewIfNeeded();
  // Each has to have been heard before the next: a browser with much to do makes one scroll of two.
  const scroll = (top: number) => phone.locator(".overflow-y-auto").evaluate((element, top) => new Promise<void>((heard) => {
    element.addEventListener("scroll", () => heard(), { once: true });
    element.scrollTop = top;
  }), top);
  await scroll(30);
  await scroll(260);
  await expect(bar).toHaveAttribute("data-away", "");
  await scroll(200);
  await expect(bar).not.toHaveAttribute("data-away", "");
  await scroll(330);
  await expect(bar).toHaveAttribute("data-away", "");
  // Where the keyboard goes has to be seen.
  await bar.getByRole("button", { name: /Talk/ }).focus();
  await expect(bar).not.toHaveAttribute("data-away", "");
  // And nothing's scrolled to it: it has come to where it's seen.
  expect(await bar.evaluate((element: HTMLElement) => element.offsetParent!.scrollTop)).toBe(0);
});

test("long words keep their names where there's no room to say them", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, "tab-bar");
  const bars = demo(page, "LongWords").getByRole("navigation");
  await expect(bars).toHaveCount(4);
  for (const bar of await bars.all()) {
    await bar.scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute("data-tight", "");
    await expect(bar.getByRole("button")).toHaveCount(5);
    // Also the ones that say nothing now.
    for (const name of [/^Calendario/, /^Configuración/]) await expect(bar.getByRole("button", { name })).toHaveCount(1);
    for (const button of await bar.getByRole("button").all()) expect((await boxOf(button)).height).toBeGreaterThanOrEqual(43);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a rail opens over the page and leaves it where it was, or stays and makes room", async ({ page }) => {
  await open(page, "rail");
  const side = demo(page, "Side");
  const rail = side.getByRole("navigation");
  await side.scrollIntoViewIfNeeded();
  const title = side.getByText("Walks", { exact: true }).last();
  const [before, shut] = [await boxOf(title), await boxOf(rail)];
  const icon = await boxOf(rail.locator("[data-id], li").first());
  await page.mouse.move(shut.x + 30, icon.y + 20);
  await expect(rail).toHaveAttribute("data-peek", "");
  const edge = async () => { const box = await boxOf(rail.locator(".bisel-rail-panel")); return Math.round(box.x + box.width - shut.x); };
  await expect.poll(edge).toBe(248);
  expect((await boxOf(title)).x).toBe(before.x);
  await expect(rail.locator(".bisel-rail-word").first()).toHaveCSS("opacity", "1");
  await page.mouse.move(shut.x + shut.width + 400, icon.y + 20);
  await expect.poll(edge).toBe(64);

  await page.mouse.move(shut.x + 30, icon.y + 20);
  await expect.poll(edge).toBe(248);
  const pin = rail.getByRole("button", { name: "Keep it open" });
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => Math.round((await boxOf(rail)).width)).toBe(248);
  expect((await boxOf(title)).x).toBeGreaterThan(before.x + 150);
  await page.mouse.move(shut.x + shut.width + 400, icon.y + 20);
  await page.waitForTimeout(400);
  expect(await edge()).toBe(248);
  // Let go of, the page goes back, and it stays over it until the pointer has left.
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await expect.poll(async () => Math.round((await boxOf(rail)).width)).toBe(64);
  expect(await edge()).toBe(248);
  await page.mouse.move(shut.x + shut.width + 400, icon.y + 20);
  await expect.poll(edge).toBe(64);
  // One that only its button opens says what that does.
  const other = demo(page, "ByButton").getByRole("navigation");
  await other.getByRole("button", { name: "Show menu" }).locator(".bisel-rail-cell").click();
  await expect(other.getByRole("button", { name: "Hide menu" })).toHaveCount(1);
});

test("a rail from the keyboard: it opens at once, and Esc shuts it", async ({ page }) => {
  await open(page, "rail");
  const rail = demo(page, "Side").getByRole("navigation");
  await rail.getByRole("button", { name: "Today" }).focus();
  await page.keyboard.press("ArrowDown");
  const talk = rail.getByRole("button", { name: /^Talk/ });
  await expect(talk).toBeFocused();
  await expect(talk).toHaveAccessibleName(/^Talk\s?, 3 new$/);
  await expect(rail).toHaveAttribute("data-peek", "");
  await page.keyboard.press("Enter");
  await expect(talk).toHaveAttribute("aria-current", "page");
  // The drop's there already, and only the icon on it has turned.
  await expect.poll(() => rail.locator(".bisel-rail-lit").evaluateAll((all) => all.map((each) => ((each as HTMLElement).style.clipPath ? 1 : 0)).join(""))).toBe("010000000");
  await page.keyboard.press("Escape");
  await expect(rail).not.toHaveAttribute("data-peek", "");
});

test("a rail brings where you are into sight, and nothing but its own list moves", async ({ page }) => {
  await open(page, "rail");
  const side = demo(page, "Side");
  const rail = side.getByRole("navigation");
  await side.scrollIntoViewIfNeeded();
  const list = rail.locator(".bisel-rail-scroll");
  const whole = async () => {
    const [row, room] = [await boxOf(rail.locator("li[data-on]")), await boxOf(list)];
    return row.y >= room.y && row.y + row.height <= room.y + room.height;
  };
  expect(await list.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(20);
  const at = await page.evaluate(() => scrollY);
  for (const label of ["Everything older than a year", "Today", "Photographs"]) {
    await rail.getByRole("button", { name: label }).evaluate((button: HTMLElement) => button.click());
    await expect.poll(whole).toBe(true);
  }
  expect(await page.evaluate(() => scrollY)).toBe(at);
});

test("a group put away takes the mark with it, and gives it back", async ({ page }) => {
  await open(page, "rail");
  const rail = demo(page, "Side").getByRole("navigation");
  await rail.scrollIntoViewIfNeeded();
  const outside = rail.getByRole("group", { name: "Outside" });
  const fold = outside.getByRole("button", { name: "Outside" });
  const at = await boxOf(rail);
  await page.mouse.move(at.x + 30, at.y + 80);
  await expect(rail).toHaveAttribute("data-peek", "");
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(outside.getByRole("button", { name: "Peaks" })).toHaveCount(0);
  await expect(rail).toHaveAttribute("data-dash", "");
  const bead = rail.locator(".bisel-rail-bead path");
  await expect.poll(async () => Math.abs((await middle(bead)).y - (await middle(fold)).y)).toBeLessThan(1);
  await fold.click();
  await expect(outside.getByRole("button", { name: "Peaks" })).toHaveCount(1);
  await expect.poll(async () => Math.abs((await middle(bead)).y - (await middle(outside.getByRole("button", { name: "Walks" }))).y)).toBeLessThan(1);
});

test("one list is a rail with room for it and a tab bar without, and the rest is behind the last one", async ({ page }) => {
  await open(page, "rail");
  const either = demo(page, "Either");
  await either.scrollIntoViewIfNeeded();
  await expect(either.getByRole("navigation")).toHaveCount(1);
  await either.locator(".bisel-rail li").nth(2).locator("button").evaluate((button: HTMLElement) => button.click());
  await expect(either.locator(".bisel-rail [aria-current]")).toHaveText(/Walks/);

  await page.setViewportSize({ width: 390, height: 800 });
  const bar = either.locator(".bisel-tabbar");
  await expect(bar).toBeVisible();
  await expect(either.getByRole("navigation")).toHaveCount(1);
  await expect(bar.locator("ul [aria-current]")).toHaveText("Walks");
  const more = bar.getByRole("button", { name: /More/ });
  await more.scrollIntoViewIfNeeded();
  await more.click();
  await page.getByRole("menuitem", { name: "Maps" }).click();
  await expect(more).toHaveAttribute("aria-current", "page");
  await expect(either.locator(".bisel-places-page").getByText("Maps")).toBeVisible();
});

test("with less motion nothing travels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "tab-bar");
  const bar = demo(page, "Notch").getByRole("navigation");
  await bar.scrollIntoViewIfNeeded();
  const you = bar.getByRole("button", { name: "You" });
  const to = (await middle(you)).x;
  const first = await you.evaluate((button: HTMLElement) => {
    button.click();
    return new Promise<number>((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = button.closest("nav")!.querySelector(".bisel-tabbar-ball")!.getBoundingClientRect();
      done(box.x + box.width / 2);
    })));
  });
  expect(Math.abs(first - to)).toBeLessThan(1);
});
