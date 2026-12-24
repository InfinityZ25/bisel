"use client";

import { FeelSettings, Popover, SoundToggle, Soundscape } from "bisel";

export function Feel() {
  return (
    <>
      <Soundscape kit="wood" haptics />
      <SoundToggle />
      <Popover label="Sound and movement" trigger={<button>Sound and movement</button>}>
        <FeelSettings />
      </Popover>
    </>
  );
}
