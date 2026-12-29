# What a phone can do, and what to build first

> **Decided by the lead, 29 December 2026. Read this first; it wins over what's below.**
>
> 1. `react-native-safe-area-context` is a peer dependency. TabBar, Sheet and Toaster use its insets.
> 2. There is a native-only `Row` (and `RowGroup`) for lists: icon or avatar, title, second line, value, chevron or control. Most screens of a phone are made of it.
> 3. Everything pressed is Gesture Handler's `Touchable` (or a gesture on the UI thread), never `Pressable` with a shared value from the JavaScript thread.
> 4. Compare three and six shadow layers for `raised`; ship the fewest that still read as Bisel's edge. An Android emulator is being installed at `~/Android/Sdk` (AVD `bisel`); when `~/Android/Sdk/READY` exists, use it.
> 5. Expo stays out of the package: haptics, blur and fonts are handed in through `BiselProvider`. The example shows how.

Written on 29 December 2026, for whoever builds `@bisel/native`. It says what React Native can draw and feel, what that costs, and what each entry of the catalogue becomes under a thumb.

**How far to trust it.** Three kinds of claim are in here:

- **Read**: in the source of the exact version, or in its docs. Linked.
- **Seen**: run in Chromium through React Native for Web 0.21.4. Said each time.
- **Nothing here was seen on a phone.** The machine it was written on has no simulator and no emulator. What has to be looked at on one is [at the end](#to-check-on-a-phone).

## Which versions

| | Installed here | With React Native 0.89 |
| --- | --- | --- |
| Expo | 58.1.5, npm's `latest` | [59, in beta](https://expo.dev/changelog/sdk-59-beta), `next`. Due in January |
| React Native | 0.88.2 | 0.89.1, npm's `latest` |
| Reanimated, Worklets | 4.7.1, 0.13.3 | 4.8.1, 0.14.1. 4.7 stops at 0.88 |
| Gesture Handler | 3.3.0 | 3.5 |
| React Native for Web | 0.21.4 | 0.22: ES modules only, React 19 |

The package is built on 0.88. What 0.89 changes for us is little, and all of it good:

- An opacity that changes no longer [rebuilds a view's borders, shadows and gradients](https://github.com/react/react-native/commit/51d3e67af8a055e30b874696fd290389d34ca537) on iOS. In 0.88 it does, on every frame.
- `role="slider"` can be [adjusted with VoiceOver](https://github.com/react/react-native/pull/59463). In 0.88 only `accessibilityRole="adjustable"` can.
- React Native's own `Animated` [moves layout on the UI thread](https://reactnative.dev/blog/2026/12/09/react-native-0.89). We have Reanimated for that already.

Oldest phones: iOS 15.1 and Android 7 (API 24) for React Native itself. Expo 58 asks for iOS 16.4.

## What it can draw

| | iOS | Android | On the web, 0.21.4 (seen) |
| --- | --- | --- | --- |
| `boxShadow`: many layers, `inset`, spread | Yes | Outside from Android 9, inside from 10. [Below that, nothing](https://reactnative.dev/docs/view-style-props#boxshadow) | Yes, as text or as a list |
| `backgroundImage`: linear and radial gradients, several | Yes | Yes | As text. **A list is dropped without a word**, and so is `experimental_backgroundImage` |
| `backgroundSize`, `Position`, `Repeat` | Yes, [stable since 0.88](https://reactnative.dev/blog/2026/10/16/react-native-0.88) | Yes | Not tried. Its source passes them on |
| Conic gradient | No | No | |
| `filter` | [`brightness` and `opacity` only](https://reactnative.dev/docs/view-style-props#filter) | All. `blur` and `dropShadow` from Android 12. Clips what sticks out | As text. A list is dropped |
| What's behind, blurred | Not in React Native. `expo-blur`, `expo-glass-effect` | Not in React Native. `expo-blur`, from Android 12 | `backdropFilter` passes through |
| `mixBlendMode`, `isolation` | Yes | From Android 10. The parent is drawn off the screen | Yes |
| `borderCurve: "continuous"` | Only partly, see below | No such thing | No such thing |
| `outline*`: the focus ring, the halo of a field | Yes | Yes | Yes |
| `elevation` | No | Yes, in one style of its own | Dropped |
| `oklch()`, `color-mix()`, `light-dark()` | No | No | `oklch()` comes out **transparent** |
| Words cut out of a picture, a `mask` | No. `react-native-svg` | No. `react-native-svg` | |

- **Write shadows, gradients and filters as text.** It's what all three read.
- **One pixel stays one.** `StyleSheet.hairlineWidth` is a third of a point on an iPhone and 1 on the web. Bisel's edge is `1`.
- **Blur is coming to iOS.** It was [turned on in December](https://github.com/react/react-native/pull/60499) with every other filter but `invert` and `sepia`, after 0.89.1 and from iOS 16.4. The nightly of 0.90 has it. `backdropFilter` is [an open proposal](https://github.com/react/react-native/pull/59138).

### Corners

Leave `borderCurve` out for now. On iOS up to 0.89.1 only the background and its gradient follow it. A [border on something that doesn't clip](https://github.com/react/react-native/pull/60792) is drawn with round corners, and so is every ring made of a shadow, so the bevel and the face would part ways. Rings follow it from 0.90, blurred shadows still won't. A pill is the same either way.

### Blur and glass

- `expo-blur` on iOS is the system's own material. Every tint brings a colour of its own, so Bisel's `clear` can't be matched, only approached.
- On Android it blurs nothing unless it's told what: [the content goes in a `BlurTargetView`](https://docs.expo.dev/versions/latest/sdk/blur-view/), its ref goes to `blurTarget`, and `blurMethod` is `dimezisBlurViewSdk31Plus`. Before Android 12 that's a clear pane without blur. Use our solid one there.
- `expo-glass-effect` is Liquid Glass, [from iOS 26](https://docs.expo.dev/versions/latest/sdk/glass-effect/). Elsewhere it's a plain `View`. It draws nothing at a low opacity, so fade its `glassEffectStyle` instead.
- Neither belongs in this package. The app hands over the pane, as it hands over its letters: `material={(style) => <BlurView …/>}`. Without one, everything is solid, and solid is the design. Bars and sheets only, and never on something that lies.

## What it costs

A shadow is drawn once and stays: STYLE.md says so already, and here it's dearer to forget.

**On iOS each shadow is a layer with a mask,** [read in `RCTBoxShadow.mm`](https://github.com/react/react-native/blob/v0.89.1/packages/react-native/React/Fabric/Utils/RCTBoxShadow.mm), and Core Animation draws each of those off the screen, every frame they're on it. 200 small cards with one inside shadow each made [about 50 passes a frame, and 7 without the masks](https://github.com/react/react-native/pull/61272). On an iPhone 15 Pro that was 125 ms of graphics card a second against 56. That fix is in the nightly of 0.90, for shadows inside. [For those outside](https://github.com/react/react-native/pull/61226) it's still a proposal.

**On iOS a change rebuilds the lot.** A new size, colour or border on a view throws away its shadows and gradients and [makes them again](https://github.com/react/react-native/blob/v0.89.1/packages/react-native/React/Fabric/Mounting/ComponentViews/View/RCTViewComponentView.mm). `transform` never does. `opacity` does in 0.88.

**On Android a shadow that changes is a disaster.** 150 views whose shadow changes colour each frame, [the middle frame](https://github.com/react/react-native/pull/59097):

| | A ring inside, 1 px | A blurred one inside |
| --- | --- | --- |
| Mi MIX 3, Android 10 | 25 ms | **405 ms** |
| Galaxy S23, Android 14 | 9.2 ms | 38.4 ms |

So:

1. Animate `transform` and `opacity`, and the opacity of a plain `View` round the thing, never of the thing that has the shadow.
2. What rises brings its other shadow already drawn, on a view behind it, and fades it in.
3. No blurred shadow inside anything on Android. The main button has one, `inset 0 -4px 8px`: let the gradient do it.
4. Layers that say nothing aren't sent. The web's `raised` lists casts and glows at zero, and here each would be a pass.
5. Three layers for what's pressed, three for a card, two for a row in a long list.
6. [Shadow, `overflow: "hidden"` and `scale` on one view break its children on iOS](https://github.com/react/react-native/issues/54612). The face has the shadow, and a view inside it clips.
7. On Android, a faded group shows its parts through each other. `needsOffscreenAlphaCompositing` on what's fading, while it fades.

**A proposal for `raised`,** to be held next to the web's: the ring as a real border of 1, the light and the inner rim as one `inset 0 1px 0 1px`, the shade below in the gradient, and the two soft drops. Three layers instead of six.

## Colour, light and dark

- React Native reads hex, `rgb`, `hsl` and `hwb`. So the theme works its OKLCH out in JavaScript and hands over hex, with the alpha in the same hex.
- Light and dark come from `useColorScheme` through the provider. `DynamicColorIOS` changes without drawing again but [only exists on iOS](https://reactnative.dev/docs/dynamiccolorios), can't go inside a shadow written as text, and isn't there on the web. `PlatformColor` is missing from React Native for Web 0.21.
- More contrast: iOS says `isDarkerSystemColorsEnabled`, Android `isHighTextContrastEnabled`. Either one puts lines and quiet ink a step up, as `prefers-contrast` does.

## Letters

- **Three files, three names.** `@expo-google-fonts/geist` has Geist as one file for each weight, 90 kB each: `Geist_400Regular`, `Geist_500Medium`, `Geist_600SemiBold`. Never a `fontWeight` beside one of those: Android makes a new face of that weight out of it, thickened if the file isn't that heavy.
- Built into the app with [`expo-font`'s plugin](https://docs.expo.dev/develop/user-interface/fonts/) they're there at the first frame. `useFonts` is for Expo Go and the web.
- One variable file works since SDK 58, but on iOS only at the weights it has names for.
- `fontVariant: ["tabular-nums"]` works on all three.
- On Android `includeFontPadding: false`, or words sit low in a button.

**Twice the size.** `fontSize` and `lineHeight` grow together, up to twice on Android and [three and a half times](https://github.com/react/react-native/blob/v0.89.1/packages/react-native/React/CoreModules/RCTAccessibilityManager.mm) on iOS. So nothing that holds words has a `height`, only a `minHeight`. Body text has no ceiling. Where the shape is fixed (a tab bar, a badge, a digit in a `Ticker`) use `maxFontSizeMultiplier={1.5}`, and on iOS give the bar's places `accessibilityShowsLargeContentViewer`. A row of two becomes a column past 1.5: ask `useWindowDimensions().fontScale`.

## Moving

### The springs

Bisel's spring is `response` and `damping`. Reanimated's `withSpring` solves the same sum, so nothing has to be judged by eye. Worked out side by side over 300 pixels, the two are never more than 9 apart, and that's only because Bisel's is added up in steps of a 240th:

```ts
const spring = ({ response = 0.32, damping = 1, velocity = 0 } = {}) => {
  "worklet";
  const pull = (2 * Math.PI) / response;
  return { mass: 1, stiffness: pull ** 2, damping: 2 * damping * pull, velocity, energyThreshold: 1e-6, reduceMotion: ReduceMotion.System };
};
```

Don't use its `duration`: that's [perceived time, and it runs half as long again](https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring/). At its own threshold it also runs on unseen: a response of 0.32 ends after 630 ms, and with `1e-6` after 488. Bisel's own ends after about 440 over 300 pixels.

The curves in `tokens.css`, fitted to that spring (the largest gap is in the last column):

| Curve | Damping | Response, as part of its time | For 300 ms | For 440 ms | Gap |
| --- | --- | --- | --- | --- | --- |
| Settled | 1 | 0.683 | 0.205 | 0.30 | 0.002 |
| Lively | 0.6 | 0.598 | 0.31 at 520 ms | 0.43 at 720 ms | 0.002 |
| Hair | 0.8 | 0.698 | 0.36 at 520 ms | 0.50 at 720 ms | 0.002 |
| Fluid | not a spring | | | | 0.04 |

Fluid sets off gently, and no spring let go does. Give it to `withTiming`, or keep it as a `linear()`.

**One thing Reanimated does otherwise.** A speed that points away from the target [is set to nothing](https://github.com/software-mansion/react-native-reanimated/blob/main/packages/react-native-reanimated/src/animation/spring/spring.ts). Bisel's keeps it: a card thrown outwards and called back goes on a little and then turns. For `Deck`, `SlideTo`, `Lever` and the sheet that's the whole feel, so they need a small spring of our own, made with `defineAnimation`. Everything else takes `withSpring`.

`project`, `rubberband`, `unrubberband`, `snap`, `detent` and `swell` are plain sums. They can be copied with `"worklet"` as their first line.

### CSS or worklets

| | Take |
| --- | --- |
| A press | Gesture Handler's `Touchable`. Next section |
| A state that changed: on, open, chosen | [Reanimated's CSS transitions](https://docs.swmansion.com/react-native-reanimated/docs/css-transitions/overview/). They take `linear(0, [0.079, "5%"], … 1)`, the numbers of `tokens.css` as they are. Seen on the web |
| Turning for as long as something waits: a spinner | A CSS animation |
| Whatever follows a hand, or was thrown by one | Shared values, `useAnimatedStyle`, the spring |
| A list in a new order, a thing that comes or goes | `LinearTransition`, `entering`, `exiting` |

CSS transitions and `:active` **don't ask for less motion**, there's nothing in their source that does. `withSpring`, `withTiming` and `Touchable` do. So whatever uses CSS asks our own hook first.

On iOS a transition with a `linear()` in it stays on Reanimated's loop, even with the experimental flag that hands them to the system. That's fine for a few at once. Reanimated's own ceiling is [about 100 things moving on a cheap Android, 500 on iOS](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/).

### A press, in the frame it happens

`Pressable`'s `onPressIn` [is JavaScript](https://github.com/react/react-native/blob/v0.89.1/packages/react-native/Libraries/Pressability/Pressability.js). The animation it starts is on the UI thread, but it starts when JavaScript has time. A busy app presses late. Two ways don't wait:

| | `Touchable`, Gesture Handler 3 | `":active"`, Reanimated 4.5 |
| --- | --- | --- |
| Who moves it | [The system](https://swmansion.com/blog/react-native-gesture-handler-s-touchable-the-button-we-wish-we-had-sooner/): Core Animation, ObjectAnimator | [Reanimated, on the UI thread](https://docs.swmansion.com/react-native-reanimated/docs/css-transitions/pseudo-selectors/) |
| What changes | `activeScale`, `activeOpacity`, and a colour laid over: `underlayColor`, `activeUnderlayOpacity` | Any style |
| The curve | Its own, in and out | Ours |
| Less motion | Yes | No |
| In something that scrolls | Waits to see if it's a scroll, and a quick tap still shows | Sinks at the first touch |

**Take `Touchable` for everything that's pressed.** The colour laid over is a layer of its own, so the shadows aren't made again. Hand it `accessible` and a `role`: on a phone it has neither.

On the web, seen: `:active` moves in the first frame, `Touchable` at about 40 ms, and `Pressable` waits 50 ms and more unless it has `delayPressIn={0}`.

## Hands

Gesture Handler 3 has [hooks](https://swmansion.com/blog/introducing-gesture-handler-3-0-hook-based-api-deeper-reanimated-integration-more-9185b0c8e305/): `usePanGesture`, `useTapGesture`, `useLongPressGesture`, `usePinchGesture`, `useNativeGesture`, and `useSimultaneousGestures`, `useExclusiveGestures`, `useCompetingGestures` to put them together. Callbacks are `onBegin`, `onActivate`, `onUpdate`, `onDeactivate`, `onFinalize`, on the UI thread by themselves. `onDeactivate` has the speed, in points a second, and `canceled`.

- **A phone scrolls up and down, so what we drag has to say which way it goes.** Sideways: `activeOffsetX: [-10, 10]`, `failOffsetY: [-10, 10]`. A dial or a lever takes the finger at once, `minDistance: 0`, and [blocks the list it's in](https://docs.swmansion.com/react-native-gesture-handler/docs/guides/gestures-and-scrollview/) with `block`.
- `GestureHandlerRootView` goes round the app, [and again inside every `Modal`](https://docs.swmansion.com/react-native-gesture-handler/docs/core-components/root-view/): a modal is a tree of its own.
- Never read a shared value in a render or an effect. It stops JavaScript until the other thread answers.

### Felt, not heard

There's no sound in the first release. `touch(name)` keeps its seven names:

| | iOS | Android | From |
| --- | --- | --- | --- |
| `tick` | `selectionAsync` | `Clock_Tick`, or `Segment_Frequent_Tick` from 14 | |
| `tap` | impact `Light` | `Context_Click` | |
| `press` | impact `Medium` | `Virtual_Key` | |
| `thud` | impact `Heavy` | `Long_Press` | |
| `good` | notification `Success` | `Confirm` | Android 11 |
| `bad` | notification `Error` | `Reject` | Android 11 |
| `warn` | notification `Warning` | `Long_Press` | |

- On Android call [`performAndroidHapticsAsync`](https://docs.expo.dev/versions/latest/sdk/haptics/). The others there run the motor by hand, and Expo advises against them.
- It's quiet with low power, with the camera open, while dictating. It's never the only answer.
- The app hands it over: `<BiselProvider touch={…}>`, with a ready one in the docs for `expo-haptics`. A package that brings Expo along can't be used without it.
- `expo-haptics` is called from JavaScript, so a notch passed in a worklet goes through `scheduleOnRN`. Should that be felt late, [`react-native-pulsar`](https://github.com/software-mansion/pulsar) can be called from the worklet itself.
- On an older Android a name it doesn't know has to be caught by us, and answered with the nearest one it does.
- One tick a notch, never more than one every 24 ms, as on the web.

## What someone asked their phone for

| | iOS | Android | On the web |
| --- | --- | --- | --- |
| Less motion | `isReduceMotionEnabled` | The same | The same |
| Less transparency | `isReduceTransparencyEnabled` | Always no | The function isn't there: ask first |
| Bold text | `isBoldTextEnabled`, and our letters have to change themselves: 400 to 500, 500 to 600, 600 to 700 | React Native thickens them by itself, from Android 12. The question always answers no | Not there |
| Larger text | `fontScale` | `fontScale` | Always 1 |
| Fades instead of slides | `prefersCrossFadeTransitions` | Always no | Not there |
| Edges round what's pressed | `isShowBordersEnabled`, from 0.89. Ghost buttons get a ring | Always no | Not there |

All of them are promises with an event for when they change, so one hook, `usePrefers()`, reads them once for the whole app. Not Reanimated's `useReducedMotion`: it [only knows how it was when the app started](https://docs.swmansion.com/react-native-reanimated/docs/device/useReducedMotion).

## The keyboard

- An app is drawn edge to edge now, so Android [no longer makes room](https://docs.expo.dev/guides/keyboard-handling/). `KeyboardAvoidingView behavior="padding"` on both.
- `react-native-keyboard-controller` follows it frame by frame. Reanimated's own `useAnimatedKeyboard` is deprecated and points there. It's the app's choice, and it isn't in Expo Go.
- Our part: a sheet with a field in it stands on the keyboard, and `Input` passes its ref on so that "next" goes to the next.

## Menus, sheets and dialogs

| | What the platform has | What we do |
| --- | --- | --- |
| Menu | [`@expo/ui`'s `MenuView`](https://docs.expo.dev/versions/latest/sdk/ui/drop-in-replacements/menu/): the system's, on both. On the web its actions don't fire. `Link.Menu` in expo-router, on iOS | A `Menu` of our own that comes up as a sheet. A menu on a long press is the system's |
| Sheet | [`presentation: "formSheet"`](https://docs.expo.dev/router/advanced/modals/): the system's, for a screen. Three heights at most on Android. `BottomSheet` in `@expo/ui` | A `Sheet` of our own in a `Modal`, for what isn't a screen. Tell people about the other for what is |
| Dialog | `Alert` | A `Dialog` of our own in a transparent `Modal` |
| Tabs | [`expo-router/native-tabs`](https://docs.expo.dev/router/advanced/native-tabs/): the system's, Liquid Glass and all. Five at most on Android | `TabBar`, handed to `Tabs` as its `tabBar`, or built on the headless ones of `expo-router/ui` |

`zeego` asks for `@react-native-menu/menu` 1.2.2 and hasn't been published since March 2025. Leave it.

`Modal` closes with Android's back button only through `onRequestClose`. It covers everything, toasts too: on iOS those go in `FullWindowOverlay` from `react-native-screens`, or in the modal.

## Saying it

- **Use the `aria-` names.** iOS, Android and the web read `aria-label`, `aria-checked`, `aria-selected`, `aria-expanded`, `aria-disabled`, `aria-busy`, `aria-valuenow`, `aria-valuetext`. Seen: the web **drops** `accessibilityState` and `accessibilityValue` whole.
- **Something with a value is `accessibilityRole="adjustable"`,** not `role="slider"`, for as long as 0.88 is supported: `role` wins, and on iOS it says nothing there. On the web it still becomes a `slider`, seen. It needs `accessibilityActions` of `increment` and `decrement`. Values are whole numbers, so the real one goes in `aria-valuetext`.
- **What a drag does, an action does too.** `accessibilityActions` takes any name with a label: "Delete" on a swiped row, "Throw it left" on a deck.
- **Something new.** `aria-live` works on Android and on the web and does nothing on iOS. There it's `AccessibilityInfo.announceForAccessibility`, which does nothing on the web. One helper, `say(text)`, does both.
- A dialog has `aria-modal`, and `onAccessibilityEscape` closes it.
- A held button can't be held with a screen reader on: a double tap asks "Sure?" instead.
- 44 points for a finger, by `minHeight` or `hitSlop`.

## Pictures from the web

A picture made with React Native for Web is honest about the layout, the colours, the letters, the shadows and the gradients. It isn't about:

- `borderCurve`, `elevation`, a ripple and the system's letters: not there.
- Haptics, the tilt of the phone, the keyboard and the safe areas: not there.
- Shadows under Android 10, blur under Android 12 and on iOS: the web has them and the phone doesn't.
- `isScreenReaderEnabled`: always yes, so don't draw anything differently by it.
- `Alert.alert`: does nothing.
- Speed. It says nothing about a phone's.

So a picture in the docs says it's the web's, until there's one from a phone.

## The catalogue, under a thumb

All 107 entries: 41 now, 39 later, 27 never. What changes for all of them:

- **No hover.** What a pointer finds out is in view, or one tap away.
- **From below.** What opened beside its button comes up as a sheet.
- **Felt, not heard,** and only at a notch, an end or a decision.
- **Fewer ways in.** No keyboard list. The arrows become `increment` and `decrement`.
- **A list is a `FlatList`**, so what's in a row draws two shadows at most and holds no frame loop.

### Now

| Entry | Starts from | What's different here |
| --- | --- | --- |
| `button` | `Touchable`, `activeScale` .96 | `Button`, `IconButton`, `ToggleButton`. An icon has an `aria-label`, since nobody can point at it. Links are the router's |
| `hold-button` | `useLongPressGesture`, 1200 ms | Fills by `transform`. Ticks at each quarter, a thud when it's done. A double tap asks first |
| `power-button` | `Touchable`, a ring in SVG | No lamp that follows the hand. The ring turns while it works |
| `menu` | `Sheet` | Rows of 48, the destructive one last. `ContextMenu` is the system's |
| `form` | `View` | Only `Field`: label, hint and error, said aloud when it appears. There's no form to send |
| `input` | `TextInput` | 16 points. `Input`, `Textarea`, `SearchInput`. `AmountInput` and `PasswordInput` after. The halo is an `outline` |
| `pin-input` | One `TextInput` over the boxes | `autoComplete="one-time-code"`, so the code fills itself in |
| `select` | `Sheet` of rows | `role="combobox"`. A short row of things in order may be a `WheelPicker` |
| `checkbox` | `Touchable`, `role="checkbox"` | The whole row presses. The tick is drawn along its path |
| `radio-group` | `Touchable`, `role="radio"` | The whole row |
| `switch` | `usePanGesture` with a tap | Drag the thumb across. `Toggle_On` and `Toggle_Off` on Android 14. The system's has no bevel |
| `slider` | `usePanGesture`, sideways | A press anywhere takes it there. A tick at each mark, a tap at the ends. `RangeSlider` and `Fader` after |
| `dial` | `usePanGesture`, at once | The light stays, the mark turns. Further from the middle is finer, in place of Shift |
| `stepper` | Two `Touchable`s | Held, it goes on, faster. The figure is a `Ticker` |
| `wheel-picker` | `Animated.ScrollView`, `snapToInterval` | The system throws it. A tick for each row that passes the middle |
| `segmented` | `Touchable`s and one thumb | The thumb can be taken along. A tick at each |
| `card` | `View` | `Card` and `Well`. `Facts` after |
| `badge` | `View` and `Text` | `Badge`, `Count`, `Tag`. Letters stop at 1.5 |
| `avatar` | `Image` over initials | The app may hand over `expo-image` |
| `stat` | `Text` | One `aria-label` for the figure, its name and which way it goes |
| `meter` | `View` that slides under a clip, or SVG for the ring | |
| `swipe-row` | `usePanGesture`, sideways, blocks the list | It was made for this. All it does is in `accessibilityActions` too, instead of a menu button |
| `disclosure` | `Touchable` and `Reveal` | `aria-expanded` on the button |
| `gauge` | SVG for the scale, a `View` for the needle | The needle only turns: `transformOrigin` and `rotate` |
| `guard` | `usePanGesture` upwards, or a tap | `perspective` and `rotateX`. A tap when it lifts, a thud when it's thrown |
| `lever` | `usePanGesture`, at once | `detent()` pulls it into the notch, a tick at each, a thud at the gate. `PullCord` after |
| `slide-to` | `usePanGesture`, sideways | A throw counts, by `project`. Lying in something that scrolls sideways, it wins |
| `notice` | `View`, `role="alert"` | |
| `toast` | A host at the root | From above the tab bar, thrown down to be rid of it. On Android it stays as long as `getRecommendedTimeoutMillis` says |
| `progress` | `View`, CSS animation | `Progress`, `Spinner`, `Skeleton`. With less motion they fade instead of moving |
| `vessel` | SVG waves under a clip | **The phone is what tilts it**: `useAnimatedSensor`. The web's canvas isn't needed, two waves that slide and turn are enough. Stops when it's still |
| `empty-state` | `View` | |
| `surface` | `View` | Solid, metal and paper are gradients. Frosted and glass need the app's pane |
| `tilt` | `usePanGesture`, or `useAnimatedSensor` | The hand on it leans it, or the phone does. No hover to start it. One to a screen |
| `deck` | `usePanGesture` | Three cards drawn, never the pile. A tick where it would be thrown. Our own spring |
| `ticker` | A column of digits under a clip | The number is the `aria-label`, the digits are hidden. Its height is asked for again when `fontScale` changes |
| `reveal` | `useAnimatedStyle` on a height that was measured | `Reveal` only. `Swap` and `AutoSize` after |
| `dialog` | `Modal`, transparent | `Dialog` and `ConfirmDialog`. The back button closes it. In the middle, not from below: it's a question |
| `panel` | `Modal`, `usePanGesture` with `useNativeGesture` | It's called `Sheet`. Comes down by whatever the finger's on, once there's nothing above to scroll to |
| `tabs` | `Touchable`s in a sideways `ScrollView` | Scrolls to the one that's chosen. `role="tablist"` |
| `tab-bar` | `Touchable`s and `usePanGesture` over all | What shows where you are travels, and a finger takes it along. Stands on the home indicator |

That's about fifty exports. In this order, because each needs the last:

1. `touch`, `usePrefers`, `say`, the springs, `Surface`, `Card`, `Well`, `Button`, `IconButton`, `ToggleButton`
2. `Field`, `Input`, `Switch`, `Checkbox`, `RadioGroup`, `Segmented`, `Slider`, `NumberStepper`, `Ticker`, `PinInput`
3. `Sheet`, `Dialog`, `Menu`, `Select`, `WheelPicker`, `Toaster`, `Reveal`, `Disclosure`
4. `Badge`, `Avatar`, `Stat`, `Meter`, `Notice`, `Progress`, `EmptyState`, `SwipeRow`, `Tabs`, `TabBar`
5. `Dial`, `Lever`, `GuardedSwitch`, `SlideTo`, `HoldButton`, `PowerButton`, `Gauge`, `Vessel`, `Deck`, `Tilt`

One thing a phone needs and the catalogue hasn't got: a **`Row`** for a list, with something before, two lines, and something after. Half of any app is that.

### Later

| Entry | Why not yet, and where it starts |
| --- | --- |
| `sortable-list` | The first of these. Held to be picked up, `LinearTransition` for the others, and it scrolls by itself at the edges, which is the hard part |
| `date-input`, `date-range` | The system has a picker, in `@expo/ui`. Ours is a month in a sheet |
| `filter-bar` | A row that scrolls sideways, and a sheet for each |
| `rating` | Small. A finger drawn across it, a tick at each star |
| `steps`, `activity` | Plain views. Nothing in the way but time |
| `action-bar`, `floating-bar` | Wait for the toaster and the tab bar to share the bottom of the screen |
| `chart`, `line-chart` | In SVG. A finger along it reads it, a tick at each point. `Sparkline` first |
| `flip` | Two faces and `rotateY`. [Hidden faces have an open bug on iOS](https://github.com/react/react-native/issues/58980) |
| `dock` | Swells under a thumb that slides along it, which is a joy, but `TabBar` does its work first |
| `rail` | For a tablet |
| `island` | Shapes that run together need SVG filters or Skia. What's outside the app is a Live Activity's |
| `level`, `readout`, `countdown`, `combo` | Views and SVG. They're for apps that have something to show on them |
| `feel-settings` | With only touch to set, one `Switch` does |
| `carousel` | `FlatList` with `snapToInterval` is most of it |
| `compare` | A clip and `usePanGesture` |
| `lightbox` | Pinch, pan and a picture that grows out of its place, all interruptible. Big |
| `hand`, `cover-flow`, `scene`, `radial-menu` | After `Deck` and `Tilt` have shown how the springs feel. `scene` follows the phone |
| `tag-picker`, `color-picker`, `toolbar` | A sheet with a search, a square with a finger on it, a row over the keyboard |
| `board` | One column at a time on a phone. That's another design |
| `event-calendar`, `tree` | A list, and pages that push. Rethink, don't port |
| `veil`, `aura` | Need `filter: blur` on iOS: with 0.90 |
| `lit`, `backdrop`, `lit-text` | Need a lamp, a shader, words cut out of a picture: that's Skia, a big thing to ask of an app. Its own package if at all |
| `decode` | Quick, but it draws text again each frame |

### Never, the platform has it

| Entry | What to use |
| --- | --- |
| `app-shell`, `page-header`, `nav-bar`, `nav-menu` | The navigator: `Stack`, `Stack.Toolbar`, `NativeTabs`, `Drawer` |
| `splitter` | `SplitView` in expo-router, on iPad |
| `contents` | A website's |
| `command-palette`, `kbd` | There's no keyboard. The search field in the header |
| `tooltip` | Nobody hovers. Say it in view, or a tap opens a sheet |
| `popover` | `Sheet` |
| `table` | A list of rows. Numbers to compare, on their side, are the web's |
| `file-upload` | `expo-document-picker` and `expo-image-picker`: nothing's dropped on a phone |
| `rearrange` | `LinearTransition` in Reanimated |
| `time-chart`, `price-chart`, `sankey`, `treemap`, `flame`, `heatmap`, `atlas`, `web`, `overlaps`, `spans`, `scatter`, `horizon`, `crossfilter`, `distribution` | Bisel's own from the web, in a [DOM component](https://docs.expo.dev/guides/dom-components/): `"use dom"` at the top, and it runs in a web view. They're canvas, thousands of marks and a precise pointer. Drawing them twice would be a second library |

## To check on a phone

Nobody has yet. In this order, on a real iPhone and a cheap Android:

1. `raised` with six layers and with three, forty of them in a list, at 120 frames a second.
2. `Touchable` against `:active` while JavaScript is kept busy.
3. A card thrown and called back, with `withSpring` and with a spring of our own.
4. A tick for each notch of a `Dial`, from `expo-haptics` and from Pulsar.
5. Every screen with the text at 200%, bold, and with VoiceOver and TalkBack on.
6. `Vessel` and `Tilt` from the phone's own movement, and what that takes from the battery.
