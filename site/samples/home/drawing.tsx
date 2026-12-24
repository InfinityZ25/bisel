/*
 * The flat, drawn in daylight. The light is painted over the floors and the
 * furniture; the walls and doors stand above it.
 */
import { memo, type ReactNode } from "react";

import { FRONT_DOOR, HEIGHT, WIDTH, walls, windows, type Rect } from "./flat.js";

const oak = "#dcc29c";
const wood = "#b88a5c";
const dark = "#8a6242";
const cream = "#f3ecdf";
const linen = "#fbf8f2";
const green = "#4d8073";
const deep = "#3f6d61";
const clay = "#d08a5a";
const blue = "#8fb0bd";
const white = "#fdfcfa";
const steel = "#c4c9c9";
const leaf = "#6f9b62";

const viewBox = `0 0 ${WIDTH} ${HEIGHT}`;

/** A piece of furniture: what it's made of, over the soft shade it makes on the floor. */
function Piece({ at: [x, y, width, height], r = 6, fill, high = 5, children }: { at: Rect; r?: number; fill: string; high?: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x - 1} y={y + 1} width={width + 2} height={height + high} rx={r + 1} fill="#2b2118" opacity="0.1" />
      <rect x={x} y={y} width={width} height={height + high * 0.4} rx={r} fill="#2b2118" opacity="0.16" />
      <rect x={x} y={y} width={width} height={height} rx={r} fill={fill} />
      {children}
    </g>
  );
}
function Round({ x, y, r, fill, high = 5, children }: { x: number; y: number; r: number; fill: string; high?: number; children?: ReactNode }) {
  return (
    <g>
      <circle cx={x} cy={y + high * 0.7} r={r + 1.5} fill="#2b2118" opacity="0.14" />
      <circle cx={x} cy={y} r={r} fill={fill} />
      {children}
    </g>
  );
}
const Soft = ({ at: [x, y, width, height], r = 8, fill }: { at: Rect; r?: number; fill: string }) => (
  <>
    <rect x={x} y={y} width={width} height={height} rx={r} fill={fill} />
    <rect x={x + 1} y={y + 1} width={width - 2} height={height - 2} rx={r - 1} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="2" />
  </>
);
const Chair = ({ x, y, turn = 0, fill = wood }: { x: number; y: number; turn?: number; fill?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-20" y="-16" width="40" height="40" rx="8" fill="#2b2118" opacity="0.13" />
    <rect x="-20" y="-20" width="40" height="40" rx="9" fill={fill} />
    <rect x="-20" y="-24" width="40" height="9" rx="4.5" fill={dark} />
  </g>
);
function Plant({ x, y, size, pot = clay }: { x: number; y: number; size: number; pot?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy="5" r={size * 0.8} fill="#2b2118" opacity="0.12" />
      <circle r={size * 0.42} fill={pot} />
      {Array.from({ length: 9 }, (_, index) => (
        <path key={index} d={`M0 0Q${size * 0.34} ${-size * 0.42} 0 ${-size * (index % 2 ? 0.82 : 1)}Q${-size * 0.34} ${-size * 0.42} 0 0`} fill={index % 3 ? leaf : "#86ad74"} stroke="#4f7a49" strokeOpacity="0.35" transform={`rotate(${index * 40 + 12})`} />
      ))}
    </g>
  );
}

/** Floors and everything that stands on them. */
export const Floors = memo(function Floors() {
  return (
    <svg aria-hidden viewBox={viewBox} className="absolute inset-0 size-full">
      <defs>
        <pattern id="nido-oak" width="240" height="72" patternUnits="userSpaceOnUse">
          <rect width="240" height="72" fill={oak} />
          <path d="M0 24h150v24H0zM90 48h150v24H90z" fill="#d6ba92" />
          <path d="M0 0h240M0 24h240M0 48h240M60 0v24M150 24v24M90 48v24M200 48v24" stroke="#b8976c" strokeOpacity="0.5" />
        </pattern>
        <pattern id="nido-tile" width="46" height="46" patternUnits="userSpaceOnUse">
          <rect width="46" height="46" fill="#dedfd8" />
          <path d="M0 0h46M0 0v46" stroke="#bfc2b9" strokeWidth="1.5" />
        </pattern>
        <pattern id="nido-small" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#cfdedb" />
          <path d="M0 0h22M0 0v22" stroke="#aac2bd" strokeWidth="1.2" />
        </pattern>
        <pattern id="nido-deck" width="34" height="34" patternUnits="userSpaceOnUse">
          <rect width="34" height="34" fill="#cbb393" />
          <path d="M0 0h34M0 17h34" stroke="#9d8462" strokeOpacity="0.7" strokeWidth="1.6" />
        </pattern>
      </defs>
      <g id="nido-floors">
      <rect x="34" y="0" width="342" height="118" fill="url(#nido-deck)" />
      <rect x="10" y="120" width="1100" height="740" fill="url(#nido-oak)" />
      <rect x="14" y="496" width="422" height="360" fill="url(#nido-tile)" />
      <rect x="90" y="486" width="200" height="20" fill={wood} />
      <rect x="566" y="606" width="200" height="250" fill="url(#nido-small)" />

      {/* Balcony */}
      <Round x={178} y={72} r={23} fill={clay}><circle cx="178" cy="72" r="15" fill="#dda077" /></Round>
      <Round x={228} y={80} r={16} fill={white} />
      <Round x={278} y={74} r={23} fill={clay}><circle cx="278" cy="74" r="15" fill="#dda077" /></Round>
      <Plant x={350} y={86} size={22} pot="#8d8f8c" />

      {/* Living room */}
      <rect x="262" y="186" width="300" height="226" rx="10" fill={cream} />
      <rect x="272" y="196" width="280" height="206" rx="6" fill="none" stroke="#d8c7a9" strokeWidth="3" />
      <path d="M272 299h280M412 196v206" stroke="#e4d7c0" strokeWidth="2" />
      <Piece at={[222, 176, 96, 246]} r={16} fill={deep}>
        <Soft at={[246, 190, 66, 106]} r={12} fill={green} />
        <Soft at={[246, 302, 66, 106]} r={12} fill={green} />
        <Soft at={[240, 196, 26, 44]} fill={clay} />
        <Soft at={[240, 358, 26, 44]} fill={cream} />
      </Piece>
      <Piece at={[318, 344, 74, 78]} r={14} fill={deep}><Soft at={[320, 350, 66, 64]} r={12} fill={green} /></Piece>
      <Round x={432} y={296} r={44} fill={wood}>
        <circle cx="432" cy="296" r="38" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="2" />
        <rect x="446" y="304" width="22" height="16" rx="2" fill={blue} transform="rotate(18 457 312)" />
      </Round>
      <Piece at={[602, 200, 34, 196]} r={4} fill={wood}><path d="M619 206v184" stroke={dark} strokeOpacity="0.4" /></Piece>
      <Piece at={[606, 226, 9, 144]} r={3} fill="#2f3233" high={2} />
      <Piece at={[304, 460, 184, 28]} r={3} fill={dark}>
        {[clay, cream, green, blue, "#c9a24e", cream, deep, clay, blue, cream, "#c9a24e", green, cream, clay, deep, blue, cream].map((fill, index) => <rect key={index} x={309 + index * 10.4} y={index % 4 === 1 ? 465 : 462} width={index % 3 ? 8.6 : 7} height={index % 4 === 1 ? 20 : 23} rx="1" fill={fill} />)}
      </Piece>
      <g transform="rotate(-38 108 398)"><Piece at={[72, 364, 74, 70]} r={18} fill={clay}><Soft at={[80, 378, 58, 52]} r={12} fill="#dda077" /></Piece></g>
      <Round x={62} y={452} r={17} fill={wood} high={3} />
      <Plant x={594} y={164} size={34} />
      <Plant x={384} y={158} size={24} pot="#8d8f8c" />

      {/* Bedroom */}
      <rect x="790" y="246" width="264" height="150" rx="10" fill="#dfe4df" />
      <rect x="798" y="254" width="248" height="134" rx="6" fill="none" stroke="#c0cbc4" strokeWidth="3" />
      <Piece at={[830, 286, 184, 200]} r={8} fill={wood}>
        <rect x="836" y="290" width="172" height="188" rx="8" fill={linen} />
        <Soft at={[846, 434, 72, 38]} r={12} fill={white} />
        <Soft at={[926, 434, 72, 38]} r={12} fill={white} />
        <path d="M836 298a8 8 0 0 1 8-8h156a8 8 0 0 1 8 8v110q-44 12-86 2t-86 2z" fill={blue} />
        <path d="M836 412q44-12 86-2t86-2v14q-44 12-86 2t-86 2z" fill="#b5ccd4" />
        <path d="M880 300q8 50-4 96M952 304q-6 44 4 90" stroke="#7898a6" strokeOpacity="0.5" strokeWidth="2.5" fill="none" />
      </Piece>
      <Piece at={[780, 444, 42, 42]} r={5} fill={wood} />
      <Piece at={[1022, 444, 42, 42]} r={5} fill={wood} />
      <Piece at={[654, 150, 54, 214]} r={3} fill={cream}><path d="M654 221h54M654 292h54" stroke="#c9bba1" strokeWidth="2" /><path d="M702 210v8M702 226v8M702 281v8M702 297v8" stroke={dark} strokeWidth="3" strokeLinecap="round" /></Piece>
      <Plant x={1062} y={166} size={28} />

      {/* Kitchen */}
      <Piece at={[22, 790, 344, 58]} r={3} fill={cream}>
        <rect x="22" y="790" width="344" height="7" fill={dark} opacity="0.35" />
        <rect x="66" y="803" width="78" height="36" rx="6" fill={steel} /><rect x="71" y="808" width="68" height="26" rx="5" fill="#a9b0b0" /><path d="M105 842v-16" stroke="#7d8585" strokeWidth="4" strokeLinecap="round" />
        <rect x="258" y="800" width="80" height="42" rx="5" fill="#333738" />
        {[[277, 811], [277, 831], [319, 811], [319, 831]].map(([x, y], index) => <circle key={index} cx={x} cy={y} r={index % 3 ? 6.5 : 8} fill="none" stroke="#8b9192" strokeWidth="2" />)}
        <rect x="160" y="806" width="34" height="26" rx="3" fill={wood} />
      </Piece>
      <Piece at={[368, 784, 60, 64]} r={5} fill={white}><path d="M368 794h60" stroke="#cfd2cf" strokeWidth="2" /><path d="M376 788h14" stroke="#9aa09c" strokeWidth="3" strokeLinecap="round" /></Piece>
      <Chair x={156} y={600} /><Chair x={254} y={600} /><Chair x={156} y={714} turn={180} /><Chair x={254} y={714} turn={180} />
      <Piece at={[108, 610, 196, 92]} r={14} fill={wood}>
        <rect x="112" y="614" width="188" height="84" rx="11" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="2" />
        <circle cx="154" cy="634" r="13" fill={white} /><circle cx="154" cy="634" r="8" fill="#e6e9e4" /><circle cx="256" cy="680" r="13" fill={white} /><circle cx="256" cy="680" r="8" fill="#e6e9e4" />
      </Piece>
      <Plant x={398} y={646} size={23} />

      {/* Hall */}
      <rect x="474" y="622" width="54" height="196" rx="5" fill={green} />
      <rect x="480" y="628" width="42" height="184" rx="3" fill="none" stroke="#a7c7bb" strokeOpacity="0.8" strokeWidth="2.5" />
      <Piece at={[444, 676, 22, 104]} r={3} fill={wood}><path d="M444 710h22M444 744h22" stroke={dark} strokeOpacity="0.5" strokeWidth="2" /></Piece>
      <rect x="534" y="822" width="13" height="24" rx="6" fill={clay} /><rect x="518" y="822" width="13" height="24" rx="6" fill={clay} />

      {/* Lia's room */}
      <circle cx="896" cy="664" r="84" fill="#eec46a" /><circle cx="896" cy="664" r="62" fill="#f4e3b8" /><circle cx="896" cy="664" r="38" fill="#e59a7c" />
      <Piece at={[978, 504, 114, 32]} r={3} fill={cream}>
        {[["#e59a7c", 986, 26], [blue, 1016, 18], ["#eec46a", 1038, 24], ["#c8a6c9", 1066, 18]].map(([fill, x, width]) => <rect key={x} x={x} y="510" width={width} height="20" rx="3" fill={fill as string} />)}
      </Piece>
      <Piece at={[904, 758, 192, 88]} r={8} fill={wood}>
        <rect x="909" y="763" width="182" height="78" rx="8" fill={linen} />
        <path d="M909 771a8 8 0 0 1 8-8h118q-9 40 2 78H917a8 8 0 0 1-8-8z" fill="#e59a7c" />
        {[[932, 784], [966, 812], [1000, 782], [940, 824], [1010, 822]].map(([x, y], index) => <circle key={index} cx={x} cy={y} r="4.5" fill="#f6d3bf" />)}
        <Soft at={[1046, 778, 38, 50]} r={12} fill={white} />
      </Piece>
      <Piece at={[1046, 598, 50, 134]} r={4} fill={cream}><rect x="1062" y="640" width="24" height="32" rx="2" fill={white} stroke="#d9cfbb" /><path d="M1067 700l16 10" stroke={clay} strokeWidth="4" strokeLinecap="round" /></Piece>
      <Chair x={1022} y={664} turn={-90} fill="#e59a7c" />
      <Piece at={[784, 800, 44, 44]} r={5} fill={wood} />
      <g transform="translate(852 718)"><circle r="13" fill="#b98f66" /><circle cx="-10" cy="-9" r="5.5" fill="#b98f66" /><circle cx="10" cy="-9" r="5.5" fill="#b98f66" /><circle cy="3" r="6" fill="#e6cfb3" /></g>
      <g strokeWidth="1"><rect x="930" y="700" width="13" height="13" rx="2" fill={blue} transform="rotate(14 936 706)" /><rect x="944" y="688" width="13" height="13" rx="2" fill={leaf} transform="rotate(-20 950 694)" /></g>

      {/* Bathroom */}
      <rect x="622" y="716" width="66" height="50" rx="6" fill={cream} />
      <Piece at={[576, 784, 180, 62]} r={12} fill={white}><rect x="583" y="790" width="166" height="50" rx="22" fill="#e3ecec" /><circle cx="604" cy="815" r="4" fill={steel} /><path d="M578 803h10M578 827h10" stroke={steel} strokeWidth="4" strokeLinecap="round" /></Piece>
      <Piece at={[574, 688, 46, 74]} r={6} fill={cream}><ellipse cx="599" cy="725" rx="16" ry="24" fill={white} /><ellipse cx="599" cy="725" rx="11" ry="18" fill="#dfe8e8" /></Piece>
      <Piece at={[740, 676, 18, 52]} r={4} fill={white} high={3} />
      <g><ellipse cx="724" cy="705" rx="22" ry="17" fill="#2b2118" opacity="0.12" /><ellipse cx="723" cy="702" rx="22" ry="17" fill={white} /><ellipse cx="722" cy="702" rx="14" ry="10" fill="#dfe8e8" /></g>
      </g>
    </svg>
  );
});

const wallPath = walls.map(([x, y, width, height]) => `M${x} ${y}h${width}v${height}h${-width}z`).join("");

/** Walls, windows and doors. */
export const Walls = memo(function Walls({ doorOpen }: { doorOpen: boolean }) {
  return (
    <svg aria-hidden viewBox={viewBox} className="nido-walls absolute inset-0 size-full overflow-visible">
      {/* The rail of the balcony */}
      <path d="M37 112V6a3 3 0 0 1 3-3h330a3 3 0 0 1 3 3v106" fill="none" className="nido-rail" strokeWidth="6" />
      {/* The shade they make along their foot */}
      <path d={wallPath} transform="translate(0 6)" fill="#17120c" opacity="0.22" />
      <path d={wallPath} transform="translate(0 2)" fill="#17120c" opacity="0.16" />
      {/* Only the outer half of this line shows, so the walls are one shape. */}
      <path d={wallPath} className="nido-wall-edge" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={wallPath} className="nido-wall" />
      <g className="nido-leaf">
        <rect x="581" y="410" width="5" height="80" rx="1.5" />
        <rect x="662" y="412" width="5" height="78" rx="1.5" />
        <rect x="772" y="587" width="78" height="5" rx="1.5" />
        <rect x="674" y="603.5" width="62" height="5" rx="1.5" />
      </g>
      <g className="nido-swing" fill="none">
        <path d="M584 410A80 80 0 0 0 504 490" /><path d="M664 412a80 80 0 0 1 78 78" />
      </g>
      {windows.map((pane) => {
        const long = pane.to - pane.from;
        const at = { south: `translate(${pane.from} 110)`, north: `translate(${pane.from} 850)`, east: `translate(20 ${pane.from}) rotate(90)`, west: `translate(1120 ${pane.from}) rotate(90)` }[pane.side];
        return (
          <g key={`${pane.room} ${pane.side} ${pane.from}`} transform={at}>
            <rect width={long} height="20" className="nido-frame" />
            <rect x="4" y="6" width={long - 8} height="8" className="nido-glass" />
            <rect x="4" y="6" width={long - 8} height="8" data-blind={pane.room} opacity="0" className="nido-fabric" />
            <path d={long > 180 ? `M${long / 3} 5v10M${(long / 3) * 2} 5v10` : `M${long / 2} 5v10`} className="nido-mullion" strokeWidth="4" />
          </g>
        );
      })}
      <rect x={FRONT_DOOR.x} y={FRONT_DOOR.y} width={FRONT_DOOR.width} height="22" className="nido-threshold" />
      <g style={{ transformOrigin: `${FRONT_DOOR.x + 4}px ${FRONT_DOOR.y + 11}px`, rotate: doorOpen ? "-78deg" : "0deg" }} className="nido-front">
        <rect x={FRONT_DOOR.x + 2} y={FRONT_DOOR.y + 6} width={FRONT_DOOR.width - 4} height="10" rx="2" fill={deep} />
        <circle cx={FRONT_DOOR.x + FRONT_DOOR.width - 12} cy={FRONT_DOOR.y + 11} r="3" fill="#f1d9a4" />
      </g>
    </svg>
  );
});

/** The whole flat again, as small as a button's picture. It borrows the floors of the large one. */
export const Small = memo(function Small() {
  return (
    <svg aria-hidden viewBox={viewBox} className="absolute inset-0 size-full"><use href="#nido-floors" /></svg>
  );
});
export const SmallWalls = memo(function SmallWalls() {
  return (
    <svg aria-hidden viewBox={viewBox} className="absolute inset-0 size-full overflow-visible">
      <path d="M37 112V6h336v106" fill="none" className="nido-rail" strokeWidth="9" />
      <path d={wallPath} className="nido-wall-edge" strokeWidth="9" strokeLinejoin="round" />
      <path d={wallPath} className="nido-wall" />
    </svg>
  );
});
