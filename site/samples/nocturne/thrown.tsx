import type { ReactNode } from "react";

import type { Thrown } from "./reels.js";

/* Cut out of paper with the same scissors as the posters. */
const drawn: Record<Thrown, ReactNode> = {
  heart: <><path fill="#e4392c" d="M20 35C8 26 3.5 20 3.5 13.5C3.5 8.5 7.5 5 12 5c3.4 0 6.2 1.8 8 5 1.8-3.2 4.6-5 8-5 4.5 0 8.5 3.5 8.5 8.5C36.5 20 32 26 20 35Z" /><path fill="#b92419" d="M20 10c1.8-3.2 4.6-5 8-5 4.5 0 8.5 3.5 8.5 8.5C36.5 20 32 26 20 35Z" /></>,
  corn: <><path fill="#f3c64b" d="M15 26h10l-1.5 9h-7Z" /><path fill="#fff6df" d="M9 26c-5-1-6.5-7-2.5-10C5 10 11 6 15.5 8.5 18.5 3.5 26 4 27.5 9c5.5-.5 8.5 5.5 5.5 9.5 2.5 4.5-1.5 9-6 8-3 3.5-8.5 3.5-11 .5-2 1-5 .5-7-1Z" /><path fill="#ecd9a8" d="M20 28.9c-2 .2-4-.6-5-1.9-2 1-4.5.6-6-1-1.5-.3-2.7-1-3.4-2 6 2 9.4 1 11.4-2 2 3 8 3 10.5.5 2 2 5 2 7.5-.3-1 3.3-4.3 5-8 4.3-1.7 1.6-4 2.3-7 2.4Z" /></>,
  laugh: <><path fill="#f3b72f" d="M20 3 24.6 7.3 30.8 6 32.6 12 38 15.4 35.6 21.2 37.6 27.2 31.8 29.8 29 35.5 22.8 34.5 17.2 37.5 12.8 33 6.6 32.6 5.6 26.4 1.5 21.6 5 16.3 4.8 10 10.9 8.5 14.2 3.5Z" /><path fill="none" stroke="#3a1c17" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" d="M10.5 14v12M10.5 20h6M16.5 14v12M21.5 26l4-12 4 12M23 22h5" /></>,
  gasp: <><circle cx="20" cy="20" r="16.5" fill="#f4ecd5" /><path fill="#dccfae" d="M20 36.5A16.5 16.5 0 0 0 31.7 8.3C31 24 22 32 8.5 32A16.4 16.4 0 0 0 20 36.5Z" /><circle cx="13.5" cy="16" r="2.3" fill="#23272b" /><circle cx="26.5" cy="16" r="2.3" fill="#23272b" /><ellipse cx="20" cy="26" rx="4.2" ry="5.4" fill="#23272b" /></>,
  clap: <><path fill="#dda768" d="M8 20.5 17 8.6c1.7-2.2 5-.3 3.9 2.3l1.6-1.9c2-2.2 5 .4 3.4 2.8l.9-1c2-2 4.7.6 3.2 2.9-1.8 2.7 1.5 2.6.2 5.3l-4.5 9.3c-3 6-10.5 7.4-15 3.5S4.7 25 8 20.5Z" /><path fill="#8a5638" d="M14 35.7c-4.8-1-7.2-5.2-7-9 2 5 7 7.5 12 6 5.5-1.7 8-6.7 10.7-13 .6 0 1 .3.6 1.5l-4.6 9.5c-2.3 4.4-7.3 6-11.7 5Z" /><path stroke="#fff6df" strokeWidth="2.2" strokeLinecap="round" d="M29.5 5.5 31 3M34 9.5l3-1.3M34.5 14.5l3 .8" /></>,
  tear: <><path fill="#6fb4d6" d="M20 3.5c5.5 8.5 11 14 11 21a11 11 0 0 1-22 0c0-7 5.5-12.5 11-21Z" /><path fill="#4488ad" d="M20 3.5c5.5 8.5 11 14 11 21a11 11 0 0 1-11 11c6-5 6.5-17 0-32Z" /></>,
};
export const Thing = ({ what, className }: { what: Thrown; className?: string }) => <svg viewBox="0 0 40 40" aria-hidden className={className}>{drawn[what]}</svg>;
