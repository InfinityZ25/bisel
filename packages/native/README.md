# @bisel/native

[Bisel](https://component.jcedeno.us/) for React Native: components with a machined edge, for iOS, Android and the web. What you can press has a small cut that catches the light, and nothing else does.

The colours, the edges and the springs are the web's own, worked out from the same tokens, so an app and a site made with the two are plainly one family.

**Experimental.** The gallery has 46 screens. Part of it has run on an Android 16 emulator. The [device notes](https://github.com/InfinityZ25/bisel/blob/main/packages/native/docs/device.md) list the controls tried there and the checks still needed on iOS and physical devices.

## Try the gallery from source

With Node 22.18 or later, start in the repository root.

```sh
npm ci
cd packages/native
npm ci
npm start
```

Press `w` for React Native Web or scan the code with Expo Go for SDK 58. On the web, add `?demo=tabs&scheme=dark` to start on one screen. The [registry](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/registry.ts) lists all the demo names. Try `&locale=es&dir=rtl&text=2&still` to check longer labels, right-to-left layout, larger text and reduced motion together.

## Install in an app

```sh
npx expo install @bisel/native react-native-reanimated react-native-worklets react-native-gesture-handler react-native-svg react-native-safe-area-context
```

The gallery uses Expo SDK 58, React Native 0.88 and React 19.3. Outside Expo, follow the [Reanimated installation guide](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started/) and put `react-native-worklets/plugin` last in your Babel plugins. Rebuild the app after adding native dependencies.

To try the package before it reaches npm, run `npm pack` in `packages/native` and substitute the tarball path for `@bisel/native` in the install command.

## Use

```tsx
import { BiselProvider, Button, Toaster, toast } from "@bisel/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <BiselProvider look={{ hue: 241 }}>
          <SafeAreaView style={{ padding: 24 }}>
            <Button variant="primary" onPress={() => toast.good("Welcome aboard")}>
              Check in
            </Button>
          </SafeAreaView>
          <Toaster />
        </BiselProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
```

### Choose a component

| For | Components | Example |
| --- | --- | --- |
| Forms | Field, Input, PinInput, Checkbox, Switch, Select, WheelPicker, NumberStepper | [Validation and submission](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/form.tsx) |
| Lists and navigation | Row, SwipeRow, Tabs, TabBar, Segmented, Disclosure, Accordion | [A navigator and a floating bar](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/tab-bar.tsx) |
| Decisions | Menu, ContextMenu, Sheet, Dialog, ConfirmDialog | [A sheet with a scrollable list](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/sheet.tsx) |
| Feedback | Notice, Toaster, Progress, Skeleton, Spinner | [Updates, actions and promises](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/toast.tsx) |
| Figures | Stat, Delta, Ticker, Meter, Gauge, Level, Vessel | [A gauge fed by a shared value](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/gauge.tsx) |
| Gestures | Slider, Dial, Lever, HoldButton, SlideTo, GuardedSwitch | [Slide to confirm](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/slide-to.tsx) |
| Layout and motion | Card, Well, Surface, Tilt, Glide, Swap, Reveal, AutoSize | [Metal, paper and glass](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/demos/surface.tsx) |

The [component exports](https://github.com/InfinityZ25/bisel/blob/main/packages/native/src/components/index.ts) list the complete set and its prop types.

### Set the look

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
- **Haptics.** `haptics` is any function that takes a name: `tick`, `tap`, `press`, `thud`, `good`, `bad` or `warn`. For `expo-haptics` it's thirty lines, in [example/haptics.ts](https://github.com/InfinityZ25/bisel/blob/main/packages/native/example/haptics.ts), to copy. Call `touch("good")` yourself from any handler.
- **Icons** are in `@bisel/native/icons`, and `icon` takes those, `lucide-react-native`'s or one of yours.
- **Your own components.** `makeStyles(({ colors, edges, radius }) => ({ … }))` gives a hook whose styles are made once for a theme. `edges.card`, `edges.raised` and the rest are styles to lay on a view, `Press` is what everything that's pressed is made of, and `springTo` sends a shared value somewhere on a spring that keeps its speed.
- **An island** is a provider inside of another, with a `scheme` or a `look` of its own. It keeps the rest.
- **What opens over a sheet goes inside of it.** An iPhone shows one modal over another only then.

On a phone, a frosted or glass `Surface` is opaque until you supply a `pane` such as Expo's `BlurView`. Set `glow` on the surface itself. Button sizes change the face while the press target stays at least 44 points tall. Android versions before 10 use a border for the inside edge.

### In your tests

```js
// jest.config.js
resolver: "react-native-reanimated/jest/resolver.js",
transformIgnorePatterns: ["node_modules/(?!(?:@bisel/native|@react-native|react-native(?:-[\\w-]+)?)/)"],
moduleNameMapper: { "/installUIRuntimeBindings$": "<rootDir>/tests/nothing.js" }, // module.exports = { installUIRuntimeBindings: () => {} };
setupFiles: ["react-native-gesture-handler/jestSetup"],
```

Keep Bisel in the Babel transform so Reanimated can track worklet inputs. See the [Jest setup](https://github.com/InfinityZ25/bisel/blob/main/packages/native/jest.config.js) and [resolver](https://github.com/InfinityZ25/bisel/blob/main/packages/native/tests/setup/resolver.js) for the full configuration. The mapped file is for Gesture Handler 3.3, which looks for a thread that a test hasn't got. After that, `userEvent.press(screen.getByRole("button", { name: "Check in" }))` works as it does for anything else, and what's dragged takes a `createGestureController` with the component's `testID`.

## Working on it

It has its own `node_modules` and lockfile: run `npm install` in here, not at the root. The root has to be installed too, for Playwright and the tokens. [CONTRIBUTING.md](https://github.com/InfinityZ25/bisel/blob/main/packages/native/CONTRIBUTING.md) says how a component is added.

| | |
| --- | --- |
| `npm start` | The gallery, in `example`. Press `w` for the web |
| `npm run check` | The tokens, types and tests |
| `npm run shoot -- button` | Photographs a demo in light and dark, at 390 and 820 wide, into `.shots` or `--out`. `--tap`, `--locale`, `--dir`, `--text`, `--still` and `--detail` change what it finds |
| `npm run tokens`, `npm run icons` | Writes `src/theme/tokens.ts` and `src/icons/index.ts` again, from the library at the root |
| `npm run bundle` | Exports the gallery for iOS and Android, down to Hermes bytecode |
| `npm run check:pack` | Packs it, and tests, types and bundles what would be published |

The gallery has an address for each demo and look: `?demo=button&scheme=dark&locale=es&dir=rtl&text=2&still` on the web, `biselnative://?demo=button` on a device.

MIT. The [licence](https://github.com/InfinityZ25/bisel/blob/main/packages/native/LICENSE) includes the notices for Lucide and Feather icons. The gallery uses Geist (OFL).
