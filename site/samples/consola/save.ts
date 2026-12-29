/* Everything the machine remembers, and every way it can change. No page and no clock in here: what time it is comes with what happened. */
import type { SoundKit } from "@bisel/react";

import { playerOf, players, type PlayerId } from "./people.js";
import { trophies, wareOf, type RoomId, type ShellId } from "./things.js";

export type Player = {
  notches: number;
  /** Which trophies, and when. */
  won: Record<string, number>;
  owned: string[];
  room: RoomId;
  kit: SoundKit;
  /** How often each cartridge has been in the slot, and when it last was. */
  played: Record<string, { times: number; last: number }>;
  high: number;
  /** The best tower as it stood, slab by slab: where it was and how wide. It's what its picture is drawn from. */
  tower?: [x: number, width: number][];
  sheets: number;
  /** How many strings they play Plectrum on, by its own word for it. */
  level: string;
  /** The best of each song and each tune, by its name: points in Plectrum, in Spinet how much of it was right or how long a line they could say back, and words a minute in Ribbon. */
  songs: Record<string, number>;
  /** The quickest lap of each road in Hairpin, in seconds, and how it went, for whoever wants to go after it. */
  laps: Record<string, number>;
  paths: Record<string, number[]>;
  /** What they like to drive in it, and what each of those laps was driven in. Hairpin knows them by these names. */
  ride: string;
  rode: Record<string, string>;
  /** Where the light was on the shelf when they left. */
  last: string | null;
};
export type Job = { id: string; name: string; size: number; done: number; /** Whose it is. */ who: PlayerId };
export type Save = {
  version: 1;
  /** Whether it has ever been switched on: it only starts up like that once. */
  started: boolean;
  who: PlayerId | null;
  shell: ShellId;
  /** What's in the slot, whoever put it there. */
  slot: string | null;
  jobs: Job[];
  paused: boolean;
  players: Record<PlayerId, Player>;
};

/** What there is to beat, before anybody new has sat down. */
const songs: Partial<Record<PlayerId, Record<string, number>>> = {
  teo: { "plectrum/kettle/easy": 14200, "plectrum/sill/easy": 9640, "plectrum/lift/easy": 11050, "plectrum/drip/easy": 12980, "plectrum/kettle": 9150, "spinet/crumbs": 71, "spinet/crumbs/heart": 8, "ribbon/fridge": 14 },
  // On three strings she leaves it to Teo.
  nan: {
    "plectrum/kettle": 26400, "plectrum/sill": 28720, "plectrum/tin": 38150, "plectrum/lift": 43700, "plectrum/plug": 46930, "plectrum/drip": 64800, "plectrum/tile": 70120, "plectrum/ladder": 91350,
    "plectrum/kettle/hard": 58900, "plectrum/sill/hard": 51340, "plectrum/tin/hard": 66480, "plectrum/lift/hard": 70250, "plectrum/plug/hard": 71860, "plectrum/drip/hard": 86900, "plectrum/tile/hard": 93410, "plectrum/ladder/hard": 112650,
    "spinet/crumbs": 100, "spinet/bins": 97, "spinet/cat": 94, "spinet/crumbs/heart": 12, "spinet/bins/heart": 14, "spinet/cat/heart": 11, "ribbon/fridge": 62, "ribbon/door": 55, "ribbon/office": 49,
  },
};
/** Nan's are how she really drives it: a test sends her round. */
const laps: Partial<Record<PlayerId, Record<string, number>>> = { teo: { lantern: 33.4 }, nan: { lantern: 27.48, harbour: 33.23, pass: 50.31 } };
const fresh = (id: PlayerId): Player => ({ notches: { vera: 120, teo: 5, nan: 960, guest: 0 }[id], won: {}, owned: [], room: playerOf(id).room, kit: playerOf(id).kit, played: {}, high: { vera: 0, teo: 6, nan: 31, guest: 0 }[id], sheets: 0, level: { vera: "medium", teo: "easy", nan: "hard", guest: "easy" }[id], songs: songs[id] ?? {}, laps: laps[id] ?? {}, paths: {}, ride: "racer", rode: {}, last: null });
export const begin = (): Save => ({
  version: 1, started: false, who: null, shell: "plain", slot: null, paused: false,
  jobs: [{ id: "update", name: "Consola 2.1", size: 184, done: 0, who: "vera" }],
  players: Object.fromEntries(players.map(({ id }) => [id, fresh(id)])) as Save["players"],
});

export type Happening =
  | { type: "start" }
  | { type: "sit"; who: PlayerId | null }
  | { type: "look"; slug: string }
  | { type: "insert"; slug: string; now: number }
  | /** The machine's own don't always come off the shelf to be played. */ { type: "played"; slug: string; now: number }
  | { type: "eject" }
  | { type: "buy"; ware: string }
  | { type: "fetch"; seconds: number }
  | { type: "pause"; paused: boolean }
  | { type: "order"; jobs: Job[] }
  | { type: "cancel"; job: string }
  | { type: "room"; room: RoomId }
  | { type: "kit"; kit: SoundKit }
  | { type: "shell"; shell: ShellId }
  | { type: "score"; score: number; tower: [x: number, width: number][] }
  | { type: "song"; song: string; score: number }
  | { type: "level"; level: string }
  /** Theirs, or somebody's who sits beside them. */
  | { type: "lap"; road: string; time: number; path: number[]; ride?: string; who?: PlayerId }
  | { type: "ride"; ride: string; who?: PlayerId }
  | { type: "sheet" }
  | { type: "win"; trophy: string; now: number; who?: PlayerId }
  | { type: "forget" };

/** Megabytes a second. An honest line: it's quicker for the first one than for the last. */
const SPEED = 23;
export const speedOf = (save: Save) => (save.paused || !save.jobs.length ? 0 : SPEED);
export const secondsLeft = (save: Save, upTo = save.jobs.length) => save.jobs.slice(0, upTo).reduce((all, { size, done }) => all + size - done, 0) / SPEED;

export function change(save: Save, happened: Happening): Save {
  const who = (happened.type === "lap" || happened.type === "ride" || happened.type === "win" ? happened.who : undefined) ?? save.who;
  /** What happens to whoever is sitting there. With nobody there it's nobody's. */
  const theirs = (part: (player: Player) => Partial<Player>): Save => (who ? { ...save, players: { ...save.players, [who]: { ...save.players[who], ...part(save.players[who]) } } } : save);
  switch (happened.type) {
    case "start": return { ...save, started: true };
    case "sit": return { ...save, who: happened.who };
    case "look": return save.players[who ?? "guest"].last === happened.slug ? save : theirs(() => ({ last: happened.slug }));
    case "played": case "insert": {
      const { slug, now } = happened;
      const next = theirs(({ played }) => ({ last: slug, played: { ...played, [slug]: { times: (played[slug]?.times ?? 0) + 1, last: now } } }));
      return happened.type === "insert" ? { ...next, slot: slug } : next;
    }
    case "eject": return { ...save, slot: null };
    case "buy": {
      const ware = wareOf(happened.ware);
      if (!ware || !who || !canBuy(save, ware.id)) return save;
      return { ...theirs(({ notches }) => ({ notches: notches - ware.price })), jobs: [...save.jobs, { id: ware.id, name: ware.name, size: ware.size, done: 0, who }] };
    }
    case "fetch": {
      if (save.paused || !save.jobs.length) return save;
      let left = SPEED * happened.seconds;
      let { players } = save;
      const jobs = save.jobs.flatMap((job) => {
        const takes = Math.min(left, job.size - job.done);
        left -= takes;
        if (job.done + takes < job.size) return takes ? [{ ...job, done: job.done + takes }] : [job];
        if (wareOf(job.id)) players = { ...players, [job.who]: { ...players[job.who], owned: [...new Set([...players[job.who].owned, job.id])] } };
        return [];
      });
      return { ...save, jobs, players };
    }
    case "pause": return { ...save, paused: happened.paused };
    // Only the ones there are: something may have come down since it was picked up.
    case "order": return { ...save, jobs: happened.jobs.flatMap(({ id }) => save.jobs.find((job) => job.id === id) ?? []) };
    case "cancel": {
      const job = save.jobs.find(({ id }) => id === happened.job);
      const paid = wareOf(happened.job)?.price ?? 0;
      if (!job) return save;
      return { ...save, jobs: save.jobs.filter((each) => each !== job), players: { ...save.players, [job.who]: { ...save.players[job.who], notches: save.players[job.who].notches + paid } } };
    }
    case "room": return theirs(() => ({ room: happened.room }));
    case "kit": return theirs(() => ({ kit: happened.kit }));
    case "shell": return { ...save, shell: happened.shell };
    case "score": return theirs(({ high }) => (happened.score > high ? { high: happened.score, tower: happened.tower } : {}));
    case "song": return theirs(({ songs }) => (happened.score > (songs[happened.song] ?? 0) ? { songs: { ...songs, [happened.song]: happened.score } } : {}));
    case "level": return theirs(() => ({ level: happened.level }));
    case "ride": return theirs(() => ({ ride: happened.ride }));
    case "lap": return theirs(({ laps, paths, rode }) => (happened.time < (laps[happened.road] ?? Infinity) ? { laps: { ...laps, [happened.road]: happened.time }, paths: { ...paths, [happened.road]: happened.path }, rode: { ...rode, [happened.road]: happened.ride ?? "racer" } } : {}));
    case "sheet": return theirs(({ sheets }) => ({ sheets: sheets + 1 }));
    case "win": {
      const trophy = trophies.find(({ id }) => id === happened.trophy);
      if (!trophy || !who || save.players[who].won[trophy.id]) return save;
      return theirs(({ won, notches }) => ({ won: { ...won, [trophy.id]: happened.now }, notches: notches + trophy.earns }));
    }
    case "forget": return begin();
  }
}

export const isOwned = (save: Save, ware: string) => Boolean(save.who && save.players[save.who].owned.includes(ware));
export const isComing = (save: Save, ware: string) => save.jobs.some(({ id }) => id === ware);
export const canBuy = (save: Save, ware: string) => Boolean(save.who && !isOwned(save, ware) && !isComing(save, ware) && save.players[save.who].notches >= (wareOf(ware)?.price ?? Infinity));

/** What was kept, as far as it makes sense. Rubbish is a machine that has never been on. */
export function recall(text: string | null): Save {
  const first = begin();
  try {
    const kept = JSON.parse(text ?? "null") as Partial<Save> | null;
    if (kept?.version !== 1) return first;
    const number = (value: unknown, or: number) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : or);
    const object = <T,>(value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, T>;
    const strings = (value: unknown) => (Array.isArray(value) ? value.filter((each): each is string => typeof each === "string") : []);
    return {
      version: 1,
      started: kept.started === true,
      who: players.find(({ id }) => id === kept.who)?.id ?? null,
      shell: (["plain", "steel", "brass", "smoke"] as const).find((shell) => shell === kept.shell) ?? "plain",
      slot: typeof kept.slot === "string" ? kept.slot : null,
      paused: kept.paused === true,
      jobs: (Array.isArray(kept.jobs) ? kept.jobs : []).filter((job) => job && typeof job.id === "string" && typeof job.name === "string" && job.size > 0 && job.done >= 0 && players.some(({ id }) => id === job.who)),
      players: Object.fromEntries(players.map(({ id }) => {
        const [own, was] = [first.players[id], object<unknown>(object(kept.players)[id])];
        return [id, {
          ...own,
          notches: number(was.notches, own.notches), high: number(was.high, own.high), sheets: number(was.sheets, 0),
          won: Object.fromEntries(Object.entries(object<unknown>(was.won)).filter(([trophy, when]) => typeof when === "number" && trophies.some((each) => each.id === trophy))) as Player["won"],
          ...(Array.isArray(was.tower) && was.tower.every((slab) => Array.isArray(slab) && slab.length === 2 && slab.every(Number.isFinite)) && { tower: was.tower as Player["tower"] }),
          level: typeof was.level === "string" ? was.level : own.level,
          songs: { ...own.songs, ...Object.fromEntries(Object.entries(object<unknown>(was.songs)).filter(([, score]) => number(score, 0))) } as Player["songs"],
          laps: { ...own.laps, ...Object.fromEntries(Object.entries(object<unknown>(was.laps)).filter(([, time]) => number(time, 0))) } as Player["laps"],
          paths: Object.fromEntries(Object.entries(object<unknown>(was.paths)).filter(([, path]) => Array.isArray(path) && path.every(Number.isFinite))) as Player["paths"],
          ride: typeof was.ride === "string" ? was.ride : own.ride,
          rode: Object.fromEntries(Object.entries(object<unknown>(was.rode)).filter(([, ride]) => typeof ride === "string")) as Player["rode"],
          owned: strings(was.owned),
          room: (typeof was.room === "string" ? was.room : own.room) as RoomId,
          kit: (["felt", "glass", "wood", "metal", "arcade"] as const).find((kit) => kit === was.kit) ?? own.kit,
          played: Object.fromEntries(Object.entries(object<{ times?: unknown; last?: unknown }>(was.played)).map(([slug, each]) => [slug, { times: number(each?.times, 1), last: number(each?.last, 0) }])),
          last: typeof was.last === "string" ? was.last : null,
        }];
      })) as Save["players"],
    };
  } catch {
    return first;
  }
}
