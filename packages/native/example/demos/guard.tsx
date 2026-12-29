import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { GuardedSwitch, Text, Ticker } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function GuardDemo() {
  const t = useBoth();
  const [away, setAway] = useState(false);
  const [left, setLeft] = useState(10);
  const [pump, setPump] = useState(true);
  const [fuel, setFuel] = useState(true);
  useEffect(() => {
    if (!away) return setLeft(10);
    const timer = setInterval(() => setLeft((each) => Math.max(0, each - 1)), 1000);
    return () => clearInterval(timer);
  }, [away]);
  return (
    <>
      <Example style={[styles.wide, styles.one]} says={t("Two presses, and never by accident. The first lifts the cover, or you do it by hand; the second throws the switch. Then it falls shut.", "Dos toques, y nunca por accidente. El primero levanta la tapa, o la levantas a mano; el segundo acciona el interruptor. Luego se cierra sola.")}>
        <GuardedSwitch room testID="lifeboat" label={t("Launch the lifeboat", "Lanzar el bote")} checked={away} onCheckedChange={setAway} />
        <View style={styles.beside}>
          <Text size="small" tone="ink3">{away ? (left ? t("In the water in", "En el agua en") : t("In the water", "En el agua")) : t("On its davits", "En los pescantes")}</Text>
          <Ticker size="display" tone={away ? "bad" : "ink"}>{`${left} s`}</Ticker>
          <Text size="small" tone="ink2">{away ? t("Throw it back to hold the winch.", "Vuelve a accionarlo para frenar el cabrestante.") : t("Twelve places, and nobody in it.", "Doce plazas, y nadie dentro.")}</Text>
        </View>
      </Example>
      <Example style={styles.wide} says={t("Glass shows how the switch stands. Painted metal hides it, so its lamp says so.", "El cristal deja ver cómo está el interruptor. El metal pintado lo esconde, y por eso lo dice su luz.")}>
        <GuardedSwitch room testID="pump" label={t("Bilge pump", "Bomba de achique")} tone="accent" checked={pump} onCheckedChange={setPump} />
        <GuardedSwitch room testID="fuel" label={t("Cut the fuel", "Cortar el combustible")} cover="striped" checked={fuel} onCheckedChange={setFuel} />
        <GuardedSwitch room testID="vent" label={t("Vent", "Ventilar")} tone="good" />
        <GuardedSwitch room label={t("Out of use", "Fuera de servicio")} cover="striped" tone="warn" disabled />
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  // The room over each is for its cover, and it does for the space between them as well.
  wide: { columnGap: 20, rowGap: 4, marginTop: -16, justifyContent: "center", alignItems: "flex-end" },
  one: { rowGap: 16 },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 140, gap: 4, alignSelf: "center" },
});
