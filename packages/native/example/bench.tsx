import { StyleSheet, View } from "react-native";

import { Button } from "@bisel/native";

/** Forty raised buttons and nothing else, to be scrolled while someone counts frames: `?demo=bench`, and `&detail=full` for all six shadows. It isn't in the list. docs/device.md says how. */
export function Bench() {
  return (
    <View style={styles.rows}>
      {Array.from({ length: 40 }, (_, index) => <Button key={index} style={styles.half}>{`Seat ${index + 1}`}</Button>)}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  half: { flexGrow: 1, flexBasis: "40%", minHeight: 88 },
});
