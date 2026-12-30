import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Segmented, Slider, Text, Ticker, useLocale } from "@bisel/native";
import { Minus, Plus } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function TickerDemo() {
  const t = useBoth();
  const spanish = useLocale().startsWith("es");
  const [till, setTill] = useState(1240.5);
  const [period, setPeriod] = useState("day");
  const [seats, setSeats] = useState(24);
  const money = (amount: number) => (spanish ? `${amount.toLocaleString("de-DE", { minimumFractionDigits: 2 })} $` : `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`);
  const figures = { day: [t("8 h 15 min", "8 h 15 min"), t("1,284", "1.284"), t("4 of 9", "4 de 9")], week: [t("38 h 40 min", "38 h 40 min"), t("9,036", "9.036"), t("27 of 63", "27 de 63")], year: [t("1,904 h 05 min", "1.904 h 05 min"), t("471,250", "471.250"), t("2,212 of 3,285", "2.212 de 3.285")] }[period]!;
  return (
    <>
      <Example column says={t("Digits turn the way the number went: up when it grows, down when it shrinks. Press quickly and they never lose their place.", "Los dígitos giran hacia donde fue el número: arriba si crece, abajo si baja. Pulsa deprisa y nunca pierden el sitio.")} style={styles.centred}>
        <Ticker size={44} testID="till" style={styles.middle}>{money(till)}</Ticker>
        <View style={styles.row}>
          <Button icon={Minus} testID="refund" onPress={() => setTill((now) => Math.max(0, now - 385.25))}>{t("Refund a group", "Devolver a un grupo")}</Button>
          <Button icon={Plus} testID="sell" onPress={() => setTill((now) => now + 9912.75)}>{t("Sell a season", "Vender un abono")}</Button>
        </View>
      </Example>

      <Example column says={t("Any format works, because it takes the text you’d print.", "Vale cualquier formato, porque toma el texto que escribirías.")}>
        <Segmented label={t("Period", "Periodo")} value={period} onValueChange={setPeriod} options={[{ value: "day", label: t("Today", "Hoy") }, { value: "week", label: t("Week", "Semana") }, { value: "year", label: t("Year", "Año") }]} />
        <View style={styles.facts}>
          {[t("At sea", "En el mar"), t("Tickets", "Billetes"), t("On time", "A su hora")].map((name, index) => (
            <View key={name} style={styles.fact}>
              <Text size="small" tone="ink3">{name}</Text>
              <Ticker size="title">{figures[index]!}</Ticker>
            </View>
          ))}
        </View>
      </Example>

      <Example column says={t("Following a hand it keeps up instead of rolling. Let something else change it, and it rolls.", "Si sigue a una mano va con ella en vez de girar. Si lo cambia otra cosa, gira.")}>
        <View style={styles.spread}>
          <Text weight="medium" style={styles.shrinks}>{t("Seats kept for the school", "Plazas para el colegio")}</Text>
          <Ticker>{t(`${seats} of 40`, `${seats} de 40`)}</Ticker>
        </View>
        <Slider testID="seats" aria-label={t("Seats kept for the school", "Plazas para el colegio")} value={seats} max={40} onValueChange={setSeats} />
        <Button size="sm" testID="class" style={styles.start} onPress={() => setSeats(seats === 9 ? 31 : 9)}>{seats === 9 ? t("The whole year", "El curso entero") : t("Only one class", "Solo una clase")}</Button>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  centred: { alignItems: "center" },
  middle: { alignSelf: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  fact: { flexGrow: 1, flexBasis: 90 },
  spread: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  start: { alignSelf: "flex-start" },
  shrinks: { flexShrink: 1 },
});
