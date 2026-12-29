import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { Badge, Button, Card, Facts, Text, Well } from "@bisel/native";

import { draw } from "./setup/screen";

const styleOf = (element: { props: Record<string, unknown> }) => StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

test("someone can go from card to card by its heading, and find what's in it", async () => {
  await draw(
    <Well>
      <Card title="The 09:40 to the lighthouse" description="Curlew" actions={<Button>More</Button>} footer="Boards in 25 minutes"><Text>Nine seats left</Text></Card>
      <Card title={3}><Text>On the slipway</Text></Card>
    </Well>,
  );
  expect(screen.getAllByRole("heading")).toHaveLength(2);
  expect(screen.getByRole("heading", { name: "The 09:40 to the lighthouse" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "More" })).toBeTruthy();
  for (const words of ["Curlew", "Boards in 25 minutes", "Nine seats left"]) expect(screen.getByText(words)).toBeTruthy();
});

test("without a title there's no empty header", async () => {
  await draw(<Card testID="card"><Text>Only this</Text></Card>);
  expect(screen.queryByRole("heading")).toBeNull();
  expect(screen.getByTestId("card").children).toHaveLength(1);
});

test("what isn't there leaves no empty footer or header", async () => {
  const late = false;
  await draw(<Card testID="card" title={late && "Late"} actions={null} footer={late && <Text>Never</Text>}><Text>Only this</Text></Card>);
  expect(screen.queryByRole("heading")).toBeNull();
  // No header, no clip and no edge over it: only what's in it.
  expect(screen.getByTestId("card").children).toHaveLength(1);
});

test("a name and what it is are read together, and an empty one shows a dash", async () => {
  await draw(<Facts items={[{ label: "Seats", value: "31 of 40" }, { label: "Bicycles", value: null }, { label: "Dogs", value: 0 }, { label: "Prams", value: "" }]} />);
  for (const said of ["Seats: 31 of 40", "Bicycles: –", "Dogs: 0", "Prams: –"]) expect(screen.getByLabelText(said)).toBeTruthy();
  expect(screen.getAllByText("–")).toHaveLength(2);
});

test("what isn't words is left to be found by itself, because it may be pressed", async () => {
  await draw(<Facts items={[{ label: "Status", value: <Badge tone="warn">Waiting</Badge> }, { label: "Skipper", value: <Button>Maren Holt</Button> }]} />);
  expect(screen.queryByLabelText(/Status:/)).toBeNull();
  expect(screen.getByRole("button", { name: "Maren Holt" })).toBeTruthy();
  expect(screen.getByText("Waiting")).toBeTruthy();
});

test("with letters twice as large a value goes under its name", async () => {
  const facts = <Facts items={[{ label: "Seats", value: "31 of 40" }]} />;
  const { unmount } = await draw(facts);
  expect(styleOf(screen.getByLabelText("Seats: 31 of 40")).flexDirection).toBe("row");
  await unmount();
  await draw(facts, { textScale: 2 });
  expect(styleOf(screen.getByLabelText("Seats: 31 of 40")).flexDirection).toBeUndefined();
});

test("a grid has as many columns as fit, and no more than there are facts", async () => {
  const wide = (width: number) => fireEvent(screen.getByTestId("facts"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height: 90 } } });
  const items = ["Boat", "Built", "Hours", "Notes", "Pier"].map((label) => ({ label, value: "1" }));
  await draw(<View><Facts testID="facts" layout="grid" items={items} /></View>);
  const cell = () => styleOf(screen.getByLabelText("Pier: 1"));
  // Not measured yet, each takes its share of its line.
  expect(cell()).toMatchObject({ flexGrow: 1, flexBasis: 136 });
  await wide(350);
  expect(cell()).toMatchObject({ flexGrow: 0, flexBasis: 163 });
  await wide(1200);
  expect(cell()).toMatchObject({ flexGrow: 0, flexBasis: 220 });
  await wide(120);
  expect(cell()).toMatchObject({ flexGrow: 0, flexBasis: 120 });
});
