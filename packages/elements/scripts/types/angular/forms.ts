/*
 * Bisel's controls in a form of Angular's: ngModel, formControl, formControlName
 * and formField. Each is a control like any other to the form, and touched once
 * it has been left.
 */
import { Directive, ElementRef, forwardRef, inject, type Provider, type Type } from "@angular/core";
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from "@angular/forms";

import { give } from "./base.js";

const accessor = (of: () => Type<ControlValueAccessor>): Provider => ({ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(of), multi: true });

@Directive()
abstract class BiselControl implements ControlValueAccessor {
  protected readonly element = inject<ElementRef<HTMLElement & Record<string, unknown>>>(ElementRef).nativeElement;
  protected abstract readonly prop: string;
  protected abstract readonly says: string;
  protected empty: unknown = undefined;

  writeValue(value: unknown) {
    // A form that's reset says null.
    give(this.element, this.prop, value ?? this.empty);
  }
  registerOnChange(tell: (value: unknown) => void) {
    this.element.addEventListener(this.says, (event) => {
      if (!(event instanceof CustomEvent)) tell(this.element[this.prop]);
      else if (event.target === this.element) tell(event.detail);
    });
  }
  registerOnTouched(tell: () => void) {
    this.element.addEventListener("focusout", (event) => !this.element.contains(event.relatedTarget as Node | null) && tell());
  }
  setDisabledState(off: boolean) {
    this.element.toggleAttribute("disabled", off);
  }
}

/** On or off: a switch, a checkbox. */
@Directive({ selector: /* checked */ "", providers: [accessor(() => BiselCheckedControl)] })
export class BiselCheckedControl extends BiselControl {
  protected readonly prop = "checked";
  protected readonly says = "checked-change";
  protected override empty = false;
}

/** What's typed: the browser says when, as it does of an input. */
@Directive({ selector: /* typed */ "", providers: [accessor(() => BiselTypedControl)] })
export class BiselTypedControl extends BiselControl {
  protected readonly prop = "value";
  protected readonly says = "input";
  protected override empty = "";
}

/** Everything else with a value: a slider, a date, a choice. */
@Directive({ selector: /* valued */ "", providers: [accessor(() => BiselValuedControl)] })
export class BiselValuedControl extends BiselControl {
  protected readonly prop = "value";
  protected readonly says = "value-change";
  // Those that hold words are empty without any, and those that hold more than one thing have none.
  protected override empty = /* words */ false ? "" : null;
}

export const biselForms = [BiselCheckedControl, BiselTypedControl, BiselValuedControl] as const;
