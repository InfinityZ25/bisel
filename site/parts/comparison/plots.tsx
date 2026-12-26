const ticks = Array.from({ length: 60 }, (_, i) => {
  const hour = i % 5 === 0;
  return <path key={i} d={hour ? "M0 -78v10" : "M0 -77v4"} transform={`rotate(${i * 6})`} opacity={hour ? 1 : 0.3} strokeWidth={hour ? 2.4 : 1.2} />;
});

export function Face({ hour }: { hour: number }) {
  return (
    <svg aria-hidden viewBox="-82 -82 164 164" className="m-auto min-h-0 max-w-full flex-1" stroke="currentColor" strokeLinecap="round">
      {ticks}
      <path d="M0 0V-39" strokeWidth="6" transform={`rotate(${hour})`} />
      <path d="M0 0V-59" strokeWidth="4" transform="rotate(192)" />
      <path d="M0 15V-67" stroke="var(--blue)" strokeWidth="1.6" transform="rotate(60)" />
      <circle r="3.5" fill="var(--bisel-card)" strokeWidth="3" stroke="var(--blue)" />
    </svg>
  );
}

export function DeliveryMap() {
  return (
    <svg aria-hidden viewBox="0 0 265 265" className="size-full rounded-[14px] fill-current">
      <rect x="-100" y="-100" width="465" height="465" fill="var(--paper)" />
      <g fill="var(--block)">
        <rect x="-28" y="79" width="65" height="64" rx="7" />
        <rect x="61" y="79" width="64" height="64" rx="7" />
        <rect x="150" y="79" width="54" height="64" rx="7" />
        <rect x="228" y="79" width="65" height="64" rx="7" />
        <rect x="61" y="167" width="64" height="42" rx="7" />
        <rect x="150" y="167" width="54" height="32" rx="7" />
      </g>
      <path d="M-100 66.5H365M-100 154.5H365M-100 221H137L365 176M49 -100V365M137.5 -100V365M216 -100V365" fill="none" stroke="var(--road)" strokeWidth="10" />
      <path d="M184 10Q195 51 265 49" stroke="var(--blue)" strokeOpacity=".1" fill="none" strokeWidth="13" />
      <path d="M24 221H137.5V154.5H216V99" fill="none" stroke="var(--blue)" strokeWidth="4" />
      <circle cx="216" cy="66.5" r="12" opacity=".08" />
      <circle cx="216" cy="66.5" r="6" />
      <circle cx="24" cy="221" r="5" stroke="var(--blue)" strokeWidth="3" fill="var(--road)" />
      <circle cx="216" cy="99" r="22" fill="var(--blue)" opacity=".15" />
      <circle cx="216" cy="99" r="9" fill="var(--blue)" stroke="var(--bisel-card)" strokeWidth="3" />
    </svg>
  );
}

export function Pulse() {
  return (
    <svg aria-hidden viewBox="0 -60 246 80" className="my-auto w-full" fill="none" stroke="var(--blue)">
      <path d="M0 -5H246" stroke="currentColor" strokeDasharray="3 5" opacity=".15" />
      <path d="M0 0H25L29 8 34 -53 39 8 43 0H47L51 -11 55 0H140Q150 -29 159 0H180L183 8 188 -53 193 8 197 0H201L205 -11 209 0H222" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="222" r="5" fill="var(--blue)" />
    </svg>
  );
}

export function SleepPlot() {
  return (
    <svg aria-hidden viewBox="0 0 246 78" className="mt-auto w-full" fill="none" stroke="currentColor">
      <path d="M0 9H246M0 26H246M0 43H246M0 61H246" strokeDasharray="3 5" opacity=".12" />
      <path d="M0 9H10V43H30V61H54V43H74V26H89V61H118V43H138V26H153V43H172V61H192V43H211V26H231V9H246" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M30 62H54M89 62H118M172 62H192" stroke="var(--blue)" opacity=".15" strokeWidth="14" strokeLinecap="round" />
      <path d="M30 62H54M89 62H118M172 62H192" stroke="var(--blue)" strokeWidth="7" />
    </svg>
  );
}
