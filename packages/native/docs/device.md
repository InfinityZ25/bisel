# On a phone

What was found the first time the gallery ran on an Android, on 29 December 2026, and how to go on from there. It was an emulator: Android 16 (API 36), x86_64, 1080 by 2400 at 420 dpi, so a point is 2.625 pixels, drawn by the processor. **Nothing has been seen on an iPhone, nor on a phone one can hold.**

It was broken off half-way: the machine was needed for something else. What's written as *seen* was seen on that emulator. The rest says that it wasn't.

## Open it

Expo Go is enough, and there's no build of our own. Expo Go 58.0.7 has the very versions in `example/package.json` (React Native 0.88.2, Reanimated 4.7.1, Worklets 0.13.3, Gesture Handler 3.3.0, svg 15.16.0, safe-area-context 5.11.1), so neither Gradle nor a JDK was needed. That stays so for as long as the gallery uses nothing that isn't in Expo Go.

This was run, and it works:

```sh
export ANDROID_HOME=$HOME/Android/Sdk
A=$ANDROID_HOME/platform-tools/adb
$A devices                                    # one line that ends in "device"

# Once: Expo Go for SDK 58, 224 MB
curl -fLo expo-go-58.apk https://github.com/expo/expo-go-releases/releases/download/Expo-Go-58.0.7/Expo-Go-58.0.7.apk
$A install -r -g expo-go-58.apk

# Metro, on 8081. EXPO_OFFLINE keeps it from asking anyone to sign in.
cd packages/native/example
EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 node ../node_modules/expo/bin/cli start --go --port 8081 --max-workers 2

# In another terminal: so that the phone finds Metro at its own address
$A reverse tcp:8081 tcp:8081
```

The app is `host.exp.exponent`, and the address `exp://127.0.0.1:8081/--/?demo=sheet&scheme=light`. It takes what the web's does: `demo`, `scheme`, `locale`, `dir`, `text`, `still`, `detail`. Sent again with another `demo` it goes there without starting over. The first bundle takes from half a minute to a minute.

- **The first time** Expo Go lays its own menu over the app. Press Continue, and in that menu turn off *Tools button*, which lies over the gallery's own, and *Fast Refresh*, if others are at work on the same files.
- **A new `metro.config.js`, or a package with a new name,** is only read when Metro starts. Start it again with `--clear`.
- **After the emulator restarts** `reverse` has to be said again. Expo Go stays.
- **What it says:** `$A logcat -v brief | grep -E 'ReactNative|AndroidRuntime'`.

### Driving it

It was driven with T3 Code's `device_open` (`hostId` "local", `deviceId` "bisel"), which boots the emulator and gives an `agent-device` command of its own. `AD` is that command:

```sh
$AD open host.exp.exponent "exp://127.0.0.1:8081/--/?demo=sheet&scheme=light" --relaunch --no-snapshot   # the newest bundle
$AD open host.exp.exponent "exp://127.0.0.1:8081/--/?demo=dialog" --no-snapshot                          # to another demo
$AD press 'id="open-half"'                    # a testID. Or label="Close"
$AD gesture pan 540 1900 0 -900 400           # from x y, by dx dy, in ms. Pixels, not points
$AD back --system                             # Android's back
$AD screenshot out.png
$AD snapshot --raw --json                     # all a screen reader is told: name, role, checked, off, and where
```

- **It brings a keyboard of its own that can't be seen,** so nothing is ever covered. For the real one: `$A shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME` and `$A shell settings put secure show_ime_with_hard_keyboard 1`. Both are still set so on the emulator `bisel`: the second was 0, and the first was the driver's. They weren't put back.
- `uiautomator dump` doesn't work beside it. There's only room for one of the two.
- Wait until the screen is there before pressing a place on it. A press that comes too soon lands on whatever is.
- The emulator alone took about 3.5 GB. Two Metros and the emulator were open here when the machine ran out of memory, with much else besides. One Metro is enough.

### Not tried

Written down for whoever goes on, and never run here:

- `adb shell am start -a android.intent.action.VIEW -d '"exp://127.0.0.1:8081/--/?demo=button&scheme=dark"' host.exp.exponent`, to open an address without agent-device. Both pairs of quotes, or the phone's shell stops at the first `&`.
- **On a Mac.** The emulator there needs an `arm64-v8a` image. For an iPhone's simulator Expo lists an Expo Go 58.0.9; `npx expo start --go` and then `i` should fetch it.
- **To measure:** the same start with `--no-dev --minify`. A development build says nothing about speed.
- **How the phone is set:** `adb shell settings put system font_scale 2.0` for the letters, `settings put global animator_duration_scale 0` for less motion. agent-device has `settings text-size` and `settings animations` for the same.
- `npx expo run:android`, a build of one's own. The machine only had JDK 25, which nobody tried it with.

## What only a phone showed

Tests or a browser had passed all of these. Each is worth a look for in every new component.

| What | Why | What was done | Seen mended? |
| --- | --- | --- | --- |
| **A Sheet didn't open.** One point of it stood at the foot of the screen, over an app that couldn't be pressed | It wrote its heights to a shared value and read them in the next line. On a phone the write is still on its way to the other thread, so it read what was there before | `sheet.tsx` keeps its heights in a ref as well, and reads those | Yes: opens, half and full, and Back closes it |
| **A full Sheet didn't come down by its list,** only by its title | A pan counts `translationX` and `translationY` from where it was *sure*, so in `onActivate` they're 0, on all three platforms. A test can hand it any figure | `sheet.tsx` keeps where the finger came down, in `onBegin`. `slider.tsx` had a mild form of it, and took its thumb from five points further on | Sheet, yes: down by its list, kept up while the list is scrolled, thrown away. **Slider, no**: its tests pass, and nobody dragged it on the phone |
| **A button with only an icon had no name, and a Switch didn't say whether it was on,** for a screen reader | React Native's View turns the `aria-` names into those a phone knows. Gesture Handler's Touchable and react-native-svg's Svg aren't one. `getByRole` in a test reads both | `spoken()` in `src/lib/spoken.ts`, used by Press, the icons and Stage. `tests/spoken.test.tsx` looks at what's sent | Yes for the buttons and the Switch, in the phone's own tree. The icons and Stage in the test only. Nobody listened with TalkBack |
| **The track showed through the thumb** of a Switch or a Slider that's off | An Android fades each thing in a faded view by itself | `needsOffscreenAlphaCompositing` while it's off: in Press for all that's pressed, and in the Slider | The Slider, yes. The Switch wasn't looked at again |
| **A PinInput wrote its code twice,** the second time small and black over its first box | A colour that's wholly clear counts as none on an Android, and none is black | `#00000001` in `pin-input.tsx`. No opacity would hide it from TalkBack too | Yes. Typing in it wasn't tried |
| **A NumberStepper in a Row took all of it,** and the row was 400 points tall | A row with something in it that grows takes all the room it's offered on a phone, whatever its `alignSelf` says | The figure is laid over the room for it in `number-stepper.tsx`, and nothing there grows | Yes, in a Row and by itself. Dragging and typing weren't tried |
| **The keyboard was measured 24 points short** | An Android leaves out the bar at the foot of the screen, which the keyboard covers too | `useKeyboard` in `src/lib/keyboard.ts` adds it | Sheet, yes: it ends at the keyboard's edge to the pixel. **Dialog and Toast, no** |
| **A Dialog whose field has `autoFocus` got no keyboard.** The field had the focus | It's asked for once, as the field is drawn. The modal's window isn't given the focus until about an eighth of a second later, and the system says `Ignoring showSoftInput()` | `useAutoFocus` and `useReady` in `src/lib/layer.tsx`, used by Input and PinInput. It waits until the app says it lost the focus (`AppState` "blur"), or 400 ms | **No.** See below |

### Left as it is

- **The Dialog's keyboard is the one to start with.** A first try, on the modal's `onShow`, was seen to fail: too early. What's in the file now is the second. The run that was to show it never got as far as the demo, just as the emulator was being turned off, and whether that was the reason isn't known. Open `?demo=dialog`, press *Rename the boat*, and the keyboard should come. If it doesn't, the 40 and the 400 ms in `useReady` are the place to look.
- **A disabled card of a RadioGroup had lost its edge.** Drawn as one thing it's cut off at its box, and a card's outline is a shadow outside of it. Not mended. Its author has been in that file since, so look first. Press does the same now for all that's off, so whatever is off loses a shadow outside its box.
- **`Unsupported type for radius property: Null`** fills logcat, many lines for each button. It's Gesture Handler telling Android of corners nobody gave it. It does no harm that was seen, and it can't be mended from here.
- `Can't cancel already finished gesture` and `event of type topBlur will be dropped` come now and then, as a sheet or a dialog goes. Nothing was seen to follow from them.

## Unchecked

The last edits, made as the work was stopped. All are whole.

- **`src/lib/layer.tsx`**, `useReady`: only the types were checked, once. No test was run since, and it wasn't seen on the phone.
- **`src/components/input.tsx`, `pin-input.tsx`**, `autoFocus` through `useAutoFocus`: the tests of Sheet, Field, PinInput and Select passed with the first try of it, not with what's there now.
- **`src/lib/keyboard.ts`**: seen in a Sheet. No test covers it.
- **`example/bench.tsx`** and its line in `app.tsx`, forty raised buttons at `?demo=bench` and `&detail=full`: the types only. It was never opened.
- In the last run of the types there were two errors, in `press.tsx` and `spring.ts`, and two tests of Menu failed in the same lines of `press.tsx`. Someone else was in the middle of those. `npm run check` hasn't been run as a whole since any of this.
- Only `spoken()` has a test of its own. That a Sheet opens, which way it's pulled, and the keyboard have none that would have caught them.

## What works

Seen at rest beside the pictures of `npm run shoot`, and as good as the same: Depth, Text, Glide and the rest of Motion, Button, Switch, Segmented, Slider, Field, Form, Checkbox, RadioGroup's list, Row, Menu, Select, Card, and the pages of Sheet and Dialog. The three-shadow edge, the light along the top, the soft drops, the gradients and Geist all arrive. Not every one was looked at in both light and dark. Nobody compared them with `figma/reference`.

Seen moving: a Sheet, as above. Back closes a Sheet or a Dialog first, and pressed again goes from the demo to the list.

## Still to do

1. The Dialog's keyboard, and then the Slider and the Switch under a finger.
2. **The demos never looked at:** Avatar, Badge, Notice, EmptyState, HoldButton, PowerButton, WheelPicker, SlideTo, SwipeRow, Looks, Stat, Meter, Progress, Ticker, Toast, Dial, Lever, Guard, Gauge, Level, Vessel, Reveal, Surface, Tilt, Disclosure, and whatever has come since. Of those that were, only what's named above was pressed or dragged.
3. **Gestures:** whether they follow and keep their speed, and whether a list still scrolls with a Slider or a Dial in it. Not tried at all.
4. **Letters at 200%,** less motion, Spanish, right to left: not tried on the phone.
5. **Measuring: nothing was.** Neither three shadows against six, nor frames while a Slider, a Sheet or a Deck is dragged. The page for the first is there. `adb shell dumpsys gfxinfo host.exp.exponent` is what was meant to count them.
6. The first two habits, in what has been written since. A search on 29 December, before the last dozen components came, found them in Sheet and Slider only.

An emulator can't tell what a haptic feels like, how fast it is on a phone, or how it is under a thumb. An iPhone hasn't been looked at in any way.
