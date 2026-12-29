import { fireEvent, screen, userEvent } from "@testing-library/react-native";

import { Avatar, AvatarGroup, BiselProvider, Person } from "@bisel/native";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const hidden = { includeHiddenElements: true };
const pictures = () => screen.container.queryAll(({ type }) => type === "Image");
const picture = () => pictures()[0]!;
const people = (...names: string[]) => names.map((name) => ({ name }));

test("it's their initials until the picture comes", async () => {
  await draw(<Avatar name="Maren Holt" src="https://pictures.example/maren.jpg" />);
  expect(screen.getByRole("img", { name: "Maren Holt" })).toBeTruthy();
  expect(screen.getByText("MH")).toBeTruthy();
  await fireEvent(picture(), "load");
  await pass(300);
  expect(screen.queryByText("MH", hidden)).toBeNull();
});

test("one that never comes leaves the initials, and another one is tried again", async () => {
  const { rerender } = await draw(<Avatar name="Maren Holt" src="https://pictures.example/gone.jpg" />);
  await fireEvent(picture(), "error");
  expect(screen.getByText("MH")).toBeTruthy();
  expect(pictures()).toHaveLength(0);
  await rerender(<Avatar name="Maren Holt" src="https://pictures.example/new.jpg" />);
  expect(picture().props.source).toEqual({ uri: "https://pictures.example/new.jpg" });
});

test("beside a name that's written it's passed over", async () => {
  await draw(<Avatar name="Maren Holt" decorative />);
  expect(screen.queryByRole("img")).toBeNull();
});

test("a group names everyone, also those it only counts", async () => {
  await draw(<AvatarGroup people={people("Maren Holt", "Idris Kane", "Tomás Vidal", "Noémie Laurent", "Ines Falk")} />);
  expect(screen.getByRole("img", { name: "Maren Holt, Idris Kane, Tomás Vidal, Noémie Laurent, Ines Falk" })).toBeTruthy();
  for (const letters of ["MH", "IK", "TV", "+2"]) expect(screen.getByText(letters, hidden)).toBeTruthy();
  expect(screen.queryByText("NL", hidden)).toBeNull();
});

test("as many as there are places are all shown, and what the group is can be said instead", async () => {
  await draw(<AvatarGroup label="On duty" max={3} people={people("Maren Holt", "Idris Kane", "Tomás Vidal")} />);
  expect(screen.getByRole("img", { name: "On duty" })).toBeTruthy();
  for (const letters of ["MH", "IK", "TV"]) expect(screen.getByText(letters, hidden)).toBeTruthy();
});

/** Where the group ends, on its way or arrived. */
const wide = () => (screen.getByTestId("crew") as unknown as { props: { jestAnimatedStyle?: { value: { width: number } } } }).props.jestAnimatedStyle!.value.width;

test("someone joins, and someone leaves: the group makes room and closes up", async () => {
  const crew = (...names: string[]) => <AvatarGroup testID="crew" size="lg" people={people(...names)} />;
  const { rerender } = await draw(crew("Maren Holt", "Idris Kane"));
  expect(screen.getByTestId("crew")).toHaveStyle({ width: 44 + 44 * 0.84 });
  await rerender(crew("Maren Holt", "Idris Kane", "Olu Adeyemi"));
  // It sets off from what was on the screen.
  expect(wide()).toBeCloseTo(44 + 44 * 0.84, 3);
  await pass(900);
  expect(wide()).toBeCloseTo(44 + 2 * 44 * 0.84, 3);
  await rerender(crew("Maren Holt", "Olu Adeyemi"));
  expect(screen.getByLabelText("Maren Holt, Olu Adeyemi")).toBeTruthy();
  // Still seen to go, and then not there.
  expect(screen.getByText("IK", hidden)).toBeTruthy();
  await pass(900);
  expect(screen.queryByText("IK", hidden)).toBeNull();
  expect(wide()).toBeCloseTo(44 + 44 * 0.84, 3);
});

test("back before they were gone, they stay", async () => {
  const crew = (...names: string[]) => <AvatarGroup testID="crew" people={people(...names)} />;
  const { rerender } = await draw(crew("Maren Holt", "Idris Kane"));
  await rerender(crew("Maren Holt"));
  await pass(60);
  await rerender(crew("Maren Holt", "Idris Kane"));
  await pass(900);
  expect(screen.getAllByText("IK", hidden)).toHaveLength(1);
  expect(wide()).toBeCloseTo(32 + 32 * 0.84, 3);
});

test("two of the same name have a place each", async () => {
  const complained = jest.spyOn(console, "error").mockImplementation(() => {});
  await draw(<AvatarGroup people={people("Olu Adeyemi", "Olu Adeyemi")} />);
  expect(screen.getAllByText("OA", hidden)).toHaveLength(2);
  expect(complained).not.toHaveBeenCalled();
  complained.mockRestore();
});

test("the rest of a person is a press away, and says so", async () => {
  await draw(<Person name="Maren Holt" role="Skipper" details="On the north pier until six" />, { locale: "es" });
  const person = screen.getByRole("button", { name: "Maren Holt" });
  expect(person.props.accessibilityHint).toBe("Más información");
  expect(screen.queryByText("Skipper")).toBeNull();
  await hand().press(person);
  await pass(700);
  expect(screen.getByRole("heading", { name: "Maren Holt" })).toBeTruthy();
  for (const words of ["Skipper", "On the north pier until six"]) expect(screen.getByText(words)).toBeTruthy();
});

test("with nothing more to say there's nothing to press, unless only the picture shows", async () => {
  const { rerender } = await draw(<Person name="Maren Holt" />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("Maren Holt")).toBeTruthy();
  await rerender(<BiselProvider><Person compact name="Maren Holt" /></BiselProvider>);
  await hand().press(screen.getByRole("button", { name: "Maren Holt" }));
  await pass(700);
  expect(screen.getByRole("heading", { name: "Maren Holt" })).toBeTruthy();
});
