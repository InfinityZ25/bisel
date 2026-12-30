import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Card, Text, useLocale } from "@bisel/native";

/** A demo says everything in both languages, so that it can be looked at in the longer one: `const t = useBoth(); t("Save it", "Guardarlo")`. */
export function useBoth() {
  const spanish = useLocale().startsWith("es");
  return (english: string, other: string) => (spanish ? other : english);
}

/** One thing a component does, on a card, and a line that says what. A demo is a few of these. `column` stacks what's in it, for what's as wide as its place. */
export function Example({ says, column = false, style, children }: { says: string; column?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View style={styles.example}>
      <Text size="small" tone="ink2">{says}</Text>
      <Card>
        <View style={[column ? styles.column : styles.row, style]}>{children}</View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  example: { gap: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  column: { gap: 20 },
});
