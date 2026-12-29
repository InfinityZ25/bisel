import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Field, Slider, Text, Ticker } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function SliderDemo() {
  const t = useBoth();
  const [speed, setSpeed] = useState(12);
  const [saved, setSaved] = useState(12);
  return (
    <>
      <Example column says={t("Press anywhere and the thumb comes to your finger. Past an end it gives a little. Set by something else, it glides.", "Pulsa donde quieras y el botón viene al dedo. Pasado el extremo cede un poco. Si lo cambia otra cosa, se desliza.")}>
        <View style={styles.head}>
          <Text weight="medium">{t("Cruising speed", "Velocidad de crucero")}</Text>
          <Ticker>{t(`${speed} knots`, `${speed} nudos`)}</Ticker>
        </View>
        <Slider aria-label={t("Cruising speed", "Velocidad de crucero")} min={0} max={30} value={speed} onValueChange={setSpeed} onValueCommit={setSaved} format={(value) => t(`${value} knots`, `${value} nudos`)} bubble testID="speed" />
        <View style={styles.row}>
          <Button size="sm" onPress={() => setSpeed(4)}>{t("Harbour", "Puerto")}</Button>
          <Button size="sm" onPress={() => setSpeed(22)}>{t("Open sea", "Mar abierto")}</Button>
          <Text size="small" tone="ink3" tabular>{t(`Saved: ${saved}`, `Guardado: ${saved}`)}</Text>
        </View>
      </Example>
      <Example column says={t("Few steps are felt: near one it holds on, and half-way to the next it lets go. The hand is told at each.", "Los pasos, cuando son pocos, se notan: cerca de uno se agarra, y a medio camino del siguiente lo suelta. La mano nota cada uno.")}>
        <Slider aria-label={t("Tide", "Marea")} min={0} max={4} defaultValue={2} marks={[{ value: 0, label: t("Low", "Baja") }, 1, { value: 2, label: t("Half", "Media") }, 3, { value: 4, label: t("High", "Alta") }]} />
      </Example>
      <Example column says={t("It can fill from somewhere else than its start, and take its name from a field.", "Puede llenarse desde otro sitio que no sea el principio, y tomar su nombre de un campo.")}>
        <Field label={t("Trim", "Asiento")} hint={t("Bow down to the left, stern to the right", "Proa a la izquierda, popa a la derecha")}>
          <Slider min={-50} max={50} origin={0} defaultValue={20} bubble />
        </Field>
        <Field label={t("Ballast", "Lastre")} disabled>
          <Slider defaultValue={64} />
        </Field>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
});
