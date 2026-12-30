import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { makeMutable, useFrameCallback } from "react-native-reanimated";

import { Button, Level, Slider, Text } from "@bisel/native";

import { Example, useBoth } from "../parts";

/** The twelve loudspeakers of the ferry. */
const decks = [["Bow", "Proa"], ["Bridge", "Puente"], ["Saloon", "Salón"], ["Café", "Café"], ["Stairs", "Escalera"], ["Cabins", "Camarotes"], ["Cars", "Coches"], ["Lorries", "Camiones"], ["Deck", "Cubierta"], ["Crew", "Tripulación"], ["Pier", "Muelle"], ["Stern", "Popa"]] as const;
const loud = [{ from: 0, tone: "good" }, { from: 68, tone: "warn" }, { from: 87, tone: "bad" }] as const;
const charged = [{ from: 0, tone: "bad" }, { from: 20, tone: "warn" }, { from: 40, tone: "accent" }] as const;

export function LevelDemo() {
  const t = useBoth();
  const [playing, setPlaying] = useState(false);
  const [charge, setCharge] = useState(72);
  // One shared value for each, and one function that moves them all.
  const levels = useMemo(() => decks.map(() => makeMutable(0)), []);
  const song = useFrameCallback(({ timestamp: now }) => {
    "worklet";
    levels.forEach((level, index) => {
      const beat = (now / (index < 4 ? 480 + index * 240 : 960)) % 1;
      level.value = index < 4 ? 96 * Math.exp(-beat * 6) : 46 + 24 * Math.sin(now / (300 + index * 47)) * Math.sin(now / 1700 + index) + 14 * Math.random();
    });
  }, false);
  const play = () => {
    setPlaying(!playing);
    song.setActive(!playing);
    if (playing) for (const level of levels) level.value = 0;
  };
  const percent = (value: number) => `${Math.round(value)} %`;
  return (
    <>
      <Example column style={styles.middle} says={t("Twelve of them at once. Each rises in the frame it’s told, falls slowly so the eye can follow, and leaves the highest lamp lit for a moment.", "Doce a la vez. Cada uno sube en cuanto se lo dicen, baja despacio para que el ojo lo siga, y deja encendida un momento la lámpara más alta.")}>
        <View style={styles.desk}>
          {decks.map(([english, spanish], index) => (
            <View key={english} style={styles.channel}>
              <Level peak testID={`deck-${index}`} value={levels[index]} zones={loud} label={t(`${english}, how loud`, `${spanish}, volumen`)} format={percent} />
              <Text size="caption" tone="ink2" numberOfLines={1} maxFontSizeMultiplier={1.3}>{t(english, spanish)}</Text>
            </View>
          ))}
        </View>
        <Button testID="call" onPress={play}>{playing ? t("Stop the music", "Parar la música") : t("Play something", "Poner algo")}</Button>
      </Example>

      <Example column says={t("Lying down it’s as wide as its place. In lamps, or smooth.", "Tumbado es tan ancho como su sitio. En lámparas, o liso.")}>
        <View style={styles.named}>
          <Text size="small" weight="medium">{t("Radio of the rescue boat", "Radio del bote de rescate")}</Text>
          <Level orientation="horizontal" testID="radio" lamps={20} value={charge} zones={charged} label={t("Radio of the rescue boat", "Radio del bote de rescate")} format={percent} />
        </View>
        <View style={styles.named}>
          <Text size="small" weight="medium">{t("Searchlight", "Foco")}</Text>
          <Level peak orientation="horizontal" look="bar" value={charge} zones={charged} label={t("Searchlight", "Foco")} format={percent} />
        </View>
        <Slider aria-label={t("Charge", "Carga")} value={charge} onValueChange={setCharge} />
      </Example>

      <Example column says={t("Steps, for a signal. They stand beside a name and need no channel round them.", "Escalones, para una señal. Van junto a un nombre y no necesitan canal alrededor.")}>
        {([["Lighthouse", "Faro", 5, "accent", charge], ["Breakwater", "Rompeolas", 4, "good", charge * 0.6], ["The buoy off the north shoal, when the weather lets it", "La boya del bajío del norte, si el tiempo la deja", 5, "accent", 0]] as const).map(([english, spanish, lamps, tone, value]) => (
          <View key={english} style={styles.place}>
            <Text style={styles.name}>{t(english, spanish)}</Text>
            <Text size="small" tone="ink3" tabular>{value ? percent(value) : t("No signal", "Sin señal")}</Text>
            <Level look="steps" lamps={lamps} tone={tone} value={value} label={t(`Signal of ${english}`, `Señal de ${spanish}`)} format={(each) => (each ? percent(each) : t("No signal", "Sin señal"))} />
          </View>
        ))}
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center" },
  desk: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: 20, maxWidth: 420 },
  // Four, six or twelve to a row, never five.
  channel: { width: 66, alignItems: "center", gap: 8 },
  named: { gap: 8 },
  place: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { flex: 1 },
});
