import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Dial, Field, IconButton, Text, Ticker } from "@bisel/native";
import { Minus, Plus } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

/** The speakers of the ferry, and what each is set to. */
const speakers = [
  { name: ["Bridge", "Puente"], loud: 40, side: 0 },
  { name: ["Saloon", "Salón"], loud: 62, side: -18 },
  { name: ["Car deck", "Garaje"], loud: 78, side: 24 },
] as const;

export function DialDemo() {
  const t = useBoth();
  const [warmth, setWarmth] = useState(21.5);
  const [horn, setHorn] = useState(64);
  const [saved, setSaved] = useState(64);
  const [wipers, setWipers] = useState(2);
  const now = 18.5;
  const heating = warmth > now;
  const degrees = (value: number) => t(value.toFixed(1), value.toFixed(1).replace(".", ","));
  const to = (value: number) => setWarmth(Math.min(30, Math.max(10, value)));
  return (
    <>
      <Example style={styles.middle} says={t("A ring for the one number that matters. The light runs from how warm it is to how warm you want it, and the middle is yours.", "Un anillo para el único número que importa. La luz va de la temperatura que hay a la que quieres, y el centro es tuyo.")}>
        <Dial look="ring" size={272} testID="heating" aria-label={t("Heating of the wheelhouse", "Calefacción de la timonera")} min={10} max={30} step={0.5} ticks={0.5} origin={now} mark={now} value={warmth} onValueChange={setWarmth} format={(value) => `${degrees(value)} °C`}>
          <Text size="small" tone="ink3" maxFontSizeMultiplier={1.3}>{heating ? t("Heating to", "Calentando a") : t("Resting at", "En reposo a")}</Text>
          <Text tabular weight="semibold" maxFontSizeMultiplier={1} style={styles.figure}>{degrees(warmth)}°</Text>
          <Text size="small" tone="ink2" maxFontSizeMultiplier={1.3}>{t(`${degrees(now)}° now`, `${degrees(now)}° ahora`)}</Text>
          <View style={styles.pair}>
            <IconButton label={t("Cooler", "Más frío")} icon={Minus} variant="secondary" onPress={() => to(warmth - 0.5)} />
            <IconButton label={t("Warmer", "Más calor")} icon={Plus} variant="secondary" onPress={() => to(warmth + 0.5)} />
          </View>
        </Dial>
      </Example>
      <Example says={t("Drag a knob up or down, or go round it: it follows whichever you do. Drift to one side and it’s finer. Twice in one place takes it back.", "Arrastra un mando arriba o abajo, o gíralo: sigue lo que hagas. Apártate a un lado y es más fino. Dos toques en el mismo sitio lo devuelven.")}>
        <Dial testID="horn" size={112} aria-label={t("Foghorn", "Sirena de niebla")} value={horn} defaultValue={64} onValueChange={setHorn} onValueCommit={setSaved} format={(value) => `${value} %`} />
        <View style={styles.beside}>
          <Text weight="medium">{t("Foghorn", "Sirena de niebla")}</Text>
          <Ticker size="heading">{`${horn} %`}</Ticker>
          <Text size="small" tone="ink3" tabular>{t(`Saved at ${saved} %`, `Guardada al ${saved} %`)}</Text>
          <View style={styles.row}>
            <Button size="sm" testID="horn-low" onPress={() => setHorn(20)}>{t("In harbour", "En puerto")}</Button>
            <Button size="sm" onPress={() => setHorn(100)}>{t("In fog", "Con niebla")}</Button>
          </View>
        </View>
      </Example>
      <Example style={styles.desk} says={t("Small ones for a desk still have room for a finger, and show the value over them while they’re held. A balance is lit from its middle.", "Los pequeños, para una mesa de mezclas, también dejan sitio al dedo, y enseñan el valor mientras los sujetas. Un balance se ilumina desde el centro.")}>
        {speakers.map(({ name: [english, spanish], loud, side }) => (
          <View key={english} style={styles.channel}>
            <Dial bubble size={56} defaultValue={loud} aria-label={t(`${english}, volume`, `${spanish}, volumen`)} />
            <Dial bubble size={36} min={-50} max={50} origin={0} defaultValue={side} aria-label={t(`${english}, balance`, `${spanish}, balance`)} format={(value) => (value ? `${Math.abs(value)} ${value < 0 ? t("left", "izquierda") : t("right", "derecha")}` : t("Middle", "Centro"))} />
            <Text size="small" weight="medium" tone="ink2">{t(english, spanish)}</Text>
          </View>
        ))}
      </Example>
      <Example says={t("With few steps it’s drawn to each one, and the hand feels them go by. In a field it takes its name from that.", "Con pocos pasos se agarra a cada uno, y la mano los nota al pasar. En un campo toma de él su nombre.")}>
        <Field label={t("Wipers", "Limpiaparabrisas")} hint={wipers ? t(`Speed ${wipers} of 6`, `Velocidad ${wipers} de 6`) : t("Stopped", "Parados")} style={styles.field}>
          <Dial testID="wipers" size={96} max={6} ticks={1} value={wipers} onValueChange={setWipers} style={styles.start} />
        </Field>
        <Field label={t("Searchlight", "Foco")} hint={t("Off by day", "Apagado de día")} disabled style={styles.field}>
          <Dial size={96} max={6} ticks={1} defaultValue={4} style={styles.start} />
        </Field>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  // The ring is open at its foot, and that's room enough under it.
  middle: { justifyContent: "center", marginBottom: -20 },
  // It has the size of the ring, and not of the letters.
  figure: { fontSize: 52, lineHeight: 58, letterSpacing: -2 },
  pair: { flexDirection: "row", gap: 8, marginTop: 8 },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: 4 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  desk: { justifyContent: "space-evenly", rowGap: 24 },
  channel: { alignItems: "center", gap: 12 },
  field: { flexGrow: 1, flexBasis: 120 },
  start: { alignSelf: "flex-start" },
});
