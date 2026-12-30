import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Lever, Text, Ticker } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function LeverDemo() {
  const t = useBoth();
  const [power, setPower] = useState(40);
  const [order, setOrder] = useState(1);
  const [answered, setAnswered] = useState(1);
  const [rope, setRope] = useState(12);
  const engine = [{ value: 100, label: t("Full", "Toda") }, { value: 75, label: t("Open sea", "Mar abierto") }, { value: 40, label: t("Cruise", "Crucero") }, { value: 0, label: t("Idle", "Ralentí") }, { value: -30, label: t("Reverse", "Atrás") }];
  const [slow, half, full] = [t("Slow", "Poca"), t("Half", "Media"), t("Full", "Toda")];
  const orders = [{ value: -3, label: full }, { value: -2, label: half }, { value: -1, label: slow }, { value: 0, label: t("Stop", "Alto") }, { value: 1, label: slow }, { value: 2, label: half }, { value: 3, label: full }];
  const said = (value: number) => (value === 0 ? t("Stop", "Alto") : `${[slow, half, full][Math.abs(value) - 1]} ${value < 0 ? t("astern", "atrás") : t("ahead", "avante")}`);
  return (
    <>
      <Example style={styles.wide} says={t("Notches it falls into, and a gate before what’s behind it. To go into reverse, pull it down to idle and take it round to the left.", "Muescas en las que cae, y una barrera antes de lo que hay detrás. Para ir hacia atrás, bájala a ralentí y llévala alrededor, a la izquierda.")}>
        <Lever testID="engine" aria-label={t("Engine", "Motor")} min={-30} max={100} gate={0} detents={engine} value={power} onValueChange={setPower} format={(value) => `${value} %`} />
        <View style={styles.beside}>
          <View style={styles.words}>
            <Text size="small" tone="ink3">{power < 0 ? t("Going astern", "Atrás") : power ? t("Going ahead", "Avante") : t("Out of gear", "Desembragado")}</Text>
            <Ticker size="display" tone={power < 0 ? "bad" : "ink"}>{`${Math.abs(power)} %`}</Ticker>
            <Text size="small" tone="ink2">{power ? t(`About ${Math.round(Math.abs(power) * 0.22)} knots, with this load`, `Unos ${Math.round(Math.abs(power) * 0.22)} nudos, con esta carga`) : t("Drifting with the tide", "A la deriva con la marea")}</Text>
          </View>
          <Button size="sm" testID="engine-idle" onPress={() => setPower(0)}>{t("Back to idle", "A ralentí")}</Button>
        </View>
      </Example>
      <Example style={styles.middle} says={t("Round a dial, as on the bridge of a ship. Swing it, or press where it should go.", "Alrededor de una esfera, como en el puente de un barco. Gírala, o pulsa adonde debe ir.")}>
        <Lever testID="telegraph" look="arc" size={300} aria-label={t("Order to the engine room", "Orden a la sala de máquinas")} min={-3} max={3} value={order} onValueChange={setOrder} onValueCommit={setAnswered} detents={orders} ends={[t("Astern", "Atrás"), t("Ahead", "Avante")]} tone="warn" format={said} />
        <Text size="small" tone="ink2" style={styles.answer}>{t(`The engine room answered: ${said(answered).toLowerCase()}`, `La sala de máquinas responde: ${said(answered).toLowerCase()}`)}</Text>
      </Example>
      <Example style={styles.wide} says={t("It can be shorter, stand anywhere between its notches, and mean something by its colour.", "Puede ser más corta, quedarse entre dos muescas, y decir algo con su color.")}>
        <Lever testID="winch" size={180} tone="good" aria-label={t("Winch", "Cabrestante")} max={30} detents={[{ value: 0, label: t("Hold", "Quieto") }, { value: 30, label: t("Fast", "Rápido") }]} value={rope} onValueChange={setRope} format={(value) => t(`${value} metres a minute`, `${value} metros por minuto`)} />
        <Lever size={180} disabled aria-label={t("Bow thruster", "Hélice de proa")} min={-1} max={1} defaultValue={0} detents={[{ value: 1, label: t("Port", "Babor") }, { value: 0, label: t("Off", "Parada") }, { value: -1, label: t("Starboard", "Estribor") }]} />
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { gap: 24, justifyContent: "center" },
  middle: { justifyContent: "center" },
  // Under it on a phone, and beside it on a tablet.
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 220, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 150, gap: 4 },
  answer: { textAlign: "center", width: "100%" },
});
