import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Badge, BiselProvider, Count, initials, makeTheme, Stage, Tag, tagColorFor, type Tone } from "@bisel/native";
import { Check } from "@bisel/native/icons";

import { draw, pass } from "./setup/screen";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const hand = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const { colors } = makeTheme("light");
const styleOf = (element: { props: Record<string, unknown> }) => StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

test("a badge says its state in words, and the colour only repeats it", async () => {
  await draw(<Badge dot tone="warn" icon={Check}>Waiting for {2} more</Badge>, { scheme: "light" });
  expect(styleOf(screen.getByText("Waiting for 2 more")).color).toBe(colors.warn);
});

test("from one state to the next, the old word is gone at once for a screen reader and then for everyone", async () => {
  const state = (words: string, tone: Tone) => <BiselProvider scheme="light"><Badge dot tone={tone}>{words}</Badge></BiselProvider>;
  const { rerender } = await draw(state("Boarding", "accent"));
  await rerender(state("At sea", "good"));
  expect(screen.getByText("At sea")).toBeTruthy();
  expect(screen.queryByText("Boarding")).toBeNull();
  expect(screen.getByText("Boarding", { includeHiddenElements: true })).toBeTruthy();
  await pass(400);
  expect(screen.queryByText("Boarding", { includeHiddenElements: true })).toBeNull();
  // And changed its mind half-way, it still ends where it was last sent.
  await rerender(state("Late", "bad"));
  await pass(30);
  await rerender(state("At sea", "good"));
  await pass(600);
  expect(screen.queryByText("Late", { includeHiddenElements: true })).toBeNull();
  expect(styleOf(screen.getByText("At sea")).color).toBe(colors.good);
});

test("a figure in its words changes where it stands", async () => {
  const { rerender } = await draw(<Badge>3 late</Badge>);
  await rerender(<Badge>4 late</Badge>);
  expect(screen.getByText("4 late")).toBeTruthy();
  expect(screen.queryByText("3 late", { includeHiddenElements: true })).toBeNull();
});

test("a count says what it counts when it's told to", async () => {
  await draw(<><Count>99+</Count><Count aria-label="3 jobs">{3}</Count></>);
  expect(screen.getByText("99+")).toBeTruthy();
  expect(screen.getByLabelText("3 jobs").props.accessible).toBe(true);
});

test("how far along something is can be heard, and beside a word that says so it's passed over", async () => {
  const { rerender } = await draw(<Stage progress={0.5} label="Half done" testID="job" />);
  expect(screen.getByRole("img", { name: "Half done" })).toBeTruthy();
  await rerender(<Stage progress={1} label="Done" testID="job" />);
  await pass(700);
  expect(screen.getByRole("img", { name: "Done" })).toBeTruthy();
  await rerender(<Stage progress={1} testID="job" />);
  expect(screen.queryByTestId("job")).toBeNull();
  expect(screen.getByTestId("job", { includeHiddenElements: true })).toBeTruthy();
});

test("a word has the same colour wherever it is, here and on the web", () => {
  // As figma/reference/badge has them.
  expect(["Kitchen", "Outdoor", "Repair", "School", "Restoration", "Rush", "Gift"].map(tagColorFor)).toEqual(["blue", "blue", "purple", "blue", "pink", "brown", "brown"]);
  expect(tagColorFor("  REPAIR ")).toBe("purple");
});

test("a tag's cross takes it away, tells the hand, and is called what the reader calls it", async () => {
  const remove = jest.fn();
  const haptics = jest.fn();
  await draw(<Tag onRemove={remove}>Bicicleta</Tag>, { haptics, locale: "es" });
  const cross = screen.getByRole("button", { name: "Quitar Bicicleta" });
  await hand().press(cross);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(haptics.mock.calls).toEqual([["tap"]]);
  // 28 across and 8 round it.
  const { width, height } = styleOf(cross) as { width: number; height: number };
  expect([width, height, cross.props.hitSlop]).toEqual([28, 28, 8]);
});

test("a tag that's off keeps its word and can't be taken away, and a plain one has no cross", async () => {
  const remove = jest.fn();
  await draw(<><Tag disabled onRemove={remove}>Dog</Tag><Tag>Pram</Tag></>);
  await hand().press(screen.getByRole("button", { name: "Remove Dog" }));
  expect(remove).not.toHaveBeenCalled();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByText("Pram")).toBeTruthy();
});

test("two letters stand for anyone", () => {
  expect(["Maren Holt", "Quill", "  noémie  de la  Torre ", "Ñusta", "X", "🛶 Olu", ""].map(initials)).toEqual(["MH", "QU", "NT", "ÑU", "X", "OL", "?"]);
});
