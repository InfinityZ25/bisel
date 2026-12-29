import { Button, ConfirmDialog, Dialog, Facts, Field, Form, FormActions, Input, RadioGroup, SubmitButton, Swap, Textarea, toast } from "@bisel/react";
import { useState } from "react";

/** A short form over the page. It starts on its first field; a press outside doesn't close it, because a slip would lose what was typed. On a phone it rises from the bottom. */
export function WithForm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Rename</Button>
      <Dialog sheet open={open} onClose={() => setOpen(false)} title="Rename the piece" description="The client sees this name on the quote.">
        <Form
          onSubmit={() => {
            setOpen(false);
            toast.good("Renamed");
          }}
        >
          <Field label="Name" name="name"><Input required defaultValue="Alder dining table" /></Field>
          <FormActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <SubmitButton>Rename</SubmitButton>
          </FormActions>
        </Form>
      </Dialog>
    </>
  );
}

/** Several steps in one dialog. Each takes the place of the last, forwards or back, and the dialog fits itself to it. */
export function Handover() {
  const [open, setOpen] = useState(false);
  const [{ at, way }, setStep] = useState<{ at: number; way: 1 | -1 }>({ at: 0, way: 1 });
  const [how, setHow] = useState("van");
  const go = (to: number) => setStep({ at: to, way: to > at ? 1 : -1 });
  const steps = [
    { title: "How does it leave?", body: <RadioGroup label="How it leaves" name="how" value={how} onValueChange={setHow} options={[{ value: "van", label: "In our van", description: "Two people, any weekday" }, { value: "collected", label: "They collect it", description: "From the back gate, before five" }]} /> },
    { title: "Anything the driver should know?", body: <Field label="Note" name="note" hint="Stairs, dogs, a gate that sticks."><Textarea rows={3} defaultValue="Third floor, and the lift is too short for the top." /></Field> },
    { title: "Ready to go", body: <Facts items={[{ label: "Piece", value: "Alder dining table" }, { label: "For", value: "Pilar Soto" }, { label: "Leaves", value: how === "van" ? "In our van" : "Collected" }, { label: "On", value: "19 February" }]} /> },
  ];
  return (
    <>
      <Button onClick={() => { setStep({ at: 0, way: 1 }); setOpen(true); }}>Hand it over…</Button>
      <Dialog
        sheet
        open={open}
        onClose={() => setOpen(false)}
        title={<Swap id={at} direction={way}>{steps[at].title}</Swap>}
        description={`Step ${at + 1} of ${steps.length}`}
        actions={
          <>
            <Button variant="ghost" onClick={() => (at ? go(at - 1) : setOpen(false))}>{at ? "Back" : "Cancel"}</Button>
            {at < 2 ? <Button variant="primary" onClick={() => go(at + 1)}>Next</Button> : <Button variant="primary" onClick={() => { setOpen(false); toast.good("On its way to Pilar"); }}>Hand it over</Button>}
          </>
        }
      >
        <Swap id={at} direction={way}>{steps[at].body}</Swap>
      </Dialog>
    </>
  );
}

/** A question before something hard to undo. It names the thing, the button says the verb, and the safe answer starts with the focus. */
export function Confirm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Delete…</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        tone="danger"
        title="Delete the oak bookcase?"
        description="Its drawings and hours go with it. This can’t be undone."
        confirmLabel="Delete it"
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          toast("Oak bookcase deleted");
        }}
      />
    </>
  );
}

/** When it doesn’t work, the dialog stays and says why, and makes room for the words. */
export function WentWrong() {
  const [open, setOpen] = useState(false);
  const [tries, setTries] = useState(0);
  return (
    <>
      <Button onClick={() => { setTries(0); setOpen(true); }}>Send to the client…</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Send the quote to Pilar Soto?"
        description="She gets it as a PDF, with a link to accept it."
        confirmLabel={tries ? "Try again" : "Send it"}
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 700));
          setTries(tries + 1);
          if (!tries) throw new Error("The mail server didn’t answer. Nothing was sent, so you can try again.");
          toast.good("Quote sent to Pilar Soto");
        }}
      />
    </>
  );
}

/** Something to read. This one closes with a press outside, since there's nothing to lose. */
export function Reading() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Care instructions</Button>
      <Dialog dismissible open={open} onClose={() => setOpen(false)} title="Looking after oiled alder" actions={<Button variant="primary" onClick={() => setOpen(false)}>Done</Button>}>
        <p className="text-ink-2">Wipe it with a damp cloth and dry it straight away. Once a year, rub in a thin coat of the oil that came with it and leave it overnight.</p>
      </Dialog>
    </>
  );
}
