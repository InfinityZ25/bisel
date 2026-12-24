/* What every part of the page can see and do. */
import { createContext, useContext } from "react";

import type { Actions } from "./actions.js";
import type { Colleague } from "./company.js";
import type { Thread } from "./data.js";
import type { Folder, Post } from "./post.js";

export type Desk = {
  post: Post;
  folder: Folder;
  /** What the folder shows now, narrowed by what's being looked for. */
  shown: Thread[];
  open: Thread | null;
  /** The ones an action is about: those selected, or the open one. */
  meant: string[];
  query: string;
  setQuery: (query: string) => void;
  narrow: boolean;
  finger: boolean;
  locale: string;
  company: Colleague[];
  act: Actions;
  ask: (what: "keys" | "find" | "snooze" | "assign" | "label", ids?: string[]) => void;
};
export const DeskContext = createContext<Desk>(null!);
export const useDesk = () => useContext(DeskContext);
