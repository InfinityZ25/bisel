/*
 * A pack of cards for the examples: four suits, nine of each, every one drawn
 * from its number. They're paper, so they're the same colour by day and by night.
 */
import type { ReactNode } from "react";

export type Suit = "sun" | "tide" | "leaf" | "peak";
export type PlayingCard = { id: string; suit: Suit; rank: number };

export const suits: Suit[] = ["sun", "tide", "leaf", "peak"];
const names: Record<Suit, string> = { sun: "suns", tide: "tides", leaf: "leaves", peak: "peaks" };
export const nameOf = ({ suit, rank }: PlayingCard) => `${rank} of ${names[suit]}`;
/** All thirty-six, in an order that looks shuffled and is the same every time. */
export const pack: PlayingCard[] = Array.from({ length: 36 }, (_, at) => {
  const place = (at * 23 + 7) % 36;
  return { id: `${suits[place % 4]}${Math.floor(place / 4) + 1}`, suit: suits[place % 4], rank: Math.floor(place / 4) + 1 };
});

const ink: Record<Suit, string> = { sun: "oklch(0.55 0.15 48)", tide: "oklch(0.42 0.085 232)", leaf: "oklch(0.42 0.085 150)", peak: "oklch(0.36 0.06 300)" };
const paper = "oklch(0.965 0.016 88)";
const round = (value: number) => Math.round(value * 10) / 10;

const drawn: Record<Suit, (rank: number) => ReactNode> = {
  sun: (rank) => {
    const rays = 8 + rank * 2;
    return (
      <>
        <path d="M0 0h100v140H0z" fill="oklch(0.9 0.085 82)" />
        <g fill="oklch(0.74 0.15 62)">
          {Array.from({ length: rays }, (_, at) => {
            const [from, to] = [at, at + 0.5].map((each) => (each / rays) * 2 * Math.PI - Math.PI / 2);
            const far = (angle: number) => `${round(50 + 130 * Math.cos(angle))} ${round(84 + 130 * Math.sin(angle))}`;
            return <path key={at} d={`M50 84L${far(from)}L${far(to)}z`} />;
          })}
        </g>
        <circle cx="50" cy="84" r={18 + rank * 1.6} fill="oklch(0.62 0.18 40)" />
        <circle cx="50" cy="84" r={11 + rank * 1.2} fill="oklch(0.86 0.13 82)" />
      </>
    );
  },
  tide: (rank) => {
    const rows = 2 + rank;
    const deep = 118 / rows;
    return (
      <>
        <path d="M0 0h100v140H0z" fill="oklch(0.9 0.03 220)" />
        <circle cx="66" cy={round(74 - rank * 4.4)} r="17" fill="oklch(0.97 0.03 95)" />
        {Array.from({ length: rank }, (_, row) => {
          const top = 140 - deep * (rank - row) * 0.94;
          const wide = 25;
          const start = row % 2 ? -wide : -wide / 2;
          return <path key={row} fill={`oklch(${round((0.74 - (row / Math.max(1, rank)) * 0.38) * 100) / 100} 0.09 ${226 + row * 2})`} d={`M${start} 145V${round(top)}${Array.from({ length: 6 }, () => `q${wide / 2} ${round(-deep * 0.62)} ${wide} 0`).join("")}V145z`} />;
        })}
      </>
    );
  },
  leaf: (rank) => (
    <>
      <path d="M0 0h100v140H0z" fill="oklch(0.91 0.045 128)" />
      <path d={`M50 150V${round(108 - rank * 8.4)}`} stroke="oklch(0.4 0.07 150)" strokeWidth="2.4" />
      {Array.from({ length: rank }, (_, at) => {
        const last = at === rank - 1;
        const y = 128 - at * 9.4;
        const side = at % 2 ? -1 : 1;
        const size = 1.18 - at * 0.05;
        return <path key={at} transform={`translate(50 ${round(last ? 118 - rank * 8.6 : y)}) rotate(${last ? 0 : side * 58}) scale(${round(size * 100) / 100})`} d="M0 0C-15 -10 -14 -28 0 -42C14 -28 15 -10 0 0z" fill={`oklch(${round((0.45 + ((at * 3) % 5) * 0.055) * 100) / 100} 0.1 ${140 + ((at * 7) % 20)})`} />;
      })}
    </>
  ),
  peak: (rank) => (
    <>
      <path d="M0 0h100v140H0z" fill="oklch(0.88 0.04 30)" />
      <circle cx="30" cy="58" r="12" fill="oklch(0.97 0.04 80)" />
      {Array.from({ length: rank }, (_, at) => {
        const share = rank > 1 ? at / (rank - 1) : 1;
        const top = 62 + share * 44 - (rank - at) * 1.4;
        const middle = 50 + (at % 2 ? 1 : -1) * (12 + ((at * 11) % 26));
        return <path key={at} d={`M${round(middle)} ${round(top)}L${round(middle + 70)} 145H${round(middle - 70)}z`} fill={`oklch(${round((0.74 - share * 0.44) * 100) / 100} ${round((0.055 + share * 0.03) * 1000) / 1000} ${round(340 - share * 50)})`} />;
      })}
    </>
  ),
};

/** The front of one. The figure is in the corner that shows when it's held with others. */
export function CardFront({ card }: { card: PlayingCard }) {
  return (
    <svg direction="ltr" viewBox="0 0 100 140" className="block size-full" aria-hidden>
      <path d="M0 0h100v140H0z" fill={paper} />
      <svg x="7" y="31" width="86" height="102" viewBox="0 20 100 118.6" preserveAspectRatio="xMidYMax slice">{drawn[card.suit](card.rank)}</svg>
      <text x="8.5" y="24" fill={ink[card.suit]} fontSize="22" fontWeight="650" letterSpacing="-1" style={{ fontFamily: "var(--bisel-font)" }}>{card.rank}</text>
      <g transform="translate(84 16)" fill={ink[card.suit]}>
        {card.suit === "sun" && <><circle r="4" /><path d="M0 -8v2.4M0 5.6V8M-8 0h2.4M5.6 0H8M-5.7 -5.7l1.7 1.7M4 4l1.7 1.7M-5.7 5.7l1.7 -1.7M4 -4l1.7 -1.7" stroke={ink.sun} strokeWidth="1.6" /></>}
        {card.suit === "tide" && <path d="M-8 -3q4 -5 8 0t8 0M-8 3q4 -5 8 0t8 0" fill="none" stroke={ink.tide} strokeWidth="2.4" strokeLinecap="round" />}
        {card.suit === "leaf" && <path d="M0 8C-8 3 -7 -4 0 -9C7 -4 8 3 0 8z" />}
        {card.suit === "peak" && <path d="M-8.5 7L-1.5 -7L3 1L5 -2L9 7z" />}
      </g>
    </svg>
  );
}

/** The back they all share. */
export function CardBack() {
  return (
    <svg viewBox="0 0 100 140" className="block size-full" aria-hidden>
      <path d="M0 0h100v140H0z" fill={paper} />
      <rect x="6" y="6" width="88" height="128" rx="6" fill="oklch(0.33 0.06 255)" />
      <g fill="none" stroke="oklch(0.8 0.09 80)" strokeWidth="0.9">
        {Array.from({ length: 9 }, (_, at) => <path key={at} opacity={round(1 - at * 0.085)} d={`M50 ${12 + at * 6}L${88 - at * 4.2} 70L50 ${128 - at * 6}L${12 + at * 4.2} 70z`} />)}
        <path d="M12 40V12H40M60 12H88V40M88 100V128H60M40 128H12V100" />
      </g>
    </svg>
  );
}
