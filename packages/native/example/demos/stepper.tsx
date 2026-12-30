import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Field, makeStyles, NumberStepper, Text } from "@bisel/native";

import { Example, useBoth } from "../parts";

const useLines = makeStyles(({ colors }) => ({ between: { borderTopWidth: 1, borderTopColor: colors.line } }));

export function StepperDemo() {
  const t = useBoth();
  const lines = useLines();
  const [count, setCount] = useState([2, 1, 0]);
  const [nights, setNights] = useState(3);
  const people = [
    { name: t("Adults", "Adultos"), note: t("16 and over", "16 años o más"), from: 1 },
    { name: t("Children", "Niños"), note: t("4 to 15", "De 4 a 15"), from: 0 },
    { name: t("Dogs", "Perros"), note: t("On the open deck", "En la cubierta exterior"), from: 0 },
  ];
  const all = count.reduce((sum, each) => sum + each, 0);
  return (
    <>
      <Example column says={t("Press, or hold and it runs, quicker and quicker. At its limit the figure strains a little and comes back.", "Pulsa, o mantén y corre, cada vez más deprisa. En el límite la cifra tira un poco y vuelve.")} style={styles.rows}>
        {people.map(({ name, note, from }, at) => (
          <View key={from + name} style={[styles.row, at > 0 && lines.between]}>
            <View style={styles.words}>
              <Text weight="medium">{name}</Text>
              <Text size="small" tone="ink3">{note}</Text>
            </View>
            <NumberStepper testID={`people-${at}`} aria-label={name} accessibilityHint={note} min={from} max={9} value={count[at]} onValueChange={(next) => setCount((now) => now.map((each, index) => (index === at ? next : each)))} />
          </View>
        ))}
        <Text size="small" tone="ink3" tabular style={[styles.sum, lines.between]}>{t(`${all} aboard the seven o'clock boat`, `${all} a bordo del barco de las siete`)}</Text>
      </Example>
      <Example says={t("Take the figure sideways to go further, or press it and type. With a unit, with decimals, in three sizes.", "Lleva la cifra hacia un lado para ir más lejos, o púlsala y escribe. Con unidad, con decimales, en tres tamaños.")} style={styles.fields}>
        <Field style={styles.field} label={t("Nights in the harbour", "Noches en el puerto")}><NumberStepper testID="nights" size="sm" min={1} max={30} value={nights} onValueChange={setNights} format={(value) => t(value === 1 ? "1 night" : `${value} nights`, value === 1 ? "1 noche" : `${value} noches`)} /></Field>
        <Field style={styles.field} label={t("Rope", "Cabo")}><NumberStepper testID="rope" min={1.5} max={8} step={0.5} defaultValue={2.5} format={(value) => t(`${value.toFixed(1)} cm`, `${value.toFixed(1).replace(".", ",")} cm`)} /></Field>
        <Field style={styles.field} label={t("Leaflets", "Folletos")} hint={t("Hold it, and after a while it goes by tens", "Mantén pulsado, y al rato va de diez en diez")}><NumberStepper testID="leaflets" size="lg" min={1} max={2000} defaultValue={250} /></Field>
      </Example>
      <Example says={t("Wrong, and off.", "Con error, y desactivado.")} style={styles.fields}>
        <Field style={styles.field} label={t("Lifejackets", "Chalecos")} error={t("One for everyone aboard: at least three", "Uno por persona a bordo: al menos tres")}><NumberStepper defaultValue={2} max={40} /></Field>
        <Field style={styles.field} label={t("Berth", "Amarre")} disabled><NumberStepper defaultValue={14} max={60} /></Field>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  // The rows have room of their own.
  rows: { gap: 0, marginTop: -8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 16, rowGap: 8, paddingVertical: 14 },
  words: { flexShrink: 1 },
  sum: { paddingTop: 14 },
  field: { maxWidth: "100%" },
  fields: { alignItems: "flex-start", columnGap: 24, rowGap: 20 },
});
