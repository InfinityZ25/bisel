/**
 * What covers the page keeps it from scrolling, and its scrollbar goes. Where
 * that took room, the room is kept so that nothing moves (scrollbar-gutter),
 * and Chrome would also make room for one that never was there. So this is said
 * before anything opens.
 */
export function mindScrollbar() {
  const root = document.documentElement;
  // Under something that's open already it has gone, and what was found then still holds.
  if (getComputedStyle(root).overflowY !== "hidden") root.toggleAttribute("data-bisel-scrollbar", innerWidth - root.clientWidth > 2);
}
