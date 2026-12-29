/*
 * Where it was, drawn. Every place stands on the same street, and the sky is
 * that of the hour on the receipt.
 */
import { useId, type ReactNode } from "react";

import { cn } from "@bisel/react";

import type { PlaceKind } from "./data.js";

const skies: { from: number; top: string; low: string; lit: boolean }[] = [
  { from: 0, top: "oklch(0.3 0.05 285)", low: "oklch(0.42 0.06 300)", lit: true },
  { from: 7, top: "oklch(0.8 0.05 240)", low: "oklch(0.92 0.05 70)", lit: false },
  { from: 10, top: "oklch(0.82 0.055 235)", low: "oklch(0.94 0.02 220)", lit: false },
  { from: 16, top: "oklch(0.72 0.06 260)", low: "oklch(0.88 0.08 60)", lit: true },
  { from: 18, top: "oklch(0.38 0.06 285)", low: "oklch(0.62 0.1 30)", lit: true },
  { from: 21, top: "oklch(0.27 0.045 285)", low: "oklch(0.38 0.06 300)", lit: true },
];
const ink = "oklch(0.3 0.03 290)";
const cream = "oklch(0.95 0.02 85)";

const times = (count: number, draw: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => <g key={index}>{draw(index)}</g>);

/** What's in the window of each shop, in a space 190 by 92. */
const windows: Partial<Record<PlaceKind, ReactNode>> = {
  cafe: (
    <>
      <path d="M0 62h190v5H0z" fill="oklch(0.55 0.07 50)" />
      {times(3, (index) => <g transform={`translate(${18 + index * 32} 44)`}><path d="M0 0h20v8a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9z" fill={["oklch(0.65 0.12 30)", cream, "oklch(0.6 0.07 230)"][index]} /><path d="M20 3h4a4 4 0 0 1 0 9h-5" fill="none" stroke={["oklch(0.65 0.12 30)", cream, "oklch(0.6 0.07 230)"][index]} strokeWidth="3" /></g>)}
      <path d="M128 44h42l-4 4h-34zM146 48h6v14h-6zM138 60h22v3h-22z" fill={cream} /><path d="M133 44c0-14 32-14 32 0z" fill="oklch(0.7 0.09 60)" /><circle cx="149" cy="31" r="3.500" fill="oklch(0.6 0.16 25)" />
      <path d="M60 0v14M130 0v10" stroke={ink} strokeWidth="1.500" /><path d="M48 24a12 12 0 0 1 24 0zM118 20a12 12 0 0 1 24 0z" fill="oklch(0.42 0.06 160)" />
    </>
  ),
  greens: (
    <>
      {times(3, (index) => <g transform={`translate(${6 + index * 61} 46)`}>{times(8, (each) => <circle cx={7 + (each % 5) * 11 + (each > 4 ? 6 : 0)} cy={each > 4 ? 2 : 10} r="7.500" fill={["oklch(0.72 0.16 55)", "oklch(0.62 0.12 140)", "oklch(0.6 0.18 28)"][index]} />)}<path d="M-2 12h58l-4 28H2z" fill="oklch(0.68 0.07 70)" /><path d="M0 24h54" stroke="oklch(0.52 0.07 60)" strokeWidth="2.500" /></g>)}
      <path d="M20 0q4 22-6 30M34 0q-2 20 8 26M120 0q2 18-6 26M150 0q-4 22 6 32" fill="none" stroke="oklch(0.5 0.1 145)" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  corner: (
    <>
      <path d="M0 40h190v4H0zM0 84h190v4H0z" fill="oklch(0.55 0.06 60)" />
      {times(8, (index) => <path d={`M${8 + index * 23} ${index % 3 ? 16 : 10}h13v${index % 3 ? 24 : 30}h-13z`} fill={["oklch(0.66 0.12 40)", "oklch(0.75 0.1 90)", "oklch(0.55 0.08 160)", "oklch(0.6 0.08 250)"][index % 4]} />)}
      {times(6, (index) => <g transform={`translate(${12 + index * 30} 54)`}><path d="M4-6h6v8l4 6v22H0V8l4-6z" fill={["oklch(0.42 0.08 150)", "oklch(0.5 0.12 20)", "oklch(0.7 0.1 85)"][index % 3]} /><path d="M1 14h12v9H1z" fill={cream} /></g>)}
    </>
  ),
  books: (
    <>
      <path d="M0 42h190v4H0zM0 87h190v5H0z" fill="oklch(0.45 0.05 50)" />
      {times(19, (index) => <path d={`M${5 + index * 9.6} ${42 - 22 - ((index * 7) % 13)}h8v${22 + ((index * 7) % 13)}h-8z`} fill={`oklch(${0.45 + ((index * 5) % 7) / 18} 0.09 ${(index * 67) % 360})`} />)}
      {times(5, (index) => <g transform={`translate(${10 + index * 36} 54)`}><path d="M0 0h25v33H0z" fill={`oklch(0.62 0.1 ${(index * 80 + 20) % 360})`} /><path d="M5 7h15M5 12h10" stroke={cream} strokeWidth="2" /></g>)}
    </>
  ),
  lamps: (
    <>
      {times(3, (index) => <g transform={`translate(${34 + index * 61} 0)`}><circle cy={[34, 48, 30][index]} r="26" fill="oklch(0.95 0.1 90)" opacity="0.35" /><path d={`M0 0v${[18, 32, 14][index]}`} stroke={ink} strokeWidth="1.500" /><path d={`M-16 ${[36, 50, 32][index]}c0-${index === 1 ? 24 : 20} 32-${index === 1 ? 24 : 20} 32 0z`} fill={["oklch(0.72 0.12 75)", "oklch(0.6 0.1 30)", "oklch(0.55 0.07 200)"][index]} /><circle cy={[37, 51, 33][index]} r="5" fill="oklch(0.98 0.06 95)" /></g>)}
      <path d="M0 88h190v4H0z" fill="oklch(0.45 0.05 50)" /><path d="M58 88V66M50 88h16M52 66h12l5-13H47z" fill={cream} stroke={cream} strokeWidth="2" />
    </>
  ),
  pharmacy: (
    <>
      <path d="M0 84h190v6H0z" fill="oklch(0.75 0.03 180)" /><path d="M84 14h20v18h18v20h-18v18H84V52H66V32h18z" fill="oklch(0.56 0.1 160)" />
      {times(2, (index) => <g transform={`translate(${14 + index * 132} 44)`}><path d="M4 0h22v9H4zM0 9h30v31H0z" fill={index ? "oklch(0.72 0.1 60)" : "oklch(0.68 0.07 230)"} /><path d="M4 18h22v13H4z" fill={cream} /></g>)}
    </>
  ),
  restaurant: (
    <>
      <path d="M20 58h150v5H20z" fill={cream} /><path d="M26 63h138l-8 29H34z" fill="oklch(0.9 0.02 80)" /><path d="M95 58V38" stroke={cream} strokeWidth="5" /><path d="M95 22c5 6 5 11 0 14-5-3-5-8 0-14z" fill="oklch(0.85 0.15 75)" /><circle cx="95" cy="30" r="22" fill="oklch(0.9 0.12 80)" opacity="0.25" />
      {times(2, (index) => <g transform={`translate(${52 + index * 72} 32)`}><path d="M0 0h14c0 10-2 14-7 14S0 10 0 0z" fill="oklch(0.88 0.06 95)" /><path d="M7 14v12M2 26h10" stroke={cream} strokeWidth="2" /></g>)}
    </>
  ),
};

const shops: Partial<Record<PlaceKind, { wall: string; stripe: string }>> = {
  cafe: { wall: "oklch(0.86 0.045 60)", stripe: "oklch(0.55 0.12 30)" },
  greens: { wall: "oklch(0.8 0.05 140)", stripe: "oklch(0.48 0.09 150)" },
  corner: { wall: "oklch(0.78 0.06 45)", stripe: "oklch(0.45 0.08 255)" },
  books: { wall: "oklch(0.55 0.06 200)", stripe: "oklch(0.72 0.1 80)" },
  lamps: { wall: "oklch(0.82 0.06 85)", stripe: "oklch(0.42 0.05 60)" },
  pharmacy: { wall: "oklch(0.9 0.02 180)", stripe: "oklch(0.56 0.09 165)" },
  restaurant: { wall: "oklch(0.88 0.025 230)", stripe: "oklch(0.45 0.08 240)" },
};

function Shop({ kind, name, lit }: { kind: PlaceKind; name: string; lit: boolean }) {
  const { wall, stripe } = shops[kind]!;
  const glass = lit ? "oklch(0.88 0.09 80)" : "oklch(0.84 0.03 220)";
  return (
    <>
      <path d="M110 40h260v222H110z" fill={wall} /><path d="M102 30h276v12H102z" fill="oklch(0.95 0.015 85)" /><path d="M110 42h260v6H110z" fill="black" opacity="0.1" />
      <path d="M122 60h236v30H122z" fill={stripe} /><text x="240" y="81" textAnchor="middle" fontSize={name.length > 16 ? 16 : 18} fontWeight="600" fill={cream}>{name}</text>
      <path d="M126 148h146v88H126z" fill={glass} />
      <svg x="126" y="142" width="146" height="94" viewBox="0 -4 190 96" preserveAspectRatio="xMidYMax meet">{windows[kind]}</svg>
      <path d="M126 236h146v8H126z" fill="oklch(0.95 0.015 85)" /><path d="M126 148h146v88H126z" fill="none" stroke="oklch(0.95 0.015 85)" strokeWidth="5" />
      <path d="M294 136h54v126h-54z" fill={stripe} /><path d="M301 144h40v72h-40z" fill={glass} /><circle cx="341" cy="226" r="3" fill="oklch(0.85 0.1 85)" />
      {times(12, (index) => <path d={`M${118 + index * 20.33} 104h20.5v26a10.2 10 0 0 1-20.5 0z`} fill={index % 2 ? cream : stripe} />)}<path d="M118 104h244v4H118z" fill="black" opacity="0.12" />
    </>
  );
}

const others: Partial<Record<PlaceKind, (lit: boolean, name: string) => ReactNode>> = {
  station: (lit) => (
    <>
      <path d="M40 262V130a200 130 0 0 1 400 0v132z" fill="oklch(0.72 0.05 40)" /><path d="M66 262V138a174 112 0 0 1 348 0v124z" fill={lit ? "oklch(0.84 0.08 80)" : "oklch(0.88 0.025 220)"} />
      <g stroke="oklch(0.5 0.04 280)" strokeWidth="3" fill="none"><path d="M66 138h348M240 26v112M150 46v92M330 46v92" /><path d="M110 138a130 84 0 0 1 260 0" /></g>
      <path d="M96 172h250c26 0 44 26 48 60v12H96z" fill="oklch(0.55 0.13 355)" /><path d="M96 206h292l3 10H96z" fill={cream} />{times(5, (index) => <path d={`M${112 + index * 44} 182h30v18h-30z`} fill="oklch(0.9 0.05 90)" />)}<path d="M340 182h16c10 4 18 10 22 18h-38z" fill="oklch(0.9 0.05 90)" />
      <path d="M60 244h360v18H60z" fill="oklch(0.45 0.03 280)" /><circle cx="240" cy="98" r="17" fill={cream} /><path d="M240 88v10l7 5" stroke={ink} strokeWidth="2.500" fill="none" strokeLinecap="round" />
    </>
  ),
  cinema: (_, name) => (
    <>
      <path d="M110 34h260v228H110z" fill="oklch(0.45 0.09 20)" /><path d="M214 8h52v96h-52z" fill="oklch(0.6 0.15 25)" />{times(5, (index) => <circle cx="240" cy={22 + index * 15} r="4.500" fill="oklch(0.92 0.11 90)" />)}
      <path d="M92 104h296v52H92z" fill={cream} /><path d="M92 104h296v52H92z" fill="none" stroke="oklch(0.6 0.15 25)" strokeWidth="6" /><text x="240" y="137" textAnchor="middle" fontSize="20" fontWeight="600" fill={ink}>{name}</text>
      {times(14, (index) => <circle cx={104 + index * 21} cy="163" r="4" fill="oklch(0.93 0.11 90)" />)}
      <path d="M150 172h180v90H150z" fill="oklch(0.88 0.09 80)" /><path d="M150 172h180v90H150zM210 172v90M270 172v90" fill="none" stroke="oklch(0.33 0.06 20)" strokeWidth="6" />{times(2, (index) => <path d={`M${118 + index * 224} 180h20v52h-20z`} fill={index ? "oklch(0.6 0.08 230)" : "oklch(0.7 0.11 70)"} />)}
    </>
  ),
  workshop: (lit, name) => (
    <>
      <path d="M70 96 240 34l170 62v166H70z" fill="oklch(0.5 0.07 40)" /><path d="M58 98 240 30l182 68-6 12L240 46 64 110z" fill="oklch(0.34 0.03 280)" /><path d="M150 104h180v26H150z" fill="oklch(0.36 0.04 50)" /><text x="240" y="123" textAnchor="middle" fontSize="17" fontWeight="600" fill={cream}>{name}</text>
      <path d="M130 146h220v116H130z" fill={lit ? "oklch(0.84 0.09 75)" : "oklch(0.8 0.05 75)"} /><path d="M112 146h18v116h-18zM350 146h18v116h-18z" fill="oklch(0.42 0.06 160)" />
      <path d="M160 222h160v9H160zM172 231h9v31h-9zM300 231h9v31h-9z" fill="oklch(0.55 0.08 55)" /><path d="M186 206h92l8 16h-92z" fill="oklch(0.78 0.08 70)" /><path d="M164 150v42M180 150v56M198 150v34M216 150v48" stroke="oklch(0.62 0.09 60)" strokeWidth="9" /><path d="M262 168h40l12 8h-52z" fill="oklch(0.75 0.01 260)" /><circle cx="258" cy="171" r="6" fill="none" stroke="oklch(0.45 0.08 40)" strokeWidth="5" />
    </>
  ),
  house: (lit) => (
    <>
      <path d="M40 74h120v188H40z" fill="oklch(0.72 0.07 45)" /><path d="M160 40h160v222H160z" fill="oklch(0.86 0.045 85)" /><path d="M320 88h120v174H320z" fill="oklch(0.68 0.05 230)" /><path d="M152 30h176v13H152zM34 66h126v10H34zM320 80h126v10H320z" fill={cream} />
      {times(6, (index) => <g transform={`translate(${182 + (index % 2) * 68} ${60 + Math.floor(index / 2) * 56})`}><path d="M0 0h44v38H0z" fill={lit && index !== 1 ? "oklch(0.9 0.11 85)" : "oklch(0.72 0.05 230)"} /><path d="M22 0v38M0 18h44" stroke={cream} strokeWidth="3.500" /><path d="M-4 38h52v5H-4z" fill={cream} /></g>)}
      {times(4, (index) => <path key={index} d={`M${56 + (index % 2) * 50} ${96 + Math.floor(index / 2) * 60}h30v36h-30z`} fill="oklch(0.78 0.05 230)" />)}{times(4, (index) => <path key={index} d={`M${338 + (index % 2) * 50} ${110 + Math.floor(index / 2) * 60}h30v36h-30z`} fill={lit ? "oklch(0.88 0.1 85)" : "oklch(0.82 0.04 230)"} />)}
      <path d="M222 222h36v40h-36z" fill="oklch(0.5 0.13 300)" /><circle cx="250" cy="244" r="2.500" fill="oklch(0.88 0.1 85)" />
    </>
  ),
  baths: () => (
    <>
      <path d="M60 120h360v142H60z" fill="oklch(0.88 0.03 200)" /><path d="M48 104h384v18H48z" fill="oklch(0.55 0.08 220)" />{times(6, (index) => <path d={`M${84 + index * 54} 196v-30a18 18 0 0 1 36 0v30z`} fill="oklch(0.74 0.06 220)" />)}
      <path d="M60 214h360v48H60z" fill="oklch(0.68 0.09 215)" /><path d="M72 228q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0M84 244q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="oklch(0.92 0.03 210)" strokeWidth="3.500" strokeLinecap="round" />
      <circle cx="306" cy="222" r="9" fill="oklch(0.7 0.09 50)" /><path d="M297 219a9 9 0 0 1 18 0z" fill="oklch(0.6 0.17 25)" />
    </>
  ),
  church: (lit) => (
    <>
      <path d="M190 110h200v152H190z" fill="oklch(0.78 0.03 80)" /><path d="M178 114 290 56l112 58z" fill="oklch(0.45 0.05 280)" /><path d="M100 90h92v172h-92z" fill="oklch(0.84 0.03 80)" /><path d="M94 92 146-10l52 102z" fill="oklch(0.42 0.05 280)" />
      <path d="M130 140v-14a16 16 0 0 1 32 0v14z" fill="oklch(0.35 0.03 280)" /><path d="M124 262v-52a22 22 0 0 1 44 0v52z" fill="oklch(0.4 0.07 35)" />{times(3, (index) => <path d={`M${214 + index * 56} 224v-52a17 19 0 0 1 34 0v52z`} fill={lit ? "oklch(0.86 0.12 80)" : "oklch(0.68 0.08 280)"} />)}{times(3, (index) => <path d={`M${231 + index * 56} 154v70M${214 + index * 56} 190h34`} stroke="oklch(0.5 0.04 80)" strokeWidth="2.500" />)}
    </>
  ),
  school: (lit) => (
    <>
      <path d="M44 120h392v142H44z" fill="oklch(0.62 0.1 35)" /><path d="M44 112h392v12H44z" fill={cream} /><path d="M190 74h100v188H190z" fill="oklch(0.68 0.1 38)" /><path d="M180 78 240 36l60 42z" fill="oklch(0.4 0.05 280)" />
      <circle cx="240" cy="106" r="17" fill={cream} /><path d="M240 96v10l-7 6" fill="none" stroke={ink} strokeWidth="2.500" strokeLinecap="round" />{times(6, (index) => <path d={`M${64 + (index % 3) * 40 + (index > 2 ? 246 : 0)} 146h28v44h-28z`} fill={lit ? "oklch(0.88 0.1 85)" : "oklch(0.84 0.04 225)"} />)}
      <path d="M212 262v-66a28 28 0 0 1 56 0v66z" fill="oklch(0.42 0.07 160)" /><path d="M240 168v94" stroke={cream} strokeWidth="2.500" />
    </>
  ),
};

export function Place({ kind, name, time, className }: { kind: PlaceKind; name: string; time: string; className?: string }) {
  const id = useId();
  const hour = Number(time.slice(0, 2));
  const sky = skies.findLast((each) => each.from <= hour)!;
  return (
    <svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`${name}, drawn`} className={cn("block size-full", className)}>
      <defs><linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={sky.top} /><stop offset="1" stopColor={sky.low} /></linearGradient></defs>
      <path d="M0 0h480v300H0z" fill={`url(#${id}sky)`} />
      <path d="M0 150h60v112H0zM420 130h60v132h-60zM60 176h60v86H60zM366 168h60v94h-60z" fill={sky.low} opacity="0.5" /><path d="M0 150h60v112H0zM420 130h60v132h-60zM60 176h60v86H60zM366 168h60v94h-60z" fill="oklch(0.45 0.04 285)" opacity="0.28" />
      {others[kind]?.(sky.lit, name) ?? <Shop kind={kind in shops ? kind : "corner"} name={name} lit={sky.lit} />}
      <path d="M0 262h480v38H0z" fill="oklch(0.62 0.02 285)" /><path d="M0 262h480v7H0z" fill="oklch(0.8 0.015 80)" />
      <g transform="translate(-26)"><path d="M430 262V112" stroke="oklch(0.3 0.02 285)" strokeWidth="5" /><path d="M418 112h24l-5-18h-14z" fill={sky.lit ? "oklch(0.93 0.12 90)" : "oklch(0.9 0.02 220)"} stroke="oklch(0.3 0.02 285)" strokeWidth="3" />{sky.lit && <circle cx="430" cy="104" r="30" fill="oklch(0.93 0.12 90)" opacity="0.22" />}</g>
    </svg>
  );
}
