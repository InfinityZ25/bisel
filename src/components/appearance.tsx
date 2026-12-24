"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { useAppearance, type Appearance } from "../lib/appearance.js";
import * as say from "../lib/say.js";
import { Monitor, Moon, Sun } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";

import { IconButton, type IconButtonProps } from "./button.js";
import { Menu, MenuItem } from "./menu.js";
import { useWords } from "./provider.js";

/** One drawing for both: the disc grows, a second one bites into it, and the rays draw in. */
function SunMoon({ dark }: { dark: boolean }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" data-dark={dark || undefined} className="bisel-sun">
      <mask id={`${id}a`}>
        <rect width="24" height="24" fill="white" />
        <circle cx="17" cy="7" r="6" fill="black" stroke="none" className="bisel-sun-bite" />
      </mask>
      <mask id={`${id}b`}>
        <circle cx="12" cy="12" r="9" fill="white" stroke="none" className="bisel-sun-disc" />
      </mask>
      <g mask={`url(#${id}a)`}><circle cx="12" cy="12" r="9" className="bisel-sun-disc" /></g>
      <g mask={`url(#${id}b)`}><circle cx="17" cy="7" r="6" className="bisel-sun-bite" /></g>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" className="bisel-sun-rays" />
    </svg>
  );
}

const appearanceWords = { appearance: say.appearance, dark: say.dark, light: say.light, system: say.system };

/** The three there are, in the words of the page. */
export function useAppearances() {
  const t = useWords(appearanceWords);
  const options = [
    { value: "system", label: t.system, icon: <Monitor aria-hidden /> },
    { value: "light", label: t.light, icon: <Sun aria-hidden /> },
    { value: "dark", label: t.dark, icon: <Moon aria-hidden /> },
  ] satisfies { value: Appearance; label: string; icon: ReactNode }[];
  return { t, options };
}

export type AppearanceToggleProps = Omit<IconButtonProps, "label" | "children">;

/** Light, dark, or whatever the system says, from a button that opens the three. The new one spreads over the page from there. */
export function AppearanceToggle({ variant = "secondary", ref, ...props }: AppearanceToggleProps) {
  const { t, options } = useAppearances();
  const [appearance, setAppearance] = useAppearance();
  const button = useRef<HTMLButtonElement>(null);
  const merged = useMergedRefs(button, ref);
  // Drawn a moment later, once the page has changed colour in its one frame, so that it can be seen changing.
  const [drawn, setDrawn] = useState(appearance);
  useEffect(() => {
    if (drawn === appearance) return;
    const timer = setTimeout(() => setDrawn(appearance), keyboardInitiated() ? 0 : 60);
    return () => clearTimeout(timer);
  }, [appearance, drawn]);
  const current = options.find((option) => option.value === appearance)!;
  return (
    <Menu
      label={t.appearance}
      trigger={
        <IconButton {...props} ref={merged} label={`${t.appearance}: ${current.label}`} variant={variant}>
          <span className="bisel-swap [&_svg]:size-4">
            <span data-hidden={drawn !== "system" || undefined} className="grid"><Monitor aria-hidden /></span>
            <span data-hidden={drawn === "system" || undefined} className="grid"><SunMoon dark={drawn === "dark"} /></span>
          </span>
        </IconButton>
      }
    >
      {options.map((option) => <MenuItem key={option.value} icon={option.icon} checked={option.value === appearance} onSelect={() => setAppearance(option.value, button.current)}>{option.label}</MenuItem>)}
    </Menu>
  );
}
