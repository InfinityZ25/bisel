/** The mark: a pill with its lit corner. The same drawing as the favicon, in the visitor's accent. */
export function Mark() {
  return (
    <span aria-hidden className="raised-fill relative inline-block h-[1.125rem] w-7 rounded-full">
      <svg viewBox="0 0 28 18" fill="none" className="absolute inset-0"><path d="M10 2.2h9a7 7 0 0 1 6 4.3" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeLinecap="round" /></svg>
    </span>
  );
}
