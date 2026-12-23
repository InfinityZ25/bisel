"use client";

import { BiselProvider } from "bisel";
import Link from "next/link";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <BiselProvider locale="es-EC" link={Link}>{children}</BiselProvider>;
}
