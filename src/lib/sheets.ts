const wanted = new Set<string>();

/**
 * Says so when a component is drawn and the stylesheet it's drawn with isn't on
 * the page. Only in development: the build puts the calls in, where a bundler
 * takes them out again (scripts/reminders.ts).
 */
export function wantSheet(...sheets: string[]) {
  for (const sheet of sheets) {
    if (wanted.has(sheet) || typeof document === "undefined") continue;
    wanted.add(sheet);
    // Styles may still be on their way.
    setTimeout(() => {
      const [family] = sheet.split("/");
      const has = getComputedStyle(document.documentElement);
      if (has.getPropertyValue(`--bisel-has-${family}`) || has.getPropertyValue(`--bisel-has-${sheet.replace("/", "-")}`)) return;
      console.warn(`Bisel: something on this page is drawn with "@bisel/react/${family}.css"${family === sheet ? "" : `, or its part "@bisel/react/${sheet}.css"`}, and it isn't loaded. Import it beside "@bisel/react/styles.css", or after "@bisel/react/tailwind.css".`);
    }, 1500);
  }
}
