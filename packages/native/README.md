# @bisel/native

[Bisel](https://component.jcedeno.us/) for React Native: components with a machined edge, for iOS, Android and the web. What you can press has a small cut that catches the light, and nothing else does.

The colours, the edges and the springs are the web's own, worked out from the same tokens, so an app and a site made with the two are plainly one family.

It's new, and it has been tried in a browser and in tests. **Nobody has held it on a phone yet.**

## Install

```sh
npx expo install @bisel/native react-native-reanimated react-native-worklets react-native-gesture-handler react-native-svg react-native-safe-area-context
```

It needs React Native 0.88 or later, which is Expo 58. An Android draws the light inside of an edge from version 10; before that there's a plain line.

## Use

```tsx
import { BiselProvider, Button } from "@bisel/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function App() {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        <BiselProvider look={{ hue: 241 }}>
          <Button variant="primary" onPress={save}>Save it</Button>
        </BiselProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
```

| `BiselProvider` | |
| --- | --- |
| `scheme` | `"light"`, `"dark"`, or `"system"`, which is what it is without it |
| `look` | What differs from Bisel's own: `hue`, `chroma`, `highlight`, `third`, `paper`, `tint`, `light`, `dark`, `edge`, `shape`, `round`, `cast`, `sun`, `motion`. They're the web's, and mean the same |
| `detail` | How an edge is drawn. `"few"`, a border and three shadows at most, is what a phone gets, and `"full"`, the web's six, what a browser does. At arm's length they're the same |
| `fonts` | Your letters, once they've loaded. Without them, the phone's own |
| `locale` | `"en"` or `"es"`, for what the components say themselves. `messages` changes any of it |
| `haptics` | What makes it felt. `false` turns it off |
| `direction` | `"ltr"` or `"rtl"`, where it isn't the phone's |
| `prefers` | Less motion, more contrast or bolder letters, for an app with a setting of its own. Without it, it's what someone asked their phone for |
| `textScale` | How large the letters are, for an app with a setting for it |

- **Letters.** Bisel is drawn in Geist, but a library can't load letters for you. Load them with `expo-font` and hand them over: `fonts={{ regular: { fontFamily: "Geist_400Regular" }, medium: …, semibold: …, bold: … }}`, each a family of its own.
- **Haptics.** `haptics` is any function that takes a name: `tick`, `tap`, `press`, `thud`, `good`, `bad` or `warn`. For `expo-haptics` it's thirty lines, in [example/haptics.ts](example/haptics.ts), to copy. Call `touch("good")` yourself from any handler.
- **Icons** are in `@bisel/native/icons`, and `icon` takes those, `lucide-react-native`'s or one of yours.
- **Your own components.** `makeStyles(({ colors, edges, radius }) => ({ … }))` gives a hook whose styles are made once for a theme. `edges.card`, `edges.raised` and the rest are styles to lay on a view, `Press` is what everything that's pressed is made of, and `springTo` sends a shared value somewhere on a spring that keeps its speed.
- **An island** is a provider inside of another, with a `scheme` or a `look` of its own. It keeps the rest.
- **What opens over a sheet goes inside of it.** An iPhone shows one modal over another only then.

What the web has and this doesn't: glass, glow and sizes of control. A phone can't blur what's behind in React Native yet, and under a finger a button is as large as it has to be.

### In your tests

```js
// jest.config.js
resolver: "react-native-reanimated/jest/resolver.js",
moduleNameMapper: { "/installUIRuntimeBindings$": "<rootDir>/tests/nothing.js" }, // module.exports = { installUIRuntimeBindings: () => {} };
setupFiles: ["react-native-gesture-handler/jestSetup"],
```

The mapped file is for Gesture Handler 3.3, which looks for a thread that a test hasn't got. After that, `userEvent.press(screen.getByRole("button", { name: "Save it" }))` works as it does for anything else, and what's dragged takes a `createGestureController` with the component's `testID`.

## Working on it

It has its own `node_modules` and lockfile: run `npm install` in here, not at the root. The root has to be installed too, for Playwright and the tokens. [CONTRIBUTING.md](CONTRIBUTING.md) says how a component is added.

| | |
| --- | --- |
| `npm start` | The gallery, in `example`. Press `w` for the web |
| `npm run check` | The tokens, types and tests |
| `npm run shoot -- button` | Photographs a demo in light and dark, at 390 and 820 wide, into `.shots` or `--out`. `--tap`, `--locale`, `--dir`, `--text`, `--still` and `--detail` change what it finds |
| `npm run tokens`, `npm run icons` | Writes `src/theme/tokens.ts` and `src/icons/index.ts` again, from the library at the root |
| `npm run bundle` | Exports the gallery for iOS and Android, down to Hermes bytecode |
| `npm run check:pack` | Packs it, and tests, types and bundles what would be published |

The gallery has an address for each demo and look: `?demo=button&scheme=dark&locale=es&dir=rtl&text=2&still` on the web, `biselnative://?demo=button` on a device.

MIT. The icons are Lucide's (ISC), and the gallery's letters are Geist (OFL).
