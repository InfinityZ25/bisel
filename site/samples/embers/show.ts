/*
 * What happens, as it's seen, heard and felt. Each thing is told once, at its
 * moment. All of it is on top: what it came to is written on the table anyway.
 */
import { burst, getFeel, glowScreen, jolt, shakeScreen, shine, sound, touch } from "@bisel/react";

import { beastOf } from "./art/beasts.js";
import type { Stage } from "./art/stage.js";
import { grow, leap } from "./leap.js";
import { aimOf } from "./rules/cards.js";
import type { Heard } from "./rules/fight.js";
import type { Run } from "./rules/run.js";
import { FLIGHT } from "./store.js";
import { throwTo, type Spot } from "./throw.js";

const { atan2, max, min, PI } = Math;
/** A scale nothing sounds wrong in. A turn climbs it, card by card. */
const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const note = (at: number) => scale[min(scale.length - 1, max(0, at))];

const middle = (element: Element, across = 0.5, down = 0.5): Spot => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width * across, y: box.top + box.height * down };
};

/** Everything the show needs to know about the table it's on. */
export function makeShow(root: HTMLElement, stage: Stage) {
  let blow = 0;
  /** How many times anything has been hit since the card came down, and what each creature has had of it. */
  let hits = 0;
  let sums = new Map<string, { times: number; much: number }>();
  /** And how many times it has bitten since it came at you. */
  let bites = 0;
  const target = (name: string) => root.querySelector<HTMLElement>(`[data-target="${name}"]`);
  const air = () => root.querySelector<HTMLElement>(".embers-leaps");
  const heartOf = (id: string, run: Run): Spot | null => {
    const place = root.querySelector(`[data-foe="${id}"]`);
    const foe = run.place.at === "fight" && run.place.fight.foes.find((each) => each.id === id);
    if (!place || !foe) return null;
    const { heart } = beastOf(foe.kind);
    return middle(place, heart[0] / 100, heart[1] / 100);
  };
  const coalAt = () => middle(root.querySelector(".embers-coal") ?? root, 0.5, 0.66);
  const belt = (charm: string) => root.querySelector<HTMLElement>(`[data-charm="${charm}"]`);
  const kit = "wood" as const;
  /** Everything that's written on the table goes with the light. */
  const screen = (how: "won" | "lost") => root.querySelector(".embers-fight")?.setAttribute("data-ends", how);
  /** Where a card goes: into whoever it's for, into the middle of them all, or into the coal. */
  const goalOf = ({ card, on }: Extract<Heard, { what: "play" }>, run: Run): Spot => {
    if (on) return heartOf(on, run) ?? coalAt();
    if (aimOf(card.kind) !== "every") return coalAt();
    const all = [...root.querySelectorAll(".embers-foe:not([data-gone]) .embers-beast")].map((each) => middle(each, 0.5, 0.55));
    return all.length ? { x: all.reduce((sum, { x }) => sum + x, 0) / all.length, y: all.reduce((sum, { y }) => sum + y, 0) / all.length } : coalAt();
  };
  /** Beside it, on the dark, on the side its plate isn't: a figure this large would hide its face. */
  const besideOf = (id: string): Spot | null => {
    const place = root.querySelector(`[data-foe="${id}"]`);
    const plate = place?.parentElement?.querySelector(".embers-plate");
    if (!place) return null;
    const [box, whole] = [place.getBoundingClientRect(), root.getBoundingClientRect()];
    const side = plate && middle(plate).x > box.left + box.width / 2 + 8 ? -1 : plate && middle(plate).x < box.left + box.width / 2 - 8 ? 1 : box.left + box.width / 2 > whole.left + whole.width / 2 + 8 ? 1 : -1;
    const room = 74;
    return { x: min(whole.right - room, max(whole.left + room, box.left + box.width / 2 + side * box.width * 0.5)), y: box.top + box.height * 0.56 };
  };

  return (heard: Heard, run: Run) => {
    const fight = run.place.at === "fight" ? run.place.fight : null;
    const played = fight?.played ?? 0;
    switch (heard.what) {
      case "play":
        hits = 0;
        sums = new Map();
        throwTo(goalOf(heard, run), { long: FLIGHT - 18 });
        stage.stir(1.6);
        sound("whoosh", { volume: 0.35, pitch: note(played - 1) - 5, kit });
        return;
      case "hit": {
        const at = heartOf(heard.foe, run);
        if (!at) return;
        const coal = coalAt();
        // Away from the coal, and a little to one side or the other, turn about.
        const angle = (atan2(at.y - coal.y, at.x - coal.x) * 180) / PI + (blow++ % 2 ? 34 : -34);
        const much = min(1, heard.through / 24);
        if (heard.by === "burn") {
          stage.strike(heard.foe, angle, much * 0.5, { stop: false });
          burst(at, { kind: "embers", count: 8 + much * 16, power: 0.4 });
          sound("pop", { volume: 0.55, pitch: -4 + much * -4, kit });
          leap(air(), at, angle, { text: `−${heard.through}`, tone: "burn", size: much });
          return;
        }
        if (!heard.through) {
          // Nothing got through the ice.
          sound("tap", { volume: 0.6, pitch: 12, kit: "glass" });
          burst(at, { kind: "dust", count: 10, power: 0.35, tones: ["highlight"] });
          leap(air(), at, angle, { text: "0", tone: "held", size: 0 });
          stage.strike(heard.foe, angle, 0.05, { stop: false });
          return;
        }
        // One blow lights the room. Seven in a row would be a lamp somebody plays with.
        stage.strike(heard.foe, angle, much, { flash: hits ? 0.3 : 1 });
        if (!hits) stage.flare(0.15 + much * 0.35);
        const pitch = note(played - 1 + hits++);
        const sum = sums.get(heard.foe) ?? { times: 0, much: 0 };
        sums.set(heard.foe, { times: sum.times + 1, much: sum.much + heard.through });
        // Blows that come one after another are one figure, and it grows with every one of them.
        const more = min(1, sum.times / 5);
        burst(at, { kind: "sparks", count: 8 + much * 34 + more * 16, power: min(1, 0.35 + much * 0.55 + more * 0.25), angle, spread: 95 });
        sound("thud", { volume: 0.55 + much * 0.4, pitch: pitch * 0.5 - 3 - much * 5, kit });
        sound("tick", { volume: 0.6, pitch, kit: "metal" });
        if (much > 0.55) sound("boom", { volume: much * 0.7, pitch: -2, kit });
        if (much > 0.3 || more > 0.3) shakeScreen({ strength: max(much * 0.42, more * 0.3), angle: angle + 180, duration: 260 + much * 160 });
        touch(much > 0.5 ? "thud" : "tap");
        const beside = sum.times ? besideOf(heard.foe) : null;
        if (beside) grow(air(), heard.foe, beside, sum.much + heard.through, sum.times + 1);
        else leap(air(), at, angle, { text: `−${heard.through}`, tone: "hit", size: much, of: heard.foe });
        return;
      }
      case "burn": {
        const at = heartOf(heard.foe, run);
        if (at) burst(at, { kind: "embers", count: 6 + heard.much * 2, power: 0.32 });
        stage.flare(0.12);
        sound("on", { volume: 0.45, pitch: note(played - 1), kit });
        return;
      }
      case "smoke": {
        const at = heartOf(heard.foe, run);
        if (at) burst(at, { kind: "dust", count: 10, power: 0.3 });
        sound("slide", { volume: 0.4, pitch: -6, kit });
        return;
      }
      case "crack": {
        const at = heartOf(heard.foe, run);
        if (at) burst(at, { kind: "stars", count: 14, power: 0.6, tones: ["highlight"] });
        sound("release", { volume: 0.8, pitch: 8, kit: "glass" });
        shakeScreen({ strength: 0.16 });
        return;
      }
      case "shelter":
        sound("drop", { volume: 0.55, pitch: note(played - 1) - 4, kit });
        touch("tap");
        return;
      case "kindling":
        sound("tick", { volume: 0.6, pitch: note(played - 1), kit });
        return;
      case "warmth":
        if (heard.much > 0) sound("on", { volume: 0.5, pitch: 5, kit });
        return;
      case "coal":
        if (!heard.much) {
          // It wasn't for nothing that it said so: there's no more to give it.
          leap(air(), coalAt(), -90, { text: "As hot as it gets", tone: "held", size: 0 });
          return;
        }
        stage.flare(0.55);
        burst(coalAt(), { kind: "embers", count: 16, power: 0.45 });
        leap(air(), coalAt(), -90, { text: `+${heard.much}`, tone: "good", size: 0.2 });
        sound("good", { volume: 0.5, kit });
        return;
      case "habit":
      case "charm":
        if (heard.what === "charm") {
          shine(belt(heard.charm), { strength: 0.9 });
          if (heard.charm === "stub") {
            stage.flare(1.2);
            glowScreen({ strength: 0.6 });
            sound("level", { volume: 0.7, kit });
            return;
          }
        }
        sound("detent", { volume: 0.45, pitch: 4, kit });
        return;
      case "gone": {
        // What was fed to it burns there. What was played has already burnt, and that was the last of it.
        const fed = throwTo(coalAt(), { long: 480, slowly: true });
        setTimeout(() => {
          burst(coalAt(), { kind: "embers", count: fed ? 22 : 10, power: fed ? 0.5 : 0.3, angle: -90, spread: 120 });
          if (fed) stage.flare(0.35);
        }, fed ? 200 : 0);
        sound("release", { volume: fed ? 0.5 : 0.3, pitch: -7, delay: fed ? 200 : 0, kit });
        return;
      }
      case "fall": {
        const at = heartOf(heard.foe, run);
        stage.leave(heard.foe);
        if (at) burst(at, { kind: "dust", count: 30, power: 0.6 });
        sound("boom", { volume: 0.55, pitch: -5, kit });
        sound("coin", { volume: 0.4, pitch: -5, delay: 160, kit });
        touch("good");
        return;
      }
      case "angry":
        stage.crouch(heard.foe);
        stage.flare(0.2);
        shakeScreen({ strength: 0.4, duration: 520 });
        sound("boom", { volume: 0.7, pitch: -9, kit });
        touch("warn");
        return;
      case "act":
        if (heard.move.sleeps) return;
        bites = 0;
        stage.crouch(heard.foe);
        sound("slide", { volume: 0.4, pitch: -9, kit });
        return;
      case "hurt": {
        const at = coalAt();
        const much = min(1, heard.through / 20);
        const from = heard.foe ? heartOf(heard.foe, run) : null;
        // It's on you in the moment the figure is there, and not a while before.
        if (heard.foe) stage.lunge(heard.foe, bites ? 0.12 : min(1, heard.hard / 18));
        if (!heard.through) {
          if (!heard.hard) return;
          bites++;
          sound("tap", { volume: 0.7, pitch: -5, kit });
          burst(middle(target("coal") ?? root, 0.5, 0.95), { kind: "dust", count: 12, power: 0.35 });
          leap(air(), at, 90, { text: "held", tone: "held", size: 0 });
          touch("tap");
          return;
        }
        const side = [40, 140, 78, 20, 160][bites % 5];
        if (heard.foe) {
          // The light takes the blow: once for each creature, however often it bites.
          if (!bites++) stage.knock(from ? (atan2(at.y - from.y, at.x - from.x + (blow++ % 2 ? 60 : -60)) * 180) / PI : 90, much);
          else stage.stir(1.2);
          jolt(root.querySelector(".embers-coal"), 90, { strength: 0.4 + much * 0.6 });
          shakeScreen({ strength: 0.14 + much * 0.5, angle: -90, duration: 300 + much * 260 });
          sound("thud", { volume: 0.6 + much * 0.4, pitch: -7 - much * 5 - bites, kit });
          touch("thud");
        } else sound("off", { volume: 0.4, pitch: -6, kit });
        burst(at, { kind: "embers", count: 8 + much * 26, power: 0.35 + much * 0.4, angle: -90, spread: 150 });
        leap(air(), at, heard.foe ? side : 90, { text: `−${heard.through}`, tone: "hurt", size: much });
        return;
      }
      case "frost":
        burst(root.querySelector("[data-ashes]") ?? root, { kind: "stars", count: 12, power: 0.35, tones: ["highlight"] });
        sound("sparkle", { volume: 0.4, pitch: -7, kit: "glass" });
        return;
      case "chill":
      case "steal":
        sound("off", { volume: 0.5, pitch: -4, kit });
        return;
      case "ice":
        sound("tap", { volume: 0.5, pitch: 7, kit: "glass" });
        return;
      case "might":
        stage.crouch(heard.foe);
        sound("notice", { volume: 0.35, pitch: -12, kit });
        return;
      case "draw":
        if (getFeel().sound) heard.cards.forEach((_, at) => sound("slide", { volume: 0.32, pitch: at * 1.5, delay: at * 80, kit }));
        return;
      case "shuffle":
        sound("whoosh", { volume: 0.5, pitch: 3, kit });
        return;
      case "end":
        sound("close", { volume: 0.4, kit });
        return;
      case "won":
        touch("good");
        // After the last of them it's the morning that says so, and it begins by being quiet.
        if (fight?.foes.some((foe) => foe.kind === "night")) return void screen("won");
        stage.flare(1);
        glowScreen({ strength: 0.45, duration: 1100 });
        sound("level", { volume: 0.55, kit });
        return;
      case "lost":
        // Nothing is left to see by. What put it out is still there.
        stage.snuff();
        screen("lost");
        sound("boom", { volume: 0.9, pitch: -12, kit });
        touch("bad");
        return;
      default:
    }
  };
}
