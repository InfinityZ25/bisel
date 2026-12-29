import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";

import { Button, Gauge, Slider, Text, touch } from "@bisel/native";

import { Example, useBoth } from "../parts";

/** Decibels, as they stand on the glass of a tape deck. */
const loudness = { shape: "window", min: -22, max: 3, mass: 0.35, ticks: [-20, -10, -7, -5, -3, 0, 3], minor: 1, place: (level: number) => (10 ** (level / 20) - 0.079) / 1.334, zones: [{ from: 0, tone: "bad" }] } as const;

export function GaugeDemo() {
  const t = useBoth();
  const [turns, setTurns] = useState(1450);
  const [zone, setZone] = useState<"warn" | "bad" | null>(null);
  const [charge, setCharge] = useState(64);
  const [playing, setPlaying] = useState(false);
  const [left, right] = [useSharedValue(-22), useSharedValue(-22)];
  const song = useFrameCallback(({ timestamp: now }) => {
    "worklet";
    left.value = -22 + 21 * Math.exp(-((now % 520) / 520) * 3.2) + 3 * Math.random();
    right.value = -22 + 19 * Math.exp(-(((now + 130) % 520) / 520) * 3) + 4 * Math.random();
  }, false);
  const play = () => {
    setPlaying(!playing);
    song.setActive(!playing);
    if (playing) left.value = right.value = -22;
  };
  const figure = (value: number, places = 0) => t(value.toFixed(places), value.toFixed(places).replace(".", ","));
  const thousands = (value: number) => t(value.toLocaleString("en-GB"), value.toLocaleString("es-EC"));
  return (
    <>
      <Example column style={styles.middle} says={t("The needle has mass: it swings past, comes back, and runs against a pin when there’s more than the scale can show. The hand feels that one.", "La aguja pesa: se pasa, vuelve, y choca con un tope cuando hay más de lo que cabe en la escala. Ese golpe se nota en la mano.")}>
        <Gauge
          wake
          peak
          figure
          testID="engine"
          label={t("Main engine", "Motor principal")}
          size={288}
          max={3000}
          value={turns}
          zones={[{ from: 2100, to: 2500, tone: "warn" }, { from: 2500, tone: "bad" }]}
          scale={(value) => String(value / 100)}
          format={(value, aloud) => (aloud ? t(`${thousands(value)} turns a minute`, `${thousands(value)} vueltas por minuto`) : figure(value / 100, 1))}
          onZoneChange={(next) => setZone(next ? (next.tone as "warn" | "bad") : null)}
          onPeg={() => touch("thud")}
        >
          × 100 rpm
        </Gauge>
        <Text size="small" tone={zone ?? "ink2"}>{zone === "bad" ? t("Ease it off before something gives", "Bájalo antes de que ceda algo") : zone === "warn" ? t("Not for more than ten minutes", "No más de diez minutos") : t("Steady as she goes", "Todo en orden")}</Text>
        <View style={styles.row}>
          {[0, 700, 1450, 2300, 3600].map((value) => <Button key={value} size="sm" testID={`turns-${value}`} onPress={() => setTurns(value)}>{value === 3600 ? t("Too much", "Demasiado") : value === 0 ? t("Stop it", "Pararlo") : String(value)}</Button>)}
        </View>
      </Example>

      <Example column style={styles.middle} says={t("For what changes sixty times a second, hand it a shared value. Nothing is drawn again: only the needles move.", "Para lo que cambia sesenta veces por segundo, dale un valor compartido. No se vuelve a dibujar nada: solo se mueven las agujas.")}>
        <View style={styles.pair}>
          <Gauge {...loudness} value={left} size={250} label={t("Saloon, left", "Salón, izquierda")}>{t("VU left", "VU izquierda")}</Gauge>
          <Gauge {...loudness} value={right} size={250} label={t("Saloon, right", "Salón, derecha")}>{t("VU right", "VU derecha")}</Gauge>
        </View>
        <Button testID="play" onPress={play}>{playing ? t("Stop the music", "Parar la música") : t("Play something", "Poner algo")}</Button>
      </Example>

      <Example column style={styles.middle} says={t("A band of light, in pieces or whole. The colours of its zones are lit as it gets to them, and the highest piece stays for a moment.", "Una banda de luz, en piezas o entera. Los colores de cada zona se encienden cuando llega, y la pieza más alta se queda un momento.")}>
        <View style={styles.pair}>
          <Gauge look="segments" figure peak={1200} testID="battery" size={232} label={t("Batteries of the wheelhouse", "Baterías de la timonera")} value={charge} zones={[{ from: 0, tone: "bad" }, { from: 15, tone: "warn" }, { from: 35, tone: "good" }]} format={(value) => `${Math.round(value)} %`}>{t("Wheelhouse", "Timonera")}</Gauge>
          <Gauge look="arc" figure size={196} max={10} label={t("Fire main", "Red contra incendios")} value={charge / 10} format={(value, aloud) => `${figure(value, 1)}${aloud ? " bar" : ""}`}>bar</Gauge>
        </View>
        <Slider aria-label={t("Charge", "Carga")} value={charge} onValueChange={setCharge} style={styles.slider} />
      </Example>

      <Example style={styles.shelf} says={t("Flat along the bottom, and small. The scale thins out until every line has room, and a needle under load shivers.", "Plano por abajo, y pequeño. La escala se aclara hasta que cada línea tiene sitio, y una aguja bajo carga tiembla.")}>
        <Gauge figure shape="half" size={220} tremble={0.7} tone="bad" max={120} value={88} label={t("Bilge blower", "Extractor de la sentina")} format={(value, aloud) => (aloud ? t(`${value} cubic metres a minute`, `${value} metros cúbicos por minuto`) : String(value))}>{t("m³ a minute", "m³ por minuto")}</Gauge>
        <Gauge size={132} max={4} value={1.2} zones={[{ from: 3, tone: "bad" }]} label={t("Boiler", "Caldera")} format={(value) => `${figure(value, 1)} bar`} />
        <Gauge size={84} value={71} label={t("Grease", "Grasa")} format={(value) => `${value} %`} />
        <Gauge figure shape="half" look="segments" size={124} value={58} label={t("Oil", "Aceite")} />
        <Gauge figure look="arc" size={64} value={35} label={t("Watch", "Guardia")} />
      </Example>

      <Example style={styles.middle} says={t("With nothing to say yet it rests at its lowest, and a long name takes two lines.", "Sin nada que decir todavía, descansa en lo más bajo, y un nombre largo ocupa dos líneas.")}>
        <Gauge size={200} max={12000} label={t("Depth under the keel", "Profundidad bajo la quilla")}>{t("Metres under the keel", "Metros bajo la quilla")}</Gauge>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  pair: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 24, maxWidth: "100%" },
  slider: { alignSelf: "stretch" },
  shelf: { alignItems: "flex-end", justifyContent: "center", gap: 20 },
});
