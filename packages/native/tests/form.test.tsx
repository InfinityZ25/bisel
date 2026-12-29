import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { createRef, useImperativeHandle, type ComponentRef } from "react";
import { AccessibilityInfo, View } from "react-native";

import { Checkbox, FieldRow, Form, FormField, FormSection, Input, PinInput, RadioGroup, SubmitButton, Switch, Textarea, useField, type FormHandle, type FormProps } from "@bisel/native";

import { draw, pass } from "./setup/screen";

let said: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  said.mockRestore();
});
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const send = () => hand().press(screen.getByRole("button"));

type Guest = { name: string; email: string; bags: string; pier: boolean };
const Booking = (props: Partial<FormProps<Guest>>) => (
  <Form<Guest> onSubmit={() => {}} {...props}>
    <FormField name="name" label="Name" hint="As it is on your papers" required><Input testID="name" /></FormField>
    <FormField name="email" label="Email" type="email" required><Input testID="email" /></FormField>
    <FormField name="bags" label="Luggage" check={(kilos: string) => (Number(kilos) > 20 ? "Twenty at most" : undefined)}><Input testID="bags" defaultValue="24" /></FormField>
    <FormField name="pier" required><Checkbox label="I'll be there" /></FormField>
    <SubmitButton>Book it</SubmitButton>
  </Form>
);
test("sent empty, each says what it needs where it's typed, and nothing goes out", async () => {
  const submit = jest.fn();
  const haptics = jest.fn();
  await draw(<Booking onSubmit={submit} />, { haptics });
  await send();
  await pass(500);
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getAllByText("This one is needed")).toHaveLength(3);
  expect(screen.getByText("Twenty at most")).toBeTruthy();
  expect(screen.getByTestId("name").props.accessibilityHint).toBe("This one is needed");
  expect(screen.getByRole("checkbox").props.accessibilityHint).toBe("This one is needed");
  expect(haptics).toHaveBeenLastCalledWith("bad");
  // The last thing that's heard is how many there are.
  expect(said.mock.calls.at(-1)).toEqual(["Check the 4 marked fields"]);
});

test("putting it right clears it, and the next reason is only given once it's left", async () => {
  await draw(<Booking />);
  await send();
  await pass(400);
  await fireEvent.changeText(screen.getByTestId("name"), "Ines Marrow");
  await fireEvent.changeText(screen.getByTestId("email"), "ines@");
  await pass(400);
  expect(screen.getByText("As it is on your papers")).toBeTruthy();
  // Half written, it isn't told off again for every letter.
  expect(screen.queryByText(/name@example.com/)).toBeNull();
  await fireEvent(screen.getByTestId("email"), "blur");
  await pass(400);
  expect(screen.getByText("Enter an address like name@example.com")).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId("email"), "ines@example.com");
  await hand().press(screen.getByRole("checkbox"));
  await pass(400);
  expect(screen.queryByText("This one is needed")).toBeNull();
  expect(screen.queryByText(/name@example.com/)).toBeNull();
});

async function fill() {
  await fireEvent.changeText(screen.getByTestId("name"), "Ines Marrow");
  await fireEvent.changeText(screen.getByTestId("email"), "ines@example.com ");
  await fireEvent.changeText(screen.getByTestId("bags"), "12");
  await hand().press(screen.getByRole("checkbox"));
}

test("right, it sends what's in each by its name, waits while it's on its way, and won't be sent twice", async () => {
  let done: () => void = () => {};
  const submit = jest.fn(() => new Promise<void>((resolve) => (done = resolve)));
  const haptics = jest.fn();
  await draw(<Booking onSubmit={submit} />, { haptics });
  await fill();
  await send();
  expect(submit).toHaveBeenCalledTimes(1);
  expect((submit.mock.calls as unknown[][])[0]![0]).toEqual({ name: "Ines Marrow", email: "ines@example.com", bags: "12", pier: true });
  expect(screen.getByRole("button")).toBeDisabled();
  await send();
  expect(submit).toHaveBeenCalledTimes(1);
  await pass(100);
  await act(async () => done());
  expect(screen.getByRole("button")).toBeEnabled();
  expect(haptics).toHaveBeenLastCalledWith("good");
});

test("what the answer says goes where it belongs, and goes away with the next letter", async () => {
  await draw(<Booking onSubmit={async () => ({ email: "Ines already has a place", weather: "Nothing sails today" })} />);
  await fill();
  await send();
  await pass(500);
  expect(screen.getByText("Ines already has a place")).toBeTruthy();
  // Nobody has a field for this one, and it's still to be read.
  expect(screen.getByText("Nothing sails today")).toBeTruthy();
  expect(said.mock.calls.at(-1)).toEqual(["Check the marked field"]);
  await fireEvent.changeText(screen.getByTestId("email"), "ines.marrow@example.com");
  await pass(400);
  expect(screen.queryByText("Ines already has a place")).toBeNull();
});

test("when it can't be sent it says why at the end, and what was written stays", async () => {
  const submit = jest.fn().mockRejectedValueOnce(new Error("There's no line to the harbour"));
  await draw(<Booking onSubmit={submit} />);
  await fill();
  await send();
  await pass(500);
  expect(screen.getByText("There's no line to the harbour")).toBeTruthy();
  expect(screen.getByTestId("name").props.value).toBe("Ines Marrow");
  await send();
  await pass(500);
  expect(submit).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("There's no line to the harbour", { includeHiddenElements: true })).toBeNull();
});

test("the return key goes from one to the next, and from the last it sends", async () => {
  const submit = jest.fn();
  await draw(
    <Form onSubmit={submit}>
      <FormField name="boat" label="Boat"><Input testID="boat" /></FormField>
      <FormField name="ready" label="Ready"><Switch /></FormField>
      <FormField name="note" label="Note"><Textarea testID="note" /></FormField>
      <FormField name="skipper" label="Skipper"><Input testID="skipper" /></FormField>
    </Form>,
  );
  expect(screen.getByTestId("boat").props.returnKeyType).toBe("next");
  expect(screen.getByTestId("boat").props.submitBehavior).toBe("submit");
  // Several lines need theirs.
  expect(screen.getByTestId("note").props.returnKeyType).toBeUndefined();
  expect(screen.getByTestId("skipper").props.returnKeyType).toBe("send");
  await fireEvent(screen.getByTestId("skipper"), "submitEditing");
  expect(submit).toHaveBeenCalledTimes(1);
});

test("a rule may ask about another field, and it's looked at again when that one changes", async () => {
  await draw(
    <Form onSubmit={() => {}}>
      <FormField name="out" label="Out"><Input testID="out" defaultValue="9" /></FormField>
      <FormField name="back" label="Back" check={(back: string, { out }) => (Number(back) < Number(out) ? "You can't be back before you've left" : undefined)}><Input testID="back" defaultValue="4" /></FormField>
      <SubmitButton />
    </Form>,
  );
  await send();
  await pass(400);
  expect(screen.getByText("You can't be back before you've left")).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId("out"), "2");
  await pass(400);
  expect(screen.queryByText("You can't be back before you've left")).toBeNull();
});

test("every kind of control sends its value, one that's off sends nothing, and it can all be put back", async () => {
  const submit = jest.fn();
  const form = createRef<FormHandle>();
  await draw(
    <Form ref={form} onSubmit={submit}>
      <FormSection title="The party" description="What the crew sees">
        <FieldRow>
          <FormField name="cabin" label="Cabin"><RadioGroup options={[{ value: "deck", label: "On deck" }, { value: "own", label: "Your own" }]} defaultValue="own" /></FormField>
          <FormField name="gate" label="Gate"><PinInput testID="gate" length={4} /></FormField>
        </FieldRow>
        <FormField name="news"><Switch label="News" defaultChecked /></FormField>
        <FormField name="dinner" disabled required><Checkbox label="Dinner" /></FormField>
        <FormField name="stars" label="Stars" defaultValue={3}>{({ value, change }) => <Input testID="stars" value={String(value)} onChangeText={(text) => change(Number(text))} />}</FormField>
      </FormSection>
      <SubmitButton />
    </Form>,
    { locale: "es" },
  );
  await hand().press(screen.getByRole("radio", { name: "On deck" }));
  await fireEvent.changeText(screen.getByTestId("gate"), "1428");
  await fireEvent.changeText(screen.getByTestId("stars"), "5");
  await hand().press(screen.getByRole("button", { name: "Guardar" }));
  expect(submit.mock.calls[0]![0]).toEqual({ cabin: "deck", gate: "1428", news: true, stars: 5 });
  await act(async () => form.current!.reset());
  expect(form.current!.values()).toEqual({ cabin: "own", gate: "", news: true, stars: 3 });
  expect(screen.getByRole("radio", { name: "Your own" })).toBeChecked();
});

/** A control that only says when it was asked to take the keyboard. */
function Asks({ name, asked }: { name: string; asked: (name: string) => void }) {
  const { control } = useField({});
  useImperativeHandle(control, () => ({ focus: () => asked(name) }));
  return null;
}
const three = (asked: (name: string) => void) =>
  ["bow", "mast", "stern"].map((name) => (
    <FormField key={name} name={name} label={name} required={name !== "bow"}>{() => <Asks name={name} asked={asked} />}</FormField>
  ));

test("it goes to the first that's wrong, once it says why, and to whichever it's told to", async () => {
  const asked = jest.fn();
  const form = createRef<FormHandle>();
  await draw(<Form ref={form} onSubmit={() => {}}>{three(asked)}</Form>);
  await act(async () => form.current!.submit());
  await pass(200);
  expect(asked.mock.calls).toEqual([["mast"]]);
  await act(async () => form.current!.focus("bow"));
  expect(asked).toHaveBeenLastCalledWith("bow");
});

test("what's out of sight is brought into view, and what's in sight stays where it is", async () => {
  // As a phone would say it: each field is 100 tall, and the list has been scrolled 900 down.
  const probe = createRef<ComponentRef<typeof View>>();
  await draw(<View ref={probe} />);
  const host = Object.getPrototypeOf(probe.current) as { getBoundingClientRect?: () => unknown };
  let top = -40;
  host.getBoundingClientRect = () => ({ top, bottom: top + 100, height: 100 });
  const at = (from: number, height: number) => ({ getBoundingClientRect: () => ({ top: from, bottom: from + height, height }) });
  const scrollTo = jest.fn();
  const scroller = { current: { ...at(60, 600), scrollTo, getInnerViewRef: () => at(-840, 2000) } };
  const form = createRef<FormHandle>();
  try {
    await draw(<Form ref={form} scroller={scroller} onSubmit={() => {}}>{three(() => {})}</Form>);
    await act(async () => form.current!.focus("mast"));
    expect(scrollTo.mock.calls).toEqual([[{ y: 800 - 72, animated: true }]]);
    top = 120;
    await act(async () => form.current!.focus("mast"));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  } finally {
    delete host.getBoundingClientRect;
  }
});
