import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Segmented, Slider, Text, Ticker, Vessel, type VesselHandle } from "@bisel/native";

import { Example, useBoth } from "../parts";

const shapes = {
  drop: "M72 2C84 30 122 58 122 94A50 50 0 0 1 22 94C22 58 60 30 72 2Z",
  heart: "M72 136C40 112 6 84 6 48C6 24 22 10 40 10C54 10 66 18 72 32C78 18 90 10 104 10C122 10 138 24 138 48C138 84 104 112 72 136Z",
} as const;
const tins = [{ name: ["Oxide red", "Rojo óxido"], tone: "bad", left: 0.72 }, { name: ["Moss", "Musgo"], tone: "good", left: 0.38 }, { name: ["Plum", "Ciruela"], tone: "highlight", left: 0.55 }] as const;

export function VesselDemo() {
  const t = useBoth();
  const [fuel, setFuel] = useState(72);
  const tank = useRef<VesselHandle>(null);
  const [filled, setFilled] = useState(36);
  const [filling, setFilling] = useState(false);
  useEffect(() => {
    if (!filling) return;
    // The hose at the pier runs in fits and starts.
    const next = setTimeout(() => {
      const now = Math.min(100, filled + 4 + Math.round(Math.random() * 16));
      setFilled(now);
      setFilling(now < 100);
    }, 420);
    return () => clearTimeout(next);
  }, [filling, filled]);
  const [shape, setShape] = useState<keyof typeof shapes>("drop");
  const [used, setUsed] = useState(1);
  return (
    <>
      <Example column style={styles.middle} says={t("Tilt the phone and it stays level. Press the glass and it slops. Change the level and it pours, and then it comes to rest.", "Inclina el teléfono y se queda a nivel. Toca el cristal y se agita. Cambia el nivel y se vierte, y luego reposa.")}>
        <Vessel ref={tank} testID="fuel" label={t("Diesel in the day tank", "Diésel en el tanque de diario")} value={fuel} tone="warn" style={styles.tank}>
          <Ticker size="display">{`${fuel} %`}</Ticker>
          <Text size="small">{t("Day tank", "Tanque de diario")}</Text>
        </Vessel>
        <Slider aria-label={t("Diesel in the tank", "Diésel en el tanque")} value={fuel} onValueChange={setFuel} />
        <View style={styles.row}>
          <Button size="sm" testID="top-up" onPress={() => setFuel(Math.min(100, fuel + 25))}>{t("Top it up", "Rellenar")}</Button>
          <Button size="sm" testID="burn" onPress={() => setFuel(Math.max(0, fuel - 25))}>{t("Burn some", "Gastar un poco")}</Button>
          <Button size="sm" testID="wave" onPress={() => tank.current?.knock(-1, 1)}>{t("A wave hits", "Golpe de mar")}</Button>
        </View>
      </Example>

      <Example column style={styles.middle} says={t("A bar is the same thing lying down. What comes in bits and pieces looks as if it does.", "Una barra es lo mismo, tumbado. Lo que llega a trompicones se ve llegar así.")}>
        <Vessel shape="bar" testID="water" label={t("Fresh water, filling up", "Agua dulce, llenándose")} value={filled} style={styles.bar}>
          <Ticker weight="medium">{filled === 100 ? t("Full to the brim", "Lleno hasta el borde") : `${filled} %`}</Ticker>
        </Vessel>
        <Button disabled={filling} testID="fill" onPress={() => { setFilled(0); setFilling(true); }}>{t("Fill it from the pier", "Llenarlo desde el muelle")}</Button>
      </Example>

      <Example style={styles.sides} says={t("Standing up, or in any outline. Give it a path, and it’s set in the same metal.", "De pie, o con cualquier contorno. Dale un trazado y queda engastado en el mismo metal.")}>
        <View style={styles.side}>
          <Vessel key={shape} testID="saved" shape={shapes[shape]} label={shape === "drop" ? t("Water saved this week", "Agua ahorrada esta semana") : t("Kindness left", "Paciencia que queda")} value={64 * used} tone={shape === "heart" ? "bad" : "accent"} style={styles.cut} />
          <Segmented label={t("Outline", "Contorno")} value={shape} onValueChange={(next) => setShape(next as keyof typeof shapes)} options={[{ value: "drop", label: t("Drop", "Gota") }, { value: "heart", label: t("Heart", "Corazón") }]} />
        </View>
        <View style={styles.side}>
          <View style={styles.tins}>
            {tins.map(({ name: [english, spanish], tone, left }) => (
              <View key={english} style={styles.tin}>
                <Vessel shape="bar" label={t(`${english} paint`, `Pintura ${spanish.toLowerCase()}`)} value={left * used} max={1} tone={tone} style={styles.tall} />
                <Text size="small" tone="ink2" style={styles.name}>{t(english, spanish)}</Text>
              </View>
            ))}
          </View>
          <Button testID="paint" onPress={() => setUsed(used < 0.4 ? 1 : used - 0.25)}>{used < 0.4 ? t("Fill the tins", "Llenar los botes") : t("Paint a hatch", "Pintar una escotilla")}</Button>
        </View>
      </Example>

      <Example style={styles.levels} says={t("Next to nothing, nearly full, and as thin as a progress bar.", "Casi nada, casi lleno, y tan fino como una barra de progreso.")}>
        {[0, 3, 50, 97].map((value) => (
          <Vessel key={value} label={t("Lamp oil", "Aceite de lámpara")} value={value} tone="third" style={styles.small}>
            <Text size="small" weight="semibold" tabular maxFontSizeMultiplier={1.4}>{`${value} %`}</Text>
          </Vessel>
        ))}
        <Vessel shape="bar" label={t("Sending the log", "Enviando la bitácora")} value={62} style={styles.thin} />
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center" },
  tank: { width: 224 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  bar: { height: 48 },
  sides: { justifyContent: "space-evenly", rowGap: 32 },
  side: { alignItems: "center", gap: 20 },
  cut: { width: 144 },
  tins: { flexDirection: "row", gap: 16 },
  tin: { width: 76, alignItems: "center", gap: 8 },
  tall: { width: 48, height: 144 },
  name: { textAlign: "center" },
  levels: { justifyContent: "center", gap: 16 },
  small: { width: 84 },
  thin: { height: 16 },
});
