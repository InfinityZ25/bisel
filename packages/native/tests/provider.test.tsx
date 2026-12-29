import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import { announce, BiselProvider, Button, makeStyles, makeTheme, SearchInput, Text, touch, usePrefers, useStill, useTheme } from "@bisel/native";

import { fromLibrary } from "./setup/root";
import { draw } from "./setup/screen";

test("what both say, the web and this say in the same words", () => {
  const words = (path: string) => new Map([...fromLibrary(path).matchAll(/export const (\w+): Both(?:<[^=]*>)? = ([\s\S]*?\]);/g)].map(([, name, both]) => [name!, both!]));
  const [web, ours] = [new Map([...words("src/lib/say/everyday.ts"), ...words("src/lib/say/loud.ts")]), words("packages/native/src/lib/say.ts")];
  expect(ours.size).toBeGreaterThan(5);
  for (const [name, both] of ours) if (web.has(name)) expect([name, both]).toEqual([name, web.get(name)]);
});

test("without a provider everything is Bisel's own, in English", async () => {
  await render(<><Button>Save it</Button><SearchInput /></>);
  expect(screen.getByRole("button", { name: "Save it" })).toBeTruthy();
  expect(screen.getByPlaceholderText("Search")).toBeTruthy();
});

test("it speaks Spanish, and your own words where you give them", async () => {
  await draw(<SearchInput testID="one" />, { locale: "es-EC" });
  expect(screen.getByPlaceholderText("Buscar")).toBeTruthy();
  await draw(<SearchInput testID="two" />, { locale: "es", messages: { search: "Busca un barco" } });
  expect(screen.getByPlaceholderText("Busca un barco")).toBeTruthy();
});

test("an island inside keeps what it doesn't change", async () => {
  const seen: Record<string, string> = {};
  const Look = ({ name }: { name: string }) => {
    const { scheme, colors } = useTheme();
    seen[name] = `${scheme} ${colors.accent}`;
    return null;
  };
  await render(
    <BiselProvider scheme="light" look={{ hue: 20 }} locale="es">
      <Look name="page" />
      <BiselProvider scheme="dark">
        <Look name="island" />
        <SearchInput />
      </BiselProvider>
    </BiselProvider>,
  );
  expect(seen.page).toBe(`light ${makeTheme("light", { hue: 20 }).colors.accent}`);
  expect(seen.island).toBe(`dark ${makeTheme("dark", { hue: 20 }).colors.accent}`);
  expect(screen.getByPlaceholderText("Buscar")).toBeTruthy();
});

test("styles are made once for a theme, however often they're asked for", async () => {
  const make = jest.fn(({ colors }: ReturnType<typeof makeTheme>) => ({ row: { backgroundColor: colors.surface } }));
  const useStyles = makeStyles(make);
  const Row = () => <View testID="row" style={useStyles().row} />;
  const { rerender } = await draw(<Row />, { scheme: "dark" });
  await rerender(<><Row /><Row /></>);
  expect(make).toHaveBeenCalledTimes(1);
  expect(screen.getAllByTestId("row")[0]).toHaveStyle({ backgroundColor: makeTheme("dark").colors.surface });
});

test("the app has the last word on what someone wants", async () => {
  const seen: unknown[] = [];
  const Asks = () => {
    seen.push([useStill(), usePrefers().reducedMotion]);
    return null;
  };
  await draw(<Asks />, { prefers: { reducedMotion: true } });
  expect(seen.at(-1)).toEqual([true, true]);
  await draw(<Asks />, { prefers: { reducedMotion: false } });
  expect(seen.at(-1)).toEqual([false, false]);
});

test("the hand is told by whatever the app hands over, never twice in the same moment, and not at all once it's off", async () => {
  const haptics = jest.fn();
  const now = jest.spyOn(Date, "now").mockReturnValue(1000);
  const { unmount } = await draw(<View />, { haptics });
  touch("tick");
  touch("tick");
  expect(haptics.mock.calls).toEqual([["tick"]]);
  // How it went is said all the same.
  touch("good");
  now.mockReturnValue(1100);
  touch("tick");
  expect(haptics.mock.calls).toEqual([["tick"], ["good"], ["tick"]]);
  await unmount();
  await draw(<View />, { haptics: false });
  now.mockReturnValue(1200);
  touch("thud");
  expect(haptics).toHaveBeenCalledTimes(3);
  now.mockRestore();
});

test("words are the size, the weight and the colour they're asked for, and inside of others they keep theirs", async () => {
  await draw(<Text testID="out" size="title">The 07:15 <Text testID="in" weight="regular">to Low Island</Text></Text>, { scheme: "light" });
  const { colors } = makeTheme("light");
  expect(screen.getByTestId("out")).toHaveStyle({ fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.ink });
  const inside = StyleSheet.flatten(screen.getByTestId("in").props.style) as Record<string, unknown>;
  expect(inside.fontSize).toBeUndefined();
  expect(inside.color).toBeUndefined();
  expect(inside.fontWeight).toBe("400");
});

test("bolder letters are the next face up, and a size of the app's own is as far as a limit lets it", async () => {
  await draw(<><Text testID="bold" weight="semibold">Nine boats</Text><Text testID="large">Nine</Text><Text testID="held" maxFontSizeMultiplier={1.5}>Nine</Text></>, { prefers: { boldText: true }, textScale: 2 });
  expect(screen.getByTestId("bold")).toHaveStyle({ fontWeight: "700" });
  expect(screen.getByTestId("large")).toHaveStyle({ fontSize: 28 });
  expect(screen.getByTestId("held")).toHaveStyle({ fontSize: 21 });
});

test("says something aloud", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  await act(() => announce("It arrived"));
  announce("");
  expect(said.mock.calls).toEqual([["It arrived"]]);
});

