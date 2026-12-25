/* What there is to say about each machine, and where to look while it's said. */
import { rad } from "./gl/matrix.js";
import { GEAR, HOME, RATIO } from "./gear/teeth.js";
import { Z as PLATE } from "./ball/plate.js";
import type { Name, Part } from "./machine.js";
import { AT } from "./watch/build.js";

export type About = {
  title: string;
  /** Its name on the switch. */
  short: string;
  /** What it's for, and what there is to do with it. */
  lead: string;
  /** For whoever can't see it: what it is, and what the keys do. */
  alt: string;
  /** What there is to read, by the names the machine gives them. */
  figures: readonly (readonly [key: string, name: string])[];
  parts: readonly Part[];
};

export const names: readonly Name[] = ["watch", "gear", "ball"];
export const isName = (name: string): name is Name => names.includes(name as Name);

export const about: Record<Name, About> = {
  watch: {
    title: "Lever escapement",
    short: "Watch",
    lead: "A wound spring wants to run down all at once. This lets it, one tick at a time. Take the balance in your hand, turn it, and let go.",
    alt: "A lever escapement on a bench. A brass balance swings on a blue hairspring, and at every swing a fork with two rubies lets one tooth of a steel wheel go by. The arrow keys turn the balance by hand, and Space holds it or lets it go.",
    figures: [["ticks", "Ticks"], ["time", "Time kept"], ["swing", "Swing"]],
    parts: [
      { id: "balance", name: "Balance", about: "A wheel that would rather keep turning, on a spring that would rather it didn’t. Between them they take the same time over every swing, long or short.", at: [...AT.balance, 60], share: 0.62 },
      { id: "spring", name: "Hairspring", about: "It winds up as the balance goes one way and unwinds as it comes back. Its length sets the pace: a hair’s breadth is minutes a day.", at: [...AT.balance, 72], share: 0.42 },
      { id: "fork", name: "Fork", about: "Two rubies, and a slot for a third. While one stone holds the wheel, the balance is on its own. The pin comes by, flicks the fork over, and the other stone has it.", at: [AT.fork[0], AT.fork[1] + 4, 16], share: 0.36 },
      { id: "wheel", name: "Escape wheel", about: "Always being pushed, and nearly always being stopped. Each tooth that gets away slides along a stone, and gives the balance the little it has lost.", at: [AT.wheel[0], AT.wheel[1] - 6, 14], share: 0.42 },
      { id: "train", name: "Seconds", about: "This wheel has twelve teeth for every leaf of the one that turns it. That makes 360 ticks to a turn, six a second, and a hand that takes a minute.", at: [...AT.drive, 8], share: 0.5 },
    ],
  },
  gear: {
    title: "Strain wave gear",
    short: "Gear",
    lead: `The joint of a robot’s arm: ${RATIO} turns in for one turn out, in one stage. It does it with a cup that bends. Take the crank and turn it.`,
    alt: `A strain wave gear on a bench. An oval cam, turned by a crank, presses a thin bronze cup with ${GEAR.cup} teeth into a steel ring with ${GEAR.ring}. For every turn of the crank the cup creeps back by two teeth, and a hand under it shows how far. The arrow keys turn the crank, with Shift by a whole turn, and Space takes the gear apart or puts it back.`,
    figures: [["turns", "Turns in"], ["back", "Turned back"], ["mesh", "In mesh"]],
    parts: [
      { id: "cam", name: "Cam", about: "An oval, eight millimetres longer than it’s wide. It’s all that turns when you turn the crank, and it’s stiff.", at: [0, 0, 60], share: 0.62 },
      { id: "bearing", name: "Bearing", about: "Rings so thin that they bend with the cam. The balls let the oval go round while the cup, which they touch, nearly stands still.", at: [0, 0, 58], share: 0.6 },
      { id: "cup", name: "Cup", about: `Thin bronze with ${GEAR.cup} teeth outside. The cam pushes it out at both ends, and there its teeth reach the ring’s. One is painted, to be followed.`, at: [Math.cos(HOME) * 10, Math.sin(HOME) * 10, 46], share: 0.6 },
      { id: "ring", name: "Ring", about: `Stiff, bolted down, and ${GEAR.ring} teeth inside. Those two more are the whole trick: once round, and the cup is two teeth behind.`, at: [0, 0, 56], share: 0.74 },
      { id: "hand", name: "What comes out", about: `The hand is on the cup’s foot. It goes the other way, ${RATIO} times slower and nearly ${RATIO} times stronger, with next to no play.`, at: [Math.cos(rad(40)) * 58, Math.sin(rad(40)) * 58, 12], share: 0.44 },
    ],
  },
  ball: {
    title: "Ball on six legs",
    short: "Ball",
    lead: "Nothing holds the ball. The machine watches it, and tilts the plate until it’s where it should be. Point at the plate, and it goes there.",
    alt: "A steel ball on a round plate that stands on six legs. Each leg is a rod that goes in or out of its barrel. Together they tilt the plate, and the slope rolls the ball. The arrow keys move the place it should go to, Home is the middle, and Space knocks the ball.",
    figures: [["tilt", "Tilt"], ["off", "Off by"], ["legs", "Legs, in cm"]],
    parts: [
      { id: "ball", name: "Ball", about: "Steel, and held by nothing. It rolls as a real one would: it’s late, it goes too far when it’s knocked, and it’s caught.", at: [0, 0, PLATE.plate + 4], share: 0.58 },
      { id: "plate", name: "Plate", about: "A metre and a half across. It never moves sideways: a slope is all it has to push the ball with.", at: [0, 0, PLATE.plate], share: 0.72 },
      { id: "legs", name: "Six legs", about: "Each is a rod that goes in or out of its barrel. Six lengths are exactly what it takes to say where a plate is, no more and no fewer.", at: [0, 0, 56], share: 0.86 },
      { id: "box", name: "Box", about: "It works out the slope that stops the ball where it should be, and from that slope the length of every leg. Six slides show them.", at: [0, 0, 12], share: 0.42 },
    ],
  },
};
