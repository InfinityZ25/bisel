import { Button, ConfirmDialog, Dialog, Field, Form, FormActions, Input, SubmitButton, toast } from "bisel";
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
