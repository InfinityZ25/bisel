import { Button, Card, EmptyState, IconButton, Level, ToggleButton, Well, everyFrame, type LevelHandle } from "@bisel/react";
import { Ear, LogOut, Mic, MicOff, UserPlus, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { inkOf } from "./cart.js";
import { useConsole } from "./console.js";
import { Face } from "./face.js";
import { gameOf } from "./games.js";
import { useCalm } from "./hooks.js";
import { useSave } from "./memory.js";
import { ask, getParty, leaveParty, mute, showOut, takeBack, useParty } from "./party.js";
import { friends, playerOf, saidAt, voiceAt, type Friend } from "./people.js";
import { Room } from "./places.js";

const here = { on: "Here now", away: "Away", off: "Not here" } as const;

export function Friends() {
  const party = useParty();
  const on = friends.filter((friend) => friend.here === "on").length;
  return (
    <Room title="Friends" about={`${on} of ${friends.length} are here. The rest have lives.`} className="con-friends">
      <Well className="con-people">
        <ul className="grid gap-2">{friends.map((friend) => <li key={friend.id}><Row friend={friend} /></li>)}</ul>
      </Well>
      {party.among.length ? <Party /> : (
        <Card className="con-party grid place-items-center">
          <EmptyState icon={<Users aria-hidden />} title={party.asked.length ? "They’re thinking about it" : "Nobody to talk to yet"}>{party.asked.length ? "It’s rude to stare at the door." : "Ask someone along. You can talk while you each do something else."}</EmptyState>
        </Card>
      )}
    </Room>
  );
}

function Row({ friend }: { friend: Friend }) {
  const { take } = useConsole();
  const party = useParty();
  const { id, name, face, doing, plays } = friend;
  const [first] = name.split(" ");
  const game = gameOf(plays);
  const [inside, asked, answer] = [party.among.includes(id), party.asked.includes(id), party.answers[id]];
  return (
    <div data-here={friend.here} data-asked={asked || undefined} className="con-friend lifted">
      <span className="con-friend-face"><Face look={face} size={52} gaze={inside ? 0.8 : 0} /><i data-here={friend.here} /></span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-body font-semibold" title={name}>{name}</b>
        <span className="block text-small text-pretty text-ink-3">{answer && !inside ? `“${answer}”` : friend.here === "on" ? doing : `${here[friend.here]}. ${doing}`}</span>
      </span>
      {game && <button type="button" onClick={() => take(game)} aria-label={`${first} is at ${game.name}. Take it off your shelf`} title={game.name} style={inkOf(game)} className="con-chip focus-ring press con-inked"><span>{game.name}</span></button>}
      {inside ? <IconButton label={`Show ${first} out`} variant="secondary" onClick={() => showOut(id)}><X aria-hidden /></IconButton>
        : asked ? <Button loading aria-label={`Waiting for ${first}. Never mind`} onClick={() => takeBack(id)}>Asked</Button>
        : <IconButton label={`Ask ${first} along`} variant="secondary" onClick={() => ask(id)}><UserPlus aria-hidden /></IconButton>}
    </div>
  );
}

/** Whoever is in it, how loud they are, and what they've just said, for whoever has the sound off, which is everybody. */
function Party() {
  const party = useParty();
  const save = useSave();
  const calm = useCalm();
  const me = playerOf(save.who ?? "guest");
  const levels = useRef(new Map<string, LevelHandle>());
  const mouths = useRef(new Map<string, SVGEllipseElement>());
  const [line, setLine] = useState<{ who: string; line: string } | null>(null);
  useEffect(() => {
    let alive = true;
    let last = 0;
    const look = (now: number) => {
      const { among, since, muted } = getParty();
      const seconds = (now - since) / 1000;
      for (const [who, level] of levels.current) {
        const voice = who === "me" ? (muted ? 0 : voiceAt(seconds, "me", [])) : voiceAt(seconds, who, among);
        level.set(voice * 100);
        mouths.current.get(who)?.style.setProperty("transform", `scaleY(${(1 + voice * 4.4).toFixed(2)})`);
      }
      const said = saidAt(seconds, among);
      setLine((before) => (before?.line === said?.line ? before : said && { who: said.who, line: said.line }));
    };
    if (calm) {
      look(performance.now());
      const timer = setInterval(() => look(performance.now()), 1000);
      return () => clearInterval(timer);
    }
    everyFrame((_, now) => {
      // A voice is drawn thirty times a second: nobody's mouth goes quicker.
      if (alive && now - last > 32) look((last = now));
      return alive;
    });
    return () => void (alive = false);
  }, [calm]);
  const hold = (who: string) => ({
    level: (handle: LevelHandle | null) => void (handle ? levels.current.set(who, handle) : levels.current.delete(who)),
    mouth: (element: SVGEllipseElement | null) => void (element ? mouths.current.set(who, element) : mouths.current.delete(who)),
  });
  const speaker = friends.find(({ id }) => id === line?.who);
  return (
    <Card title="Party" actions={<span className="flex gap-2"><ToggleButton size="sm" pressed={party.muted} onPressedChange={mute}>{party.muted ? <MicOff aria-hidden /> : <Mic aria-hidden />}{party.muted ? "Muted" : "Mute me"}</ToggleButton><Button size="sm" icon={<LogOut aria-hidden />} onClick={leaveParty}>Leave</Button></span>} className="con-party">
      <ul className="con-talkers">
        {party.among.map((id) => {
          const friend = friends.find((each) => each.id === id)!;
          const at = hold(id);
          return (
            <li key={id} data-talks={line?.who === id || undefined}>
              <Face look={friend.face} size={72} talks={at.mouth} gaze={speaker && speaker.id !== id ? 0.6 : 0} />
              <b className="max-w-full truncate text-small font-semibold">{friend.name.split(" ")[0]}</b>
              <Level ref={at.level} label={`${friend.name}’s voice`} orientation="horizontal" lamps={9} peak className="w-24" />
            </li>
          );
        })}
        <li>
          <Face look={me.face} size={72} gaze={-0.6} talks={hold("me").mouth} />
          <b className="text-small font-semibold">You</b>
          <Level ref={hold("me").level} label="Your voice" orientation="horizontal" lamps={9} className="w-24" />
        </li>
      </ul>
      <p aria-hidden className="con-line">{line && speaker ? <><b>{speaker.name.split(" ")[0]}</b> {line.line}</> : <span className="text-ink-3">Somebody is eating crisps.</span>}</p>
      <p className="mt-2 flex items-center gap-1.5 text-small text-ink-3"><Ear aria-hidden className="size-4 shrink-0" />You hear them. They don’t hear you: there’s no microphone in this.</p>
    </Card>
  );
}
