import { cn } from "@bisel/react";
import { ArrowDownLeft, ArrowLeftRight, HeartPulse, House, ShoppingBag, ShoppingBasket, Ticket, TrainFront, UserRound, UtensilsCrossed } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import type { CategoryId } from "./data.js";

export const icons: Record<CategoryId, ReactNode> = {
  groceries: <ShoppingBasket aria-hidden />,
  eating: <UtensilsCrossed aria-hidden />,
  home: <House aria-hidden />,
  travel: <TrainFront aria-hidden />,
  shopping: <ShoppingBag aria-hidden />,
  health: <HeartPulse aria-hidden />,
  out: <Ticket aria-hidden />,
  people: <UserRound aria-hidden />,
  in: <ArrowDownLeft aria-hidden />,
  moved: <ArrowLeftRight aria-hidden />,
};

/** A tern, seen from below: two long wings and a forked tail. */
export const BIRD = "M1 8.2C6.4 3.9 10.7 5.4 12 10.2 13.3 5.4 17.6 3.9 23 8.2 18.5 7.4 15 9.2 13.5 13.4L15.3 20.5 12 16.6 8.7 20.5 10.5 13.4C9 9.2 5.5 7.4 1 8.2Z";
export function Bird({ className, ...props }: ComponentProps<"svg">) {
  return <svg viewBox="0 0 24 24" aria-hidden className={cn("fill-current", className ?? "size-6")} {...props}><path d={BIRD} /></svg>;
}
