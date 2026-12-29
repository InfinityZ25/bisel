/* From when they were there until they fell ill. If that's where it was caught, it takes everybody about as long. */
import { Distribution, EmptyState, Segmented, Spans, type SpansMark } from "@bisel/react";
import { Clock } from "lucide-react";
import { useMemo, useState } from "react";

import { count, saidAt, symptoms, usePassing } from "../cases.js";
import { lastAt } from "../model/ask.js";
import { type Person } from "../model/illness.js";
import { DAY, dayOf, HOUR, NOW, START, venues, wards } from "../model/place.js";
import { useStore } from "../store.js";

const kinds = ["Since they’d been there", "Ill"];
const hours = (value: number) => `${Math.round(value)} h`;
/** The days of the week that say most, over the lanes: a step begins on one, or it doesn't. */
const weekdays: SpansMark[] = Array.from({ length: dayOf(NOW) + 1 }, (_, day) => ({ at: START + day * DAY, name: new Date(START + day * DAY).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) })).filter((_, day) => [1, 4, 8, 11].includes(day));

export default function Timing({ height = "fill" }: { height?: number | "fill" }) {
  const { people } = usePassing();
  const suspect = useStore((state) => state.suspect);
  const [order, setOrder] = useState("When there");
  const [marked, setMarked] = useState<{ of: unknown; lane: number } | null>(null);
  const { been, spans, orders, waits } = useMemo(() => {
    const where = new Set(suspect?.venues);
    const been = people.flatMap((person) => {
      const at = lastAt(person.visits, where);
      return at === at ? [{ person, at }] : [];
    });
    const lane = been.flatMap((_, index) => [index, index]);
    return {
      been,
      spans: { lane, from: been.flatMap(({ person, at }) => [at, person.ill]), to: been.flatMap(({ person }) => [person.ill, Math.min(NOW, person.better)]), kind: been.flatMap(() => [0, 1]) },
      orders: [{ name: "When there", by: been.map(({ at }) => at) }, { name: "When ill", by: been.map(({ person }) => person.ill) }, { name: "How long", by: been.map(({ person, at }) => person.ill - at) }],
      waits: been.map(({ person, at }) => (person.ill - at) / HOUR),
    };
  }, [people, suspect]);
  if (!suspect || !been.length)
    return <EmptyState className="miasma-view justify-center" icon={<Clock />} title={suspect ? "None of them had been there" : "Nothing’s suspected yet"}>Choose a place in the order, and this shows how long after being there people fell ill.</EmptyState>;
  const lane = marked?.of === been && been[marked.lane] ? marked.lane : null;
  return (
    <>
      <div className="miasma-tools">
        <Segmented size="sm" label="Put them in order of" value={order} onValueChange={setOrder} options={orders.map(({ name }) => ({ value: name, label: name }))} />
      </div>
      <div className="miasma-view miasma-timing">
        <Spans
          label={`${count(been.length)} people, from when they were last at ${suspect.name} until they fell ill, and how long they were.`}
          spans={spans}
          lanes={been.length}
          kinds={kinds}
          orders={orders}
          order={order}
          onOrderChange={setOrder}
          marks={weekdays}
          marked={lane}
          onPick={(next) => setMarked(next === null ? null : { of: been, lane: next })}
          height={height}
          controls={false}
        />
        <Distribution
          label={`How many hours after being at ${suspect.name} people fell ill.`}
          values={waits}
          width={6}
          format={hours}
          height={height === "fill" ? "fill" : Math.round(height * 0.6)}
          controls={false}
        />
      </div>
      <p className="miasma-foot text-small text-ink-2" aria-live="polite">{lane === null ? <span className="text-ink-3">A line is somebody, from being there to falling ill. Press one for who it is.</span> : <Who person={been[lane].person} at={been[lane].at} where={suspect.venues} />}</p>
    </>
  );
}

/** One of them, as whoever asked them wrote it down. */
function Who({ person, at, where }: { person: Person; at: number; where: readonly number[] }) {
  const there = person.visits.findLast((visit) => visit.at === at && where.includes(visit.venue))!;
  const others = [...new Set(person.visits.map(({ venue }) => venue))].filter((venue) => venue !== there.venue).map((venue) => venues[venue].name);
  return <>Aged {person.age}, from {wards[person.ward].name}. {venues[there.venue].name} on {saidAt(at)}, ill on {saidAt(person.ill)}: {symptoms(person.mask)}.{others.length > 0 && <span className="text-ink-3"> Also at {others.slice(0, 3).join(", ")}{others.length > 3 && ` and ${others.length - 3} more`}.</span>}</>;
}
