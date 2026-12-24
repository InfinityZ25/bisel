import { fold } from "bisel";

/** Whether every word typed is somewhere in the text, whatever its accents. */
export const finds = (text: string, wanted: string) => {
  const inside = fold(text);
  return fold(wanted).split(/\s+/).every((word) => inside.includes(word));
};

/** A text with what was searched for marked in it. */
export function Found({ children: text, wanted }: { children: string; wanted: string }) {
  const word = fold(wanted.trim()).split(/\s+/)[0];
  // Taking the accents off letter by letter keeps every place where it was.
  const at = word ? [...text].map((letter) => fold(letter) || letter).join("").indexOf(word) : -1;
  if (at < 0) return text;
  const letters = [...text];
  return <>{letters.slice(0, at).join("")}<mark className="rounded-[2px] bg-accent-muted text-ink">{letters.slice(at, at + word.length).join("")}</mark>{letters.slice(at + word.length).join("")}</>;
}
