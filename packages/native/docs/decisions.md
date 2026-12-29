> **Decided by the lead, 29 December 2026. Read this first; it wins over what's below.**
>
> 1. `react-native-safe-area-context` is a peer dependency. TabBar, Sheet and Toaster use its insets.
> 2. There is a native-only `Row` (and `RowGroup`) for lists: icon or avatar, title, second line, value, chevron or control. Most screens of a phone are made of it.
> 3. Everything pressed is Gesture Handler's `Touchable` (or a gesture on the UI thread), never `Pressable` with a shared value from the JavaScript thread.
> 4. Compare three and six shadow layers for `raised`; ship the fewest that still read as Bisel's edge. An Android emulator is being installed at `~/Android/Sdk` (AVD `bisel`); when `~/Android/Sdk/READY` exists, use it.
> 5. Expo stays out of the package: haptics, blur and fonts are handed in through `BiselProvider`. The example shows how.
