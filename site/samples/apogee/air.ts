import type { Chance } from "./chance.js";
import { howHigh, kilometres, whole } from "./clock.js";
import type { Lose } from "./count.js";
import type { Day, Say } from "./day.js";
import { COMING_DOWN, GOAL, RADIUS, fastEnough, fly, orbitOf, speedFor, steer } from "./flight.js";

/* From letting go to the end of it: what pushes, what breaks, what comes apart, and where it gets to. */

export type Air = ReturnType<typeof createAir>;

/** `luck` is what the day has in store, and `sky` how the wind blows on the way up, which nobody on the ground can hear. */
export function createAir(day: Day, luck: Chance, sky: Chance, { say, lose, gentle }: { say: Say; lose: Lose; gentle: boolean }) {
  const { rocket, cargo } = day;
  const quits = !gentle && luck.happens(rocket.engineOut) ? luck.between(18, 95) : null;
  const hangs = !gentle && luck.happens(rocket.hangs);
  const [early, late] = [sky() * 6, sky() * 6];
  let kept = -1;
  let hot = 0;
  const told = { tower: false, high: false };
  const slew = (to: number, most: number) => (day.throttle.now += Math.max(-most, Math.min(most, to - day.throttle.now)));

  const part = () => {
    day.since.parted = 0;
    day.body.stage = 1;
    say("part", "They’ve parted.", "good");
  };
  const settle = () => {
    day.phase = "coast";
    Object.assign(day.since, { cut: 0, coasted: day.time });
    say("coast", `Engine off at ${whole(day.flow.speed)} m/s. Half way round the world, now, with nothing to do.`, "good");
  };
  const arrive = () => {
    day.phase = "orbit";
    day.since.cut = 0;
    day.throttle.now = 0;
    day.flow = { ...day.flow, thrust: 0, load: 0, strain: 0, felt: 0 };
    const { apogee, perigee } = orbitOf(day.body);
    say("orbit", `In orbit, ${kilometres(perigee)} by ${kilometres(apogee)} km.`, "good");
  };

  function step(seconds: number) {
    const { body, ground, since, throttle } = day;
    day.time += seconds;
    for (const key of ["ignition", "parted", "lit", "cut"] as const) if (since[key] !== null) since[key]! += seconds;
    const burning = day.phase === "burn" || day.phase === "climb" || day.phase === "kick";

    // Asleep on the way round, it uses next to nothing.
    ground.battery = Math.max(0, ground.battery - seconds * (day.phase === "coast" ? 0.002 : 0.07 + (ground.leaking ? 0.5 : 0)));
    if (!ground.battery && day.phase !== "coast" && day.phase !== "kick" && day.phase !== "falling") return lose("dark", "The battery’s flat, and it doesn’t know which way is up.");

    const goal = day.phase === "kick" || day.phase === "coast" ? 90 : steer(rocket, body, cargo);
    // Heavy things turn slowly.
    const turn = seconds * (day.phase === "coast" ? 0.4 : body.stage === 0 ? 1.6 : 4);
    body.tilt += Math.max(-turn, Math.min(turn, goal - body.tilt));

    if (burning) {
      let asked = body.stage === 0 ? throttle.asked : day.phase === "kick" ? 0.4 : 1;
      // Nobody wants more than five times their weight, least of all the cargo.
      const { felt } = day.flow;
      if (felt > 4.8) asked = Math.min(asked, (throttle.now * 4.8) / felt);
      // A tank that wasn't at the pressure they thought can't feed them properly.
      if (ground.odd && ground.out !== ground.odd.which && day.time > 30) asked *= 0.86;
      // The hand is quicker than the engine, but not by much.
      slew(asked, seconds * 1.6);
      // Written down once the hand has made up its mind.
      if (day.phase === "burn" && Math.abs(throttle.asked - throttle.told) > 0.045 && day.time - throttle.since > 1.2) {
        throttle.told = throttle.asked;
        say("note", throttle.asked < 0.99 ? `Engines: ${whole(throttle.asked * 100)} %.` : "Engines: back to full.");
      }
    } else throttle.now = 0;
    // It comes in blows, a slow one and a quick one over each other.
    const blow = ground.wind * (1 + 0.13 * Math.sin(day.time * 0.83 + early) + 0.09 * Math.sin(day.time * 2.1 + late));
    day.flow = fly(rocket, body, cargo, throttle.now, blow, seconds);
    const { flow, most } = day;

    if (flow.load > most.load) Object.assign(most, { load: flow.load, at: day.time });
    if (body.height < 60e3) most.strain = Math.max(most.strain, flow.strain);
    most.felt = Math.max(most.felt, flow.felt);
    const each = Math.floor(day.time / (day.phase === "coast" ? 40 : 2));
    if (each !== kept) {
      kept = each;
      day.trace.push({ time: day.time, height: body.height, speed: flow.speed, load: flow.load, strain: flow.strain, felt: flow.felt, round: body.round, push: throttle.now });
    }

    // It bends before it breaks, but not for long.
    hot = flow.strain > 1 ? hot + seconds * (flow.strain - 0.98) * 14 : Math.max(0, hot - seconds);
    if (hot > 1) return lose("air", `It broke up at ${howHigh(body.height)}, pushed too hard against the wind.`);

    if (day.phase === "burn") {
      if (!told.tower && body.height > rocket.height * 1.6) told.tower = true, say("note", "Clear of the tower.");
      // Thin enough by now that there's no harder push to come.
      if (!day.past && flow.speed > 280 && body.height > 11e3 && flow.load < most.load * 0.93) day.past = true, say("max-q", `Past the hardest push: ${whole(most.strain * 100)} % of what it stands.`, most.strain > 0.92 ? "warn" : "good");
      if (quits !== null && body.engines === 1 && day.time >= quits) {
        body.engines = (rocket.stages[0].engines - 1) / rocket.stages[0].engines;
        say("engine-out", "One engine’s out. The other eight are carrying it.", "warn");
      }
      if (body.left[0] <= 0) {
        day.phase = "parting";
        since.cut = 0;
        say("cut-off", `First stage done, at ${kilometres(body.height)} km.`);
      }
    } else if (day.phase === "parting") {
      const waited = since.cut!;
      if (since.parted === null && waited >= 1.8) {
        if (hangs && !day.stuck) {
          day.stuck = true;
          say("stuck", "The first stage hasn’t let go. Part them by hand.", "bad");
        } else if (!day.stuck) part();
      }
      if (since.parted === null && waited > 24) return lose("stuck", "The first stage never let go, and took the second down with it.");
      if (since.parted !== null && since.parted >= 2.6) {
        day.phase = "climb";
        since.lit = 0;
        say("light", "Second stage lit.", "good");
      }
    } else if (day.phase === "climb") {
      if (!told.high && body.height > 100e3) told.high = true, say("note", "A hundred kilometres. That’s space, by most people’s reckoning.");
      if (fastEnough(body)) settle();
      else if (body.left[1] <= 0) {
        const { perigee } = orbitOf(body);
        if (perigee > 172e3) return settle();
        day.phase = "falling";
        since.cut = 0;
        say("cut-off", `Out of propellant, ${whole(speedFor(body.height, GOAL.cutOff) - body.along)} m/s short.`, "bad");
      }
    } else if (day.phase === "coast") {
      if (body.up > 0 || day.time < since.coasted + 600) return;
      if (body.left[1] <= 0) return arrive();
      day.phase = "kick";
      since.lit = 0;
      say("light", `As high as it gets: ${kilometres(body.height)} km. Lit again.`);
    } else if (day.phase === "kick") {
      if (body.along >= speedFor(body.height, body.height) || body.left[1] <= 0) arrive();
    } else if (day.phase === "falling" && body.up < 0 && body.height < COMING_DOWN) lose("short", `It came back down ${whole((body.round * RADIUS) / 1000)} km away.`);
  }

  return { step, part, /** Nobody at the engines: it goes round by itself. */ drift: (seconds: number) => void fly(rocket, day.body, cargo, 0, 0, seconds) };
}
