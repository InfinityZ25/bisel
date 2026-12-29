/*
 * Who's in tonight, where each of them had got to, and what that says about
 * what they'd like next. No page and no clock in here: the same house always
 * gives the same shelves.
 */
import { fold } from "@bisel/react";
import { filmOf, films, genres, isFilm, minutes, moods, tonight, type Film, type FilmId, type Genre, type Mood } from "./films.js";
import { seeded } from "./posters/press.js";

export type Watched = { /** In seconds. */ at: number; /** Sat through, at least once. */ done: boolean; /** The house's count when it was last on: a later one is more recent. */ turn: number };
export type Profile = { id: string; name: string; watched: Partial<Record<FilmId, Watched>>; /** What they're keeping, in their own order. */ list: FilmId[]; rated: Partial<Record<FilmId, number>>; /** "Not tonight", from the pile. */ passed: FilmId[] };
export const sizes = ["small", "medium", "large"] as const;
export const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type House = {
  version: 1;
  who: string;
  profiles: Profile[];
  subtitles: boolean;
  size: (typeof sizes)[number];
  speed: number;
  /** From 0 to 1. */
  volume: number;
  muted: boolean;
  /** Whether a trailer starts by itself. */
  trailers: boolean;
  /** Whether the others are let in. */
  together: boolean;
  turn: number;
};

/** Less than this and it was only a look. */
const LOOK = 4;
/** Nobody stays for the last of the credits. */
const CREDITS = 8;

const someone = (id: string, name: string, given: Partial<Profile> = {}): Profile => ({ id, name, watched: {}, list: [], rated: {}, passed: [], ...given });
const seen = (long: FilmId, turn: number): Watched => ({ at: filmOf(long).long, done: true, turn });

export const fresh = (): House => ({
  version: 1,
  who: "wren",
  profiles: [
    someone("wren", "Wren Halloran", {
      watched: { water: seen("water", 7), lamp: { at: 97, done: false, turn: 11 }, east: { at: 128, done: false, turn: 10 }, delayed: { at: 87, done: false, turn: 9 }, landing: seen("landing", 5), umbrellas: seen("umbrellas", 6) },
      list: ["keeper", "king", "garden", "address"],
      rated: { water: 5, umbrellas: 4, landing: 3.5 },
    }),
    someone("otto", "Otto Halloran", { watched: { tall: seen("tall", 4), king: { at: 141, done: false, turn: 8 }, volcano: seen("volcano", 3) }, list: ["cat"], rated: { tall: 5 } }),
    someone("nan", "Nan Pilbeam", { watched: { floors: seen("floors", 2), delayed: { at: 12, done: false, turn: 1 } }, list: ["insured", "cat"], rated: { floors: 5 } }),
  ],
  subtitles: true,
  size: "medium",
  speed: 1,
  volume: 0.7,
  muted: false,
  trailers: true,
  together: true,
  turn: 11,
});

export const watcher = (house: House) => house.profiles.find(({ id }) => id === house.who) ?? house.profiles[0];
const change = (house: House, next: (who: Profile) => Partial<Profile>): House => {
  const who = watcher(house);
  return { ...house, profiles: house.profiles.map((each) => (each === who ? { ...each, ...next(each) } : each)) };
};

/** They've got as far as this. */
export function saw(house: House, id: FilmId, at: number): House {
  const { long } = filmOf(id);
  const before = watcher(house).watched[id];
  if (at < LOOK && !before) return house;
  const over = at >= long - CREDITS;
  const turn = house.turn + 1;
  return { ...change(house, ({ watched }) => ({ watched: { ...watched, [id]: { at: over ? long : Math.max(0, at), done: over || Boolean(before?.done), turn } } })), turn };
}
/** Where it takes up again: the beginning, when it had ended or hardly begun. */
export function resumeAt(who: Profile, id: FilmId) {
  const at = who.watched[id]?.at ?? 0;
  return at < LOOK || at >= filmOf(id).long - CREDITS ? 0 : at;
}
/** From 0 to 1, and 1 only for what's been seen to the end and not begun again. */
export function progress(who: Profile, id: FilmId) {
  const been = who.watched[id];
  if (!been) return 0;
  const at = resumeAt(who, id);
  return at ? at / filmOf(id).long : been.done ? 1 : 0;
}
/** What there is to say about a film to somebody, in as few words as it takes. The same wherever it's said. */
export function whereabouts(who: Profile, { id, long, away }: Film) {
  const at = resumeAt(who, id);
  return at ? `${minutes(long - at)} left` : progress(who, id) ? "Seen it" : away ? `Back ${away.back}` : minutes(long);
}
export const partway = (who: Profile) => (Object.keys(who.watched) as FilmId[]).filter((id) => resumeAt(who, id) > 0).sort((a, b) => who.watched[b]!.turn - who.watched[a]!.turn);
export const finished = (who: Profile) => (Object.keys(who.watched) as FilmId[]).filter((id) => who.watched[id]!.done).sort((a, b) => who.watched[b]!.turn - who.watched[a]!.turn);
export const forget = (house: House, id?: FilmId): House => change(house, ({ watched }) => ({ watched: id ? Object.fromEntries(Object.entries(watched).filter(([key]) => key !== id)) : {} }));

export const keep = (house: House, id: FilmId, on: boolean): House => change(house, ({ list, passed }) => ({ list: on ? [...list.filter((each) => each !== id), id] : list.filter((each) => each !== id), passed: passed.filter((each) => each !== id) }));
export const reorder = (house: House, list: FilmId[]): House => change(house, () => ({ list }));
export const rate = (house: House, id: FilmId, stars: number): House => change(house, ({ rated }) => ({ rated: stars ? { ...rated, [id]: stars } : Object.fromEntries(Object.entries(rated).filter(([key]) => key !== id)) }));
export const pass = (house: House, id: FilmId, on: boolean): House => change(house, ({ passed }) => ({ passed: on ? [...passed.filter((each) => each !== id), id] : passed.filter((each) => each !== id) }));

/** Somebody else sits down. They haven't seen anything. */
export function join(house: House, name: string): House {
  const said = name.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!said) return house;
  const id = `guest-${house.turn + 1}`;
  return { ...house, who: id, turn: house.turn + 1, profiles: [...house.profiles, someone(id, said)] };
}
/** And somebody goes home. The last one stays. */
export function leave(house: House, id: string): House {
  const profiles = house.profiles.filter((each) => each.id !== id);
  return profiles.length ? { ...house, profiles, who: house.who === id ? profiles[0].id : house.who } : house;
}

/** What one film has in common with another. */
const alike = (one: Film, other: Film) => one.genres.filter((each) => other.genres.includes(each)).length * 2 + one.moods.filter((each) => other.moods.includes(each)).length * 1.5;
export const suits = (id: FilmId, many = 8) => films.filter((each) => each.id !== id).map((each) => ({ each, much: alike(each, filmOf(id)) + each.liked / 10 })).sort((a, b) => b.much - a.much).slice(0, many).map(({ each }) => each);
/** How much a film is their sort of thing, by what they've liked and what they've stopped watching. */
export function taste(who: Profile, film: Film) {
  let much = film.liked / 5;
  for (const id of finished(who)) much += (alike(film, filmOf(id)) * ((who.rated[id] ?? 3.5) - 2.5)) / 6;
  return much;
}

export type Shelf = { id: string; name: string; films: Film[] };
/** The rows of tonight, from the top. A row with fewer than three in it isn't one, unless it's what you were in the middle of. */
export function shelves(who: Profile): Shelf[] {
  const unseenFirst = (some: Film[]) => [...some].sort((a, b) => Number(progress(who, a.id) > 0) - Number(progress(who, b.id) > 0) || taste(who, b) - taste(who, a));
  const last = finished(who)[0];
  const all: Shelf[] = [
    { id: "on", name: "Carry on", films: partway(who).map(filmOf) },
    { id: "tonight", name: "In the building tonight", films: unseenFirst(tonight) },
    ...(last ? [{ id: "because", name: `Because you stayed to the end of ${filmOf(last).title}`, films: suits(last).filter((each) => progress(who, each.id) < 1) }] : []),
    { id: "tea", name: "Shorter than a cup of tea", films: unseenFirst(films.filter((each) => each.long < 400 && each.away)) },
    ...(["Best with company", "Rain on the window", "Nobody speaks"] as Mood[]).map((mood) => ({ id: mood, name: mood, films: unseenFirst(films.filter((each) => each.moods.includes(mood))) })),
    { id: "again", name: "You liked these. You could just watch them again", films: finished(who).filter((id) => (who.rated[id] ?? 0) >= 4).map(filmOf) },
  ];
  return all.filter((row) => row.films.length >= (row.id === "on" ? 1 : row.id === "again" ? 2 : 3));
}
/** What's in the window: what they were in the middle of, or the one in the building that suits them best. Never what's on already. */
export const featured = (who: Profile, on?: FilmId | null): Film => {
  const begun = partway(who).map(filmOf).find(({ id, away }) => !away && id !== on);
  return begun ?? tonight.filter(({ id }) => id !== on).sort((a, b) => Number(progress(who, a.id) === 1) - Number(progress(who, b.id) === 1) || (who.watched[b.id] || who.watched[a.id] ? taste(who, b) - taste(who, a) : 0))[0];
};

export type Found = { film: Film; /** What they were found by, when it isn't the title. */ by?: string };
export type Sieve = { genre?: Genre; mood?: Mood; /** Only what can be watched tonight. */ here?: boolean };
/** Every word has to be somewhere: in the title, in a name, in what it is. The nearest first. */
export function search(query: string, { genre, mood, here }: Sieve = {}): Found[] {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const found: (Found & { much: number })[] = [];
  for (const film of films) {
    if ((genre && !film.genres.includes(genre)) || (mood && !film.moods.includes(mood)) || (here && film.away)) continue;
    const places: [text: string, much: number, by?: string][] = [
      [film.title, 8], [film.director, 5, film.director], ...film.cast.map(([name]) => [name, 4, name] as [string, number, string]),
      ...film.genres.map((each) => [each, 3, each] as [string, number, string]), ...film.moods.map((each) => [each, 3, each] as [string, number, string]), [String(film.year), 3, String(film.year)], [`${film.line} ${film.about}`, 1],
    ];
    let much = 0;
    let by: string | undefined;
    const all = words.every((word) => {
      let best = 0;
      let how: string | undefined;
      for (const [text, worth, name] of places) {
        const parts = fold(text).split(/[^\p{L}\p{N}]+/u);
        // The start of a word. The middle of one only counts in a title, and once there's something to go by.
        const here = parts.some((part) => part.startsWith(word)) ? worth : worth === 8 && word.length > 2 && fold(text).includes(word) ? 2 : 0;
        if (here > best) [best, how] = [here, name];
      }
      much += best;
      by ??= how;
      return best > 0;
    });
    if (all) found.push({ film, much: words.length ? much : film.liked, by: words.length ? by : undefined });
  }
  return found.sort((a, b) => b.much - a.much || b.film.liked - a.film.liked).map(({ film, by }) => ({ film, by }));
}
export { genres, moods };

/** The pile for somebody who can't decide: what they haven't so much as begun, more or less by taste, shuffled a little. */
export function pile(house: House, seed = house.turn): Film[] {
  const who = watcher(house);
  const chance = seeded(seed + 11);
  return films.filter(({ id }) => !progress(who, id) && !who.passed.includes(id) && !who.list.includes(id)).map((film) => ({ film, much: taste(who, film) + chance() * 1.6 + (film.away ? 0 : 0.7) })).sort((a, b) => b.much - a.much).map(({ film }) => film);
}
/** What can be watched of it tonight, in the order they mean to. */
export const programme = (who: Profile, ids = who.list) => ids.filter((id) => !filmOf(id).away);
/** How long that lasts, from where each was left, in seconds. */
export const evening = (who: Profile, ids = who.list) => programme(who, ids).reduce((sum, id) => sum + filmOf(id).long - resumeAt(who, id), 0);

const number = (value: unknown, low: number, high: number, otherwise: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : otherwise);
const one = <Of>(value: unknown, of: readonly Of[], otherwise: Of) => (of.includes(value as Of) ? (value as Of) : otherwise);
const ids = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((each): each is FilmId => typeof each === "string" && isFilm(each)))] : []);
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
/** What was written down last time, with whatever can't be read left out. */
export function revive(text: string | null): House {
  const start = fresh();
  let kept: Record<string, unknown>;
  try {
    kept = record(JSON.parse(text ?? ""));
  } catch {
    return start;
  }
  if (kept.version !== 1 || !Array.isArray(kept.profiles)) return start;
  const profiles = kept.profiles.map(record).filter(({ id, name }) => typeof id === "string" && id && typeof name === "string" && name).map((each) => someone(each.id as string, (each.name as string).slice(0, 40), {
    watched: Object.fromEntries(Object.entries(record(each.watched)).filter(([id]) => isFilm(id)).map(([id, been]) => {
      const { at, done, turn } = record(been);
      return [id, { at: number(at, 0, filmOf(id as FilmId).long, 0), done: done === true, turn: number(turn, 0, 1e9, 0) }];
    })),
    list: ids(each.list),
    rated: Object.fromEntries(Object.entries(record(each.rated)).filter(([id, stars]) => isFilm(id) && number(stars, 0.5, 5, 0) === stars)) as Profile["rated"],
    passed: ids(each.passed),
  })).filter(({ id }, index, all) => all.findIndex((other) => other.id === id) === index);
  if (!profiles.length) return start;
  return {
    version: 1,
    who: one(kept.who, profiles.map(({ id }) => id), profiles[0].id),
    profiles,
    subtitles: one(kept.subtitles, [true, false], start.subtitles),
    size: one(kept.size, sizes, start.size),
    speed: one(kept.speed, speeds, 1),
    volume: number(kept.volume, 0, 1, start.volume),
    muted: one(kept.muted, [true, false], start.muted),
    trailers: one(kept.trailers, [true, false], start.trailers),
    together: one(kept.together, [true, false], start.together),
    turn: number(kept.turn, 0, 1e9, start.turn),
  };
}
