/* Twenty-four films, twenty-four sheets, one printer. */
import type { FilmId } from "../films.js";
import { cat, length, menders, nil, tall, umbrellas } from "./people.js";
import { birches, floors, garden, landing, snowed, spare, surveyor, volcano } from "./places.js";
import type { Poster } from "./press.js";
import { address, insured, pistols, reverse } from "./things.js";
import { delayed, east, keeper, king, lamp, water } from "./tonight.js";

export const posters: Record<FilmId, Poster> = { delayed, east, keeper, lamp, water, king, umbrellas, reverse, surveyor, landing, tall, snowed, garden, pistols, floors, menders, length, insured, address, birches, nil, volcano, spare, cat };
