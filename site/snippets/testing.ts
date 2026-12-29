/* What jsdom hasn't got, and Bisel asks for. */
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
class Still {
  finished = Promise.resolve();
  play() {}
  pause() {}
  finish() {}
  cancel() {}
  addEventListener() {}
  removeEventListener() {}
}

globalThis.ResizeObserver ??= Observer as never;
globalThis.IntersectionObserver ??= Observer as never;
globalThis.matchMedia ??= ((media: string) => ({
  media,
  matches: false,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => true,
})) as never;

const element = Element.prototype;
element.scrollTo ??= () => {};
element.scrollIntoView ??= () => {};
element.getAnimations ??= () => [];
element.animate ??= () => new Still() as never;

const { prototype: html } = HTMLElement;
html.showPopover ??= () => {};
html.hidePopover ??= () => {};
html.togglePopover ??= () => true;

const { prototype: dialog } = HTMLDialogElement;
dialog.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
dialog.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
