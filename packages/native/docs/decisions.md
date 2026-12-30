# Building for phones

- Use the same source tokens as the web components. `npm run tokens -- --check` compares the generated colours with the stylesheet.
- Keep Expo out of the published package. The app supplies fonts and haptics to `BiselProvider`, and can supply native blur to `Surface` through `pane`.
- Read safe areas from `react-native-safe-area-context`. TabBar, Sheet and Toaster need the actual insets of the window they occupy.
- For a list, use `Row` and `RowGroup`. A row can hold an icon, title, detail and a control. Use `SwipeRow` when each row also has actions.
- Use `Press` for controls. Gesture Handler's Touchable gives immediate feedback while JavaScript is busy. Keep drag calculations on the UI thread.
- Export a worklet as a `const` with a function expression. The CommonJS build hoists exports of function declarations, then the app's Worklets transform replaces the declarations with assignments. A consumer would receive `undefined`. The packed tests run the same transform on the installed package.
- A phone gets `detail="few"` by default. Compare the cost of the two shadow settings with the gallery at `?demo=bench` and `?demo=bench&detail=full` in a release build on hardware. The [device notes](device.md) record what has been tried.
