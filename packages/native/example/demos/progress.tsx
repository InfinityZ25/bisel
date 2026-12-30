import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Avatar, Button, Card, Placeholder, Progress, Skeleton, Spinner, Text, useTheme } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function ProgressDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const [aboard, setAboard] = useState(18);
  const [sent, setSent] = useState<number>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (sent === undefined || sent >= 100) return;
    const timer = setTimeout(() => setSent(Math.min(100, sent + 7 + ((sent * 13) % 19))), 420);
    return () => clearTimeout(timer);
  }, [sent]);
  return (
    <>
      <Example column says={t("How far along something is. A full bar says it’s done.", "Hasta dónde ha llegado algo. Una barra llena dice que está hecho.")}>
        <Progress detailed testID="boarding" label={t("Boarding the 09:40 to the lighthouse", "Embarque del de las 09:40 al faro")} value={aboard} max={40} />
        <Progress detailed label={t("Water left in the tank", "Agua que queda en el depósito")} value={9} tone="warn" />
        <Button size="sm" testID="board" style={styles.start} onPress={() => setAboard(aboard >= 40 ? 0 : Math.min(40, aboard + 11))}>{aboard >= 40 ? t("Begin again", "Empezar de nuevo") : t("Let more aboard", "Dejar subir a más")}</Button>
      </Example>

      <Example column says={t("When nobody knows how much there is, it only says that something moves. As soon as there’s a figure, the piece that was moving becomes the bar.", "Cuando no se sabe cuánto hay, solo dice que algo se mueve. En cuanto hay una cifra, la pieza que se movía se vuelve la barra.")}>
        <Progress detailed testID="charts" label={t("Fetching the tide charts", "Descargando las cartas de mareas")} value={sent} />
        <Button size="sm" testID="fetch" style={styles.start} onPress={() => setSent(sent === undefined ? 12 : undefined)}>{sent === undefined ? t("Find out how much there is", "Averiguar cuánto hay") : t("Start again", "Empezar otra vez")}</Button>
      </Example>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("The shape of what’s coming, then the thing itself. Give each piece the size of the real one and nothing jumps. What’s below moves over if it turns out taller.", "La forma de lo que viene, y luego la cosa misma. Dale a cada pieza el tamaño de la real y nada salta. Lo de abajo se aparta si resulta más alto.")}</Text>
        <Card>
          <Placeholder
            ready={ready}
            label={t("Loading the skipper’s note", "Cargando la nota de la patrona")}
            skeleton={
              <View style={styles.note}>
                <View style={styles.head}>
                  <Skeleton style={styles.face} />
                  <View style={styles.coming}><Skeleton style={styles.name} /><Skeleton style={styles.role} /></View>
                </View>
                <Skeleton lines={3} />
              </View>
            }
          >
            <View style={styles.note}>
              <View style={styles.head}>
                <Avatar name="Maren Holt" size="lg" />
                <View style={styles.names}><Text weight="semibold">Maren Holt</Text><Text size="small" tone="ink3">{t("Skipper of the Curlew", "Patrona del Zarapito")}</Text></View>
              </View>
              <Text tone="ink2">{t("There’s a swell past the point, so keep the bicycles tied down and ask people to stay in their seats until we’re round it. The coffee machine is off for the same reason, and nobody is to blame the crew.", "Hay mar de fondo pasada la punta: lleva las bicicletas bien atadas y pide a la gente que no se levante hasta que la doblemos. La cafetera está apagada por lo mismo, y que nadie culpe a la tripulación.")}</Text>
            </View>
          </Placeholder>
        </Card>
        <Button size="sm" testID="arrive" style={styles.start} onPress={() => setReady(!ready)}>{ready ? t("Wait again", "Esperar otra vez") : t("It’s here", "Ya está")}</Button>
      </View>

      <Example says={t("A spinner stands beside the words that say what it’s for, or has a label of its own.", "Un spinner va junto a las palabras que dicen a qué espera, o lleva su propia etiqueta.")}>
        <View style={styles.wait}><Spinner color={colors.ink2} /><Text tone="ink2" style={styles.shrinks}>{t("Asking the harbour master…", "Preguntando al capitán de puerto…")}</Text></View>
        <Spinner size={24} color={colors.accent} label={t("Loading the map", "Cargando el mapa")} />
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  start: { alignSelf: "flex-start" },
  note: { gap: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  face: { width: 44, height: 44, borderRadius: 22 },
  names: { flexGrow: 1, flexShrink: 1, gap: 4 },
  coming: { flexGrow: 1, flexShrink: 1, gap: 8 },
  name: { height: 14, width: "40%" },
  role: { height: 12, width: "60%" },
  wait: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  shrinks: { flexShrink: 1 },
});
