/*
 * What all of Bisel's directives do. A template of Angular's knows an element by
 * the directive that's on it, and holds what's written there up to the types of
 * its inputs. All these do is hand on what they're given.
 */
import { Directive, ElementRef, inject, type OnChanges, type OutputRef, type OutputRefSubscription, type SimpleChanges } from "@angular/core";

/** Attributes of the native element in one of ours, which it passes on. `form` among them is the name of one, and can only be read. */
const NATIVE = new Set<string>(/* made by scripts/types.mjs */ []);
const kebab = (name: string) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();
/** A server has the elements' names and nothing else of theirs, so all it can do is write down what can be written. */
const onServer = typeof customElements === "undefined";

@Directive()
export abstract class BiselDirective<It extends HTMLElement = HTMLElement> implements OnChanges {
  /** The element itself. */
  readonly element: It = inject<ElementRef<It>>(ElementRef).nativeElement;

  ngOnChanges(changes: SimpleChanges) {
    for (const [name, { currentValue: value }] of Object.entries(changes)) {
      const inWords = typeof value !== "object" && typeof value !== "function";
      if (inWords && (onServer || (NATIVE.has(name) && (name === "form" || !(name in this.element))))) {
        if (value === undefined || value === false || value === "false") this.element.removeAttribute(kebab(name));
        else this.element.setAttribute(kebab(name), value === true ? "" : String(value));
      } else if (!onServer) (this.element as unknown as Record<string, unknown>)[name] = value;
    }
  }

  /** The other half of `[(checked)]`: told of the value when the element says it has another. */
  protected changes<Value>(type: string, read: (event: CustomEvent) => Value = (event) => event.detail): OutputRef<Value> {
    return new Change(this.element, type, read) as unknown as OutputRef<Value>;
  }
}

/** It only listens while someone's listening to it. */
class Change<Value> {
  constructor(private element: HTMLElement, private type: string, private read: (event: CustomEvent) => Value) {}
  subscribe(told: (value: Value) => void): OutputRefSubscription {
    // What's typed comes up from the control in it. What an element says it says itself.
    const heard = (event: Event) => (event.target === this.element || !(event instanceof CustomEvent)) && told(this.read(event as CustomEvent));
    this.element.addEventListener(this.type, heard);
    return { unsubscribe: () => this.element.removeEventListener(this.type, heard) };
  }
}
