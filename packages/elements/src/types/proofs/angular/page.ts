/* A page to be used: scripts/types/page.mjs does to it what a person does, and Vue's has to come to the same. */
import { Component, provideZonelessChangeDetection, signal } from "@angular/core";
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { form, FormField, required } from "@angular/forms/signals";
import { bootstrapApplication } from "@angular/platform-browser";
import type { TableColumn } from "@bisel/elements";
import { bisel } from "@bisel/elements/angular";
import { biselForms } from "@bisel/elements/angular/forms";

type Thing = { id: string; name: string };

@Component({
  selector: "app-root",
  imports: [bisel, biselForms, FormsModule, ReactiveFormsModule, FormField],
  template: `
    <bisel-switch id="on" label="Only mine" [(checked)]="on" />
    <bisel-input id="name" aria-label="Name" [(value)]="name" [maxlength]="20" />
    <bisel-slider id="amount" aria-label="Amount" min="0" [max]="10" [(value)]="amount" />
    <bisel-table id="table" label="Things" [columns]="columns" [rows]="rows" [rowId]="idOf" [(selected)]="chosen" maxHeight="20rem" />
    <bisel-dialog id="dialog" title="Rename" [(open)]="open"><p>Hello</p></bisel-dialog>
    <bisel-button id="button" [loading]="open()" (click)="open.set(true)">Open</bisel-button>
    <form [formGroup]="form">
      <bisel-switch id="news" formControlName="news" label="News" />
      <bisel-input id="who" formControlName="who" aria-label="Who" />
      <bisel-segmented id="size" formControlName="size" aria-label="Size" [options]="sizes" />
      <bisel-date-input id="day" formControlName="day" aria-label="Day" />
    </form>
    <bisel-checkbox id="agreed" [(ngModel)]="agreed" label="Agreed" />
    <bisel-input id="client" [formField]="signals.client" aria-label="Client" />
  `,
})
export class Page {
  columns: TableColumn<Thing>[] = [{ id: "name" }];
  rows: Thing[] = [{ id: "1", name: "Alder table" }, { id: "2", name: "Birch shelf" }];
  sizes = [{ value: "s", label: "Small" }, { value: "m", label: "Medium" }];
  idOf = (row: Thing) => row.id;

  on = signal(false);
  name = signal("Alder");
  amount = signal(3);
  chosen = signal<string[]>([]);
  open = signal(false);
  agreed = signal(false);
  form = new FormGroup({ news: new FormControl(true), who: new FormControl("Birch"), size: new FormControl("m"), day: new FormControl<string | null>("2026-05-04") });
  model = signal({ client: "Cedar" });
  signals = form(this.model, (path) => required(path.client));

  read = () => ({ on: this.on(), name: this.name(), amount: this.amount(), chosen: this.chosen(), open: this.open(), ...this.form.value, agreed: this.agreed() });
  write({ on, name, amount, chosen, agreed, ...form }: Partial<ReturnType<Page["read"]>>) {
    if (on !== undefined) this.on.set(on);
    if (name !== undefined) this.name.set(name);
    if (amount !== undefined) this.amount.set(amount);
    if (chosen !== undefined) this.chosen.set(chosen);
    if (agreed !== undefined) this.agreed.set(agreed);
    this.form.patchValue(form);
  }
}

export const config = { providers: [provideZonelessChangeDetection()] };
export const start = () => bootstrapApplication(Page, config).then((app) => app.components[0].instance as Page);
