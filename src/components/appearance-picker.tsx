"use client";

import { useRef } from "react";

import { useAppearance } from "../lib/appearance.js";

import { useAppearances } from "./appearance.js";
import { Segmented } from "./segmented.js";

/** Light, dark, or whatever the system says, side by side for a settings page. The new one spreads over the page from what was pressed. */
export function AppearancePicker() {
  const { t, options } = useAppearances();
  const [appearance, setAppearance] = useAppearance();
  const pressed = useRef<Element | null>(null);
  return (
    <span className="contents" onClickCapture={(event) => (pressed.current = (event.target as Element).closest("button"))}>
      <Segmented label={t.appearance} value={appearance} onValueChange={(next) => setAppearance(next, pressed.current)} options={options} />
    </span>
  );
}
