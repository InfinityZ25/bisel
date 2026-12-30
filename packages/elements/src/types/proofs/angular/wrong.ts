import { Component, signal } from "@angular/core";
import { bisel } from "@bisel/elements/angular";

type Quote = { id: string; client: string };

@Component({
  selector: "app-wrong",
  imports: [bisel],
  template: `
    <bisel-button variant="loud" /> <!-- wrong: there's no such look -->
    <bisel-button [varaint]="look()" /> <!-- wrong: a slip -->
    <bisel-switch [checked]="name()" /> <!-- wrong: not a yes or no -->
    <bisel-switch [(checked)]="name" /> <!-- wrong: a name isn't a yes or no -->
    <bisel-switch (checked-change)="name.set($event.detail)" /> <!-- wrong: a yes isn't a name -->
    <bisel-table label="Quotes" [columns]="[]" /> <!-- wrong: no rows -->
    <bisel-table label="Quotes" [columns]="[]" [rows]="quotes()" [rowId]="nameOf" /> <!-- wrong: there's no name in a quote -->
    <bisel-swich /> <!-- wrong: a slip -->
  `,
})
export class Wrong {
  name = signal("Alder");
  look = signal("primary");
  quotes = signal<Quote[]>([]);
  nameOf = (row: { name: string }) => row.name;
}
