import { StyleSheet, View } from "react-native";

import { Button, Card, Text, useTheme, Well } from "@bisel/native";

import { useBoth } from "../parts";

export function DepthDemo() {
  const t = useBoth();
  const { edges, radius } = useTheme();
  const depths = [
    { name: "well", edge: edges.well, corner: radius.well, says: t("Holds cards", "Guarda tarjetas") },
    { name: "field", edge: edges.field, corner: radius.card, says: t("You type here", "Aquí se escribe") },
    { name: "card", edge: edges.card, corner: radius.card, says: t("One subject", "Un tema") },
    { name: "raised", edge: edges.raised, corner: radius.card, says: t("You press it", "Se pulsa") },
    { name: "primary", edge: edges.primary, corner: radius.card, says: t("The main one", "El principal") },
    { name: "floating", edge: edges.floating, corner: radius.float, says: t("Over the rest", "Sobre lo demás") },
  ] as const;
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Each depth means one thing. Only what's raised can be pressed.", "Cada profundidad significa una cosa. Solo lo que sobresale se puede pulsar.")}</Text>
        <View style={styles.grid}>
          {depths.map(({ name, edge, corner, says }) => (
            <View key={name} style={[styles.sample, edge, { borderRadius: corner }]}>
              <Text weight="medium" tone={name === "primary" ? "onAccent" : "ink"}>{name}</Text>
              <Text size="caption" tone={name === "primary" ? "onAccent" : "ink3"}>{says}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("A well is the corner of its cards and the space between them.", "Un hueco tiene la esquina de sus tarjetas y el espacio entre ellas.")}</Text>
        <Well style={styles.well}>
          <Card title={t("The 07:15 to Low Island", "El de las 07:15 a Isla Baja")} description={t("Heron, from the north pier", "Garza, desde el muelle norte")} actions={<Button size="sm">{t("Open", "Abrir")}</Button>}>
            <Text tone="ink2">{t("Forty seats, nine left. The sea is calm until noon.", "Cuarenta plazas, quedan nueve. El mar está en calma hasta mediodía.")}</Text>
          </Card>
          <Card title={t("The 09:40 to the lighthouse", "El de las 09:40 al faro")} footer={<Text size="small" tone="ink2">{t("Leaves in two hours", "Sale en dos horas")}</Text>}>
            <Text tone="ink2">{t("Curlew. There's a stop at the sandbank if the tide allows.", "Zarapito. Hay parada en el banco de arena si la marea lo permite.")}</Text>
          </Card>
        </Well>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  sample: { flexGrow: 1, flexBasis: 140, minHeight: 84, padding: 14, justifyContent: "flex-end" },
  well: { gap: 10 },
});
