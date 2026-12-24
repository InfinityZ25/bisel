"use client";

import { useEffect, useRef, useState } from "react";

import * as say from "../lib/say.js";
import { setFeel, useFeel } from "../lib/feel.js";
import { useMergedRefs } from "../lib/refs.js";
import { sound } from "../lib/sound.js";

import { IconButton, type IconButtonProps } from "./button.js";
import { useWords } from "./provider.js";

export type SoundToggleProps = Omit<IconButtonProps, "label" | "children"> & {
  /** How loud it is when it's turned on for the first time, from 0 to 1. After that it comes back as it was. */
  volume?: number;
  /** What it turns on, where that isn't the only sound there is: "Sounds of the buttons", beside a song. It's pressed while they are. */
  label?: string;
};

const soundToggleWords = { soundOn: say.soundOn, soundOff: say.soundOff };

/** The sound, on or off, from a small button that anyone can find. */
export function SoundToggle({ volume = 0.6, label, variant = "secondary", onClick, ref, ...props }: SoundToggleProps) {
  const t = useWords(soundToggleWords);
  const [{ sound: level }] = useFeel();
  const button = useRef<HTMLButtonElement>(null);
  const [before, setBefore] = useState(volume);
  useEffect(() => {
    if (level) setBefore(level);
  }, [level]);
  return (
    <IconButton
      ref={useMergedRefs(button, ref)}
      label={label ?? (level ? t.soundOff : t.soundOn)}
      aria-pressed={label ? level > 0 : undefined}
      variant={variant}
      data-sound="none"
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        setFeel({ sound: level ? 0 : before });
        // Heard at once: that's the answer.
        sound("on", { from: button.current });
      }}
      {...props}
    >
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" data-off={!level || undefined} data-loud={level > 0.5 || undefined} className="bisel-speaker">
        <path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19z" />
        <path d="M15 9.2a4 4 0 0 1 0 5.6" pathLength="1" />
        <path d="M18 6.2a8.2 8.2 0 0 1 0 11.6" pathLength="1" />
        <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" pathLength="1" />
      </svg>
    </IconButton>
  );
}
