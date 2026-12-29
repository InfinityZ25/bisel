import { addDays, type DateString, formatAmount, formatDate, useSettings } from "@bisel/react";
import { useMemo } from "react";

import { TODAY } from "./data.js";

/** The one place the currency is written. */
const CURRENCY = "€";
const write = (cents: number, locale: string, decimals = 2) => `${cents < 0 ? "−" : ""}${CURRENCY}${formatAmount(Math.abs(cents) / 100, locale, decimals)}`;

/** Amounts, from cents, in the reader's own notation. */
export function useMoney() {
  const { locale } = useSettings();
  return useMemo(
    () =>
      Object.assign((cents: number) => write(cents, locale), {
        currency: CURRENCY,
        /** With a plus when it came in. */
        signed: (cents: number) => `${cents > 0 ? "+" : ""}${write(cents, locale)}`,
        /** Without its cents when it has none: €500, €12.40. */
        short: (cents: number) => write(cents, locale, cents % 100 ? 2 : 0),
      }),
    [locale],
  );
}

/** Days, as someone would say them. */
export function useDay() {
  const { locale } = useSettings();
  return useMemo(() => {
    const long = (date: DateString) => formatDate(date, locale, { weekday: "long", day: "numeric", month: "long", ...(date.slice(0, 4) !== TODAY.slice(0, 4) && { year: "numeric" }) });
    return {
      long,
      near: (date: DateString) => (date === TODAY ? "Today" : date === addDays(TODAY, -1) ? "Yesterday" : date === addDays(TODAY, 1) ? "Tomorrow" : long(date)),
      short: (date: DateString) => formatDate(date, locale, { day: "numeric", month: "short" }),
      month: (month: string) => formatDate(`${month}-01`, locale, { month: "long", ...(month.slice(0, 4) !== TODAY.slice(0, 4) && { year: "numeric" }) }),
    };
  }, [locale]);
}
