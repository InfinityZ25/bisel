import { Component, signal } from "@angular/core";
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from "@angular/forms";
import type { TableColumn } from "@bisel/elements";
import { bisel, BiselSwitch } from "@bisel/elements/angular";
import { biselForms } from "@bisel/elements/angular/forms";

type Quote = { id: string; client: string };

@Component({
  selector: "app-quotes",
  imports: [bisel, biselForms, FormsModule, ReactiveFormsModule],
  template: `
    <bisel-card id="quotes" [title]="title()" class="mt-4">
      <bisel-switch label="Only mine" end name="mine" required [(checked)]="mine" />
      <bisel-switch label="The same" [checked]="mine()" (checked-change)="mine.set($event.detail)" (click)="say($event.clientX)" />
      <bisel-input type="email" placeholder="Email" autocomplete="email" [(value)]="email" [readonly]="mine()" />
      <bisel-slider aria-label="Amount" min="0" [max]="10" [(value)]="amount" (value-commit)="say($event.detail.toFixed())" />
      <bisel-table label="Quotes" [columns]="columns" [rows]="quotes()" [rowId]="idOf" [(selected)]="chosen" maxHeight="24rem" (open)="say($event.detail)" />
      <bisel-button variant="danger" [loading]="mine()" (click)="dialog.show()">Delete</bisel-button>
      <bisel-dialog #dialog title="Delete it?" [(open)]="open">
        <bisel-part slot="actions"><bisel-button>Delete it</bisel-button></bisel-part>
      </bisel-dialog>
      <bisel-comment-box (send)="$event.answer = send($event.detail)" />
      <form [formGroup]="form">
        <bisel-switch formControlName="news" label="News" />
        <bisel-input formControlName="name" aria-label="Name" />
        <bisel-date-input formControlName="day" aria-label="Day" />
      </form>
      <bisel-checkbox [(ngModel)]="agreed" label="I've read it" />
    </bisel-card>
  `,
})
export class Quotes {
  title = signal("Quotes");
  mine = signal(false);
  open = signal(false);
  email = signal("");
  amount = signal(3);
  chosen = signal<string[]>([]);
  quotes = signal<Quote[]>([{ id: "q-12", client: "Alder and Sons" }]);
  columns: TableColumn<Quote>[] = [{ id: "client", header: "Client" }];
  form = new FormGroup({ news: new FormControl(false), name: new FormControl(""), day: new FormControl<string | null>(null) });
  agreed = false;
  idOf = (quote: Quote) => quote.id;
  say(what: unknown) {
    return what;
  }
  send = (words: string) => Promise.resolve(words.length);
}
export const one = [BiselSwitch];
