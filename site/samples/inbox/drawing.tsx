import { cn } from "@bisel/react";

/** The post is done: the pigeonholes are empty, the lamp is on and the tea is hot. */
export function AllDone({ className, children }: { className?: string; children?: React.ReactNode }) {
  const wood = "fill-(--wood) stroke-(--edge)";
  return (
    <div className={cn("flex flex-col items-center text-center", className)}>
      <svg
        viewBox="0 0 320 200"
        aria-hidden
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
        className="w-full max-w-80 [--deep:color-mix(in_oklab,var(--bisel-accent-soft)_55%,var(--bisel-surface-3))] [--edge:color-mix(in_oklab,var(--bisel-accent)_62%,var(--bisel-ink-3))] [--wood:var(--bisel-surface)]"
      >
        <ellipse cx="160" cy="182" rx="140" ry="7" className="fill-surface-3" />
        {/* The rack */}
        <rect x="66" y="42" width="136" height="138" rx="7" className={wood} />
        {[0, 1, 2].map((row) => [0, 1].map((column) => <rect key={`${row}${column}`} x={74 + column * 62} y={50 + row * 42} width="58" height="36" rx="3" className="fill-(--deep) stroke-(--edge)" />))}
        {/* Light from the lamp, in the holes it reaches */}
        {[0, 1, 2].map((row) => <path key={row} d={`M194 ${51.5 + row * 42}v33h-${34 - row * 6}z`} className="fill-surface opacity-60" />)}
        {[0, 1, 2].map((row) => [0, 1].map((column) => <path key={`${row}${column}`} d={`M${96 + column * 62} ${90 + row * 42}h14`} className="stroke-(--edge) opacity-70" />))}
        {/* The lamp */}
        <path d="M232 180h32M248 180v-62l-18-26" className="stroke-(--edge)" />
        <path d="m216 100 13-20c5-5 13 0 11 7l-7 23z" className="fill-accent stroke-(--edge)" />
        <path d="M216 101 233 110.500 226 122 208 112z" className="fill-accent-soft stroke-none opacity-90" />
        {/* The tea */}
        <path d="M26 158h26v12a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z" className={wood} />
        <path d="M52 162h3.500a5 5 0 0 1 0 10H52" className="stroke-(--edge)" />
        <path d="M34 150c-3-5 3-7 0-13M43 150c-3-5 3-7 0-13" className="stroke-(--edge) opacity-50" />
        {/* The plant on top */}
        <path d="M96 42 99 27h16l3 15z" className={wood} />
        <path d="M107 27c0-10-3-17-11-20 0 9 4 15 11 20Zm0 0c0-12 5-18 13-20 0 9-4 16-13 20Z" className="fill-accent-soft stroke-(--edge)" />
      </svg>
      <p className="mt-5 text-heading font-semibold text-ink">All done</p>
      <p className="mt-1 max-w-72 text-body text-balance text-ink-3">Nobody is waiting for an answer from Holt &amp; Kane.</p>
      {children}
    </div>
  );
}
