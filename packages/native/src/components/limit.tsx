"use client";

import type { ReactNode } from "react";

import { useTextScale } from "../icons/icon";
import { BiselProvider } from "../theme/provider";

/**
 * Letters and icons inside of this grow with everyone else's, and no further
 * than `to` times: for what has a shape of its own, that larger ones would break.
 */
export function Limit({ to, children }: { to: number; children: ReactNode }) {
  const scale = useTextScale();
  return scale > to ? <BiselProvider textScale={to}>{children}</BiselProvider> : children;
}
