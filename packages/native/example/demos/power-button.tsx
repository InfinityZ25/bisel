import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { PowerButton, Swap, Text } from "@bisel/native";
import { Sun } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

type State = "off" | "working" | "on";

/** On takes a moment and off doesn't, as with anything that has a motor. */
function usePower(takes: number, first: State = "off") {
  const [state, setState] = useState<State>(first);
  useEffect(() => {
    if (state !== "working") return;
    const timer = setTimeout(() => setState("on"), takes);
    return () => clearTimeout(timer);
  }, [state, takes]);
  return { state, onPress: () => setState(state === "off" ? "working" : "off") };
}

export function PowerButtonDemo() {
  const t = useBoth();
  const pump = usePower(2600);
  const [heater, engine, lamp] = [usePower(1800, "on"), usePower(1500), usePower(900, "on")];
  const says = { off: t("The bilge pump is off", "La bomba de achique está apagada"), working: t("Drawing water", "Sacando agua"), on: t("40 litres a minute, and holding", "40 litros por minuto, y estable") };
  return (
    <>
      <Example column says={t("Press it and the ring wakes under your finger. The light sets off from there, runs round while there's something to wait for, and holds.", "Púlsalo y el aro despierta bajo el dedo. La luz sale de ahí, da vueltas mientras hay algo que esperar, y se queda.")} style={styles.stage}>
        <PowerButton testID="pump" label={t("Bilge pump", "Bomba de achique")} size={208} {...pump} />
        <Swap id={pump.state} style={styles.says}><Text tone="ink2" style={styles.centre}>{says[pump.state]}</Text></Swap>
      </Example>
      <Example says={t("From 56 points to 240, in any of the theme's lights, with an icon or a short word of your own in its face.", "De 56 puntos a 240, en cualquiera de las luces del tema, con un icono o una palabra corta en la cara.")} style={styles.several}>
        <View style={styles.one}>
          <PowerButton testID="heater" label={t("Cabin heater", "Calefacción de la cabina")} size={112} tone="warn" icon={Sun} {...heater} />
          <Text size="small" tone="ink3">{t("Cabin heater", "Calefacción")}</Text>
        </View>
        <View style={styles.one}>
          <PowerButton testID="engine" label={t("Start the engine", "Arrancar el motor")} size={128} tone="good" {...engine}>{t("Start", "Arrancar")}</PowerButton>
          <Text size="small" tone="ink3">{t("Engine", "Motor")}</Text>
        </View>
        <View style={styles.one}>
          <PowerButton testID="lamp" label={t("Deck light", "Luz de cubierta")} size={56} tone="highlight" {...lamp} />
          <Text size="small" tone="ink3">{t("Deck light", "Cubierta")}</Text>
        </View>
        <View style={styles.one}>
          <PowerButton testID="radar" label={t("Radar, being repaired", "Radar, en reparación")} size={88} disabled />
          <Text size="small" tone="ink3">{t("Radar, being repaired", "Radar, en reparación")}</Text>
        </View>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", gap: 28, paddingVertical: 28 },
  says: { alignSelf: "stretch" },
  centre: { textAlign: "center" },
  several: { justifyContent: "space-evenly", alignItems: "flex-end", gap: 24, paddingVertical: 12 },
  one: { alignItems: "center", gap: 14 },
});
