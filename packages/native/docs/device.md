# On a phone

How to see the gallery on an Android, and what was found the first time anyone did, on 29 December 2026.

## Open it

Expo Go is enough. It comes with the very versions Expo 58 asks for, and those are the ones in `example/package.json`, so there's nothing to build, and no Android Studio, Gradle or JDK. That stays so for as long as the gallery uses nothing that isn't in Expo Go.

You need the platform tools, and an emulator that's on or a phone with USB debugging.

```sh
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$ANDROID_HOME/platform-tools:$PATH
adb devices                                   # one line that ends in "device"

# Once: Expo Go for SDK 58. The one in the Play Store is for the latest SDK only.
curl -fLo /tmp/expo-go-58.apk https://github.com/expo/expo-go-releases/releases/download/Expo-Go-58.0.7/Expo-Go-58.0.7.apk
adb install -r -g /tmp/expo-go-58.apk

# The gallery. EXPO_OFFLINE keeps it from asking anyone to sign in.
cd packages/native && npm install
cd example && EXPO_OFFLINE=1 npx expo start --go --port 8081
```

And in another terminal:

```sh
adb reverse tcp:8081 tcp:8081                 # so that the phone finds Metro at its own address, by cable too
adb shell am start -a android.intent.action.VIEW -d '"exp://127.0.0.1:8081/--/?demo=button&scheme=dark"' host.exp.exponent
```

- **The address** takes all that the web's does: `?demo=sheet&scheme=dark&locale=es&dir=rtl&text=2&still&detail=full`. Keep both pairs of quotes, or the phone's shell stops at the first `&`. Opened again with another address it goes there without starting over.
- **The first time** Expo Go shows its own menu over the app. Press Continue, and in the same menu turn off *Tools button*, which otherwise lies over the gallery's own. Turn *Fast Refresh* off as well while others are at work on the same files.
- **What it says:** `adb logcat -v brief | grep -E 'ReactNative|AndroidRuntime'`.
- **Without the slowness of a development build:** `npx expo start --go --no-dev --minify --port 8082`, `adb reverse tcp:8082 tcp:8082`, and `8082` in the address. Measure on this one only.
- **How the phone is set:** `adb shell settings put system font_scale 2.0`, `adb shell cmd uimode night yes`, `adb shell settings put global animator_duration_scale 0` (that's how an Android says less motion). Put them back after: `1.0`, `no`, `1`.

An app of your own needs a build of its own: `npx expo run:android`. That does take a JDK, 17 or 21.

## What only a phone showed

Tests and a browser had passed all of these. In the order they were found, and all on an emulator with Android 16.

| What | Why | What was done |
| --- | --- | --- |
| A Sheet didn't open. A line one point tall stood at the foot of the screen, and the app under it was covered | It wrote its heights to a shared value and read them in the next line. In a browser they're there. On a phone the write is still on its way to the other thread, so it read what was there before | `sheet.tsx` keeps its heights in a ref as well, and reads those |
| Pulled down by its list, a full Sheet stayed where it was. By its title it came | A pan counts `translationX` and `translationY` from where it was *sure*, so in `onActivate` they're 0 and say nothing about the way it went. A test can hand it any figure | Where the finger came down is kept in `onBegin`. The Slider had the same, and took its thumb from five points further on |
| Every button with only an icon had no name for a screen reader, and no Switch said whether it was on | React Native's View turns the `aria-` names into those a phone knows. Gesture Handler's Touchable and react-native-svg's Svg aren't one, and pass them on to nobody. `getByRole` in a test reads both, so no test saw it | `spoken()` in `src/lib/spoken.ts`, in Press, the icons and Stage. `tests/spoken.test.tsx` looks at what's sent |
| What's off showed its parts through each other: the track through the thumb of a Switch or a Slider | An Android fades each thing in a faded view by itself | `needsOffscreenAlphaCompositing` while it's off, in Press for all that's pressed, and in the Slider |
| A PinInput wrote its code a second time, small and black, over its first box | A colour that's wholly clear counts as none on an Android, and none is black | `#00000001` there. No opacity would do it too, and then TalkBack would pass it by |
| A NumberStepper in a Row took all of it, and its name stood in a column one letter wide, 400 points tall | On a phone a row with something in it that grows takes all the room it's offered, whatever its `alignSelf` says | The figure is laid over the room for it, and nothing in there grows |
