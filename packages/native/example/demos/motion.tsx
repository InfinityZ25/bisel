import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Glide, Press, Reveal, Room, Spinner, Swap, Text, Ticker, useGlide, useTheme } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function MotionDemo() {
  const t = useBoth();
  const { edges, colors } = useTheme();
  const [day, setDay] = useState("today");
  const [fare, setFare] = useState(1248);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const glide = useGlide(day);
  const days = [["today", t("Today", "Hoy")], ["tomorrow", t("Tomorrow", "Mañana")], ["later", t("Later", "Después")]] as const;
  const steps = [t("Choose a boat", "Elige un barco"), t("Choose a seat", "Elige un asiento"), t("Pay for it", "Paga")];
  return (
    <>
      <Example column says={t("Glide: what's chosen slides to the next, and turns round on its way if the hand changes its mind.", "Glide: lo elegido se desliza al siguiente, y da la vuelta si la mano cambia de idea.")}>
        <View role="radiogroup" style={[styles.group, { backgroundColor: colors.surface3 }]}>
          <Glide glide={glide} style={[edges.raised, styles.pill]} />
          {days.map(([key, name]) => (
            <Press key={key} testID={`day-${key}`} role="radio" aria-checked={day === key} sinks={false} onPress={() => setDay(key)} onLayout={glide.place(key)} style={styles.day}>
              <Text size="small" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.5} tone={day === key ? "ink" : "ink2"}>{name}</Text>
            </Press>
          ))}
        </View>
      </Example>
      <Example column says={t("Ticker: digits roll the way the number went.", "Ticker: los dígitos giran hacia donde fue el número.")}>
        <Ticker size="display">{fare.toLocaleString("en")}</Ticker>
        <View style={styles.row}>
          <Button size="sm" testID="more" onPress={() => setFare(fare + 365)}>{t("Add a car", "Añadir un coche")}</Button>
          <Button size="sm" onPress={() => setFare(Math.max(9, fare - 365))}>{t("Take it off", "Quitarlo")}</Button>
        </View>
      </Example>
      <Example column says={t("Reveal: the rest makes room. Swap: one thing takes another's place, and a Room goes to its size.", "Reveal: lo demás hace sitio. Swap: una cosa ocupa el lugar de otra, y Room toma su tamaño.")}>
        <View>
          <Button size="sm" testID="reveal" onPress={() => setOpen(!open)} style={styles.start}>{open ? t("Hide the notes", "Ocultar las notas") : t("Show the notes", "Mostrar las notas")}</Button>
          <Reveal open={open}>
            <Text tone="ink2" style={styles.notes}>{t("The gangway is steep at low tide. Ask for a hand with a pram or a chair, and someone will come down.", "La pasarela es empinada con marea baja. Si llevas un cochecito o una silla, pide ayuda y alguien bajará.")}</Text>
          </Reveal>
        </View>
        <View style={styles.row}>
          <Button size="sm" onPress={() => setStep((step + 1) % 3)}>{t("Next step", "Paso siguiente")}</Button>
          <Room axis="width" watch={step}><Swap id={step}><Text numberOfLines={1}>{steps[step]}</Text></Swap></Room>
        </View>
      </Example>
      <Example says={t("Spinner: it turns for as long as something waits.", "Spinner: gira mientras algo espera.")}>
        <Spinner label={t("Loading", "Cargando")} />
        <Spinner size={24} color={colors.accent} />
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: "row", borderRadius: 999 },
  pill: { borderRadius: 999 },
  day: { flexGrow: 1, alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 8, borderRadius: 999 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  start: { alignSelf: "flex-start" },
  notes: { paddingTop: 12 },
});
