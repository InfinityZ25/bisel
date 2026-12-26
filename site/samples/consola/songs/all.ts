/* The songs of Plectrum, in the order they're chosen from: the calm ones first, and before them the one everybody begins with. All of them made up here. */
import type { Song } from "../songs.js";
import { drip } from "./drip.js";
import { kettle } from "./kettle.js";
import { ladder } from "./ladder.js";
import { lift } from "./lift.js";
import { plug } from "./plug.js";
import { sill } from "./sill.js";
import { tile } from "./tile.js";
import { tin } from "./tin.js";

export const songs: Song[] = [kettle, sill, tin, lift, plug, drip, tile, ladder];
