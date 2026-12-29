import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { oklchToHex, Segmented, Slider, Surface, Text, useTheme, type SurfaceProps } from "@bisel/native";

import { useBoth } from "../parts";
import { Harbour } from "../prints";

const casts = ["soft", "crisp", "long", "deep", "tinted", "hard", "neon"] as const;
const levels = [0, 1, 2, 3, 4] as const;

export function SurfaceDemo() {
  const t = useBoth();
  const { scheme } = useTheme();
  const [height, setHeight] = useState(2);
  const [finish, setFinish] = useState<"brushed" | "polished">("brushed");
  const materials = [
    { material: "solid", name: t("Solid", "Sólido"), says: t("The ten past seven, on time.", "El de las siete y diez, a su hora.") },
    { material: "frosted", name: t("Frosted", "Esmerilado"), says: t("Milky, and blurs a lot.", "Lechoso, y desenfoca mucho.") },
    { material: "glass", name: t("Glass", "Cristal"), says: t("Clear, and cut at its edge.", "Claro, y tallado en el borde.") },
    { material: "liquid", name: t("Liquid", "Líquido"), says: t("Glass, on a phone.", "En un teléfono, cristal.") },
    { material: "metal", name: t("Metal", "Metal"), says: t("Touch it, and the light goes along.", "Tócalo, y la luz te sigue.") },
    { material: "paper", name: t("Paper", "Papel"), says: t("Torn by hand.", "Rasgado a mano.") },
  ] as const;
  const metals = [
    { name: t("Steel", "Acero") },
    { name: t("Brass", "Latón"), tint: oklchToHex(0.76, 0.13, 85) },
    { name: t("Copper", "Cobre"), tint: oklchToHex(0.7, 0.13, 48) },
    { name: t("Blued steel", "Acero pavonado"), tint: oklchToHex(0.55, 0.09, 255) },
  ];
  /** On a page that's nearly black there's no shadow to see, so by night these lie on something lighter, as on a table under a lamp. */
  const table = scheme === "dark" && { backgroundColor: oklchToHex(0.38, 0.004, 80) };
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("The same words on six things. In a browser what's clear blurs by itself. On a phone it's solid until the app hands it a pane.", "Las mismas palabras sobre seis cosas. En un navegador lo claro desenfoca solo. En un teléfono es sólido hasta que la app le da un cristal.")}</Text>
        <View style={styles.scene}>
          <Harbour />
          {materials.map(({ material, name, says }) => (
            <Surface key={material} testID={material} material={material} height={3} motion={material === "metal"} style={styles.sample}>
              <Text size="title">{name}</Text>
              <Text size="small" tone={material === "metal" || material === "paper" ? "ink" : "ink2"}>{says}</Text>
            </Surface>
          ))}
        </View>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Lying flat, a card, one that's picked up, a menu, a dialog. The higher it is, the longer and softer its shadow.", "Plano, una tarjeta, una levantada, un menú, un diálogo. Cuanto más alto, más larga y suave es su sombra.")}</Text>
        <View style={[styles.table, styles.levels, table]}>
          {levels.map((level) => (
            <Surface key={level} height={level} style={styles.level}>
              <Text size="heading" tabular maxFontSizeMultiplier={1.5}>{level}</Text>
            </Surface>
          ))}
        </View>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("How a shadow falls is one choice for a whole theme. This is one surface that doesn't follow it.", "Cómo cae la sombra se elige para todo un tema. Así se ve una superficie que no lo sigue.")}</Text>
        <View style={[styles.table, styles.casts, table]}>
          {casts.map((cast) => (
            <Surface key={cast} cast={cast} height={height as SurfaceProps["height"]} style={styles.cast}>
              <Text size="small" weight="medium">{cast}</Text>
            </Surface>
          ))}
        </View>
        <Slider aria-label={t("Height", "Altura")} max={4} value={height} onValueChange={setHeight} marks={levels.map((value) => ({ value, label: String(value) }))} />
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Metal with a colour in it. Brushed is dull across and shines along one line. Polished has the room in it.", "Metal con un color dentro. Cepillado brilla en una línea. Pulido lleva la habitación en él.")}</Text>
        <View style={styles.metals}>
          {metals.map(({ name, tint }) => (
            <Surface key={name} material="metal" motion tint={tint} finish={finish} height={2} style={styles.metal}>
              <Text size="small" weight="medium">{name}</Text>
            </Surface>
          ))}
        </View>
        <Segmented label={t("Finish", "Acabado")} value={finish} onValueChange={(next) => setFinish(next as typeof finish)} options={[{ value: "brushed", label: t("Brushed", "Cepillado") }, { value: "polished", label: t("Polished", "Pulido") }]} />
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("On the harbour office door: a nameplate, a note, and a lamp that says someone's in.", "En la puerta de la oficina del puerto: una placa, una nota y una luz que dice que hay alguien.")}</Text>
        <View style={styles.door}>
          <Surface material="metal" motion finish="polished" tint={oklchToHex(0.76, 0.12, 85)} height={1} style={styles.plate}>
            <Text size="title" style={styles.middle}>{t("Harbour office", "Oficina del puerto")}</Text>
            <Text size="caption" style={styles.middle}>{t("Knock, then come in", "Llama y pasa")}</Text>
          </Surface>
          <Surface material="paper" height={2} style={styles.note}>
            <Text weight="medium">{t("Back in ten minutes.", "Vuelvo en diez minutos.")}</Text>
            <Text>{t("If the goat is on the quay, please don't feed it. It has had lunch.", "Si la cabra está en el muelle, no le deis de comer. Ya ha comido.")}</Text>
          </Surface>
          <Surface tint="good" glow={0.8} height={1} style={styles.lamp}>
            <Text size="small" weight="medium">{t("Someone's in", "Hay alguien")}</Text>
          </Surface>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  scene: { flexDirection: "row", flexWrap: "wrap", gap: 14, padding: 18, borderRadius: 24, overflow: "hidden" },
  sample: { flexGrow: 1, flexBasis: 136, minHeight: 132, padding: 16, justifyContent: "space-between", gap: 12 },
  table: { borderRadius: 24, paddingVertical: 20, paddingHorizontal: 6 },
  levels: { flexDirection: "row", gap: 12, paddingBottom: 48 },
  level: { flex: 1, aspectRatio: 0.75, alignItems: "center", justifyContent: "center" },
  casts: { flexDirection: "row", flexWrap: "wrap", gap: 28, paddingHorizontal: 20, paddingBottom: 48 },
  cast: { flexGrow: 1, flexBasis: 120, maxWidth: 170, minHeight: 88, alignItems: "center", justifyContent: "center" },
  metals: { flexDirection: "row", flexWrap: "wrap", gap: 14, paddingBottom: 12 },
  metal: { flexGrow: 1, flexBasis: 140, minHeight: 124, padding: 14, justifyContent: "flex-end" },
  door: { gap: 22, alignItems: "center", paddingVertical: 8 },
  plate: { alignSelf: "stretch", paddingVertical: 18, paddingHorizontal: 16 },
  middle: { textAlign: "center" },
  note: { maxWidth: 300, padding: 20, gap: 4, transform: [{ rotate: "-1.5deg" }] },
  lamp: { minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: 999 },
});
