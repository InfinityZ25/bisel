import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { Avatar, Button, Card, icon, Row, RowGroup, SwipeRow, Text, useTheme } from "@bisel/native";
import { Pin, Trash2 } from "@bisel/native/icons";

import { useBoth } from "../parts";

const Archive = icon("M3 3h18a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4");
const MailOpen = icon("M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6ZM22 10l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10");
const Clock = icon("M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 6v6l4 2");

export function SwipeRowDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const letters = [
    { id: "maren", from: "Maren Holt", text: t("Could we leave ten minutes later? The baker isn't up yet.", "¿Salimos diez minutos más tarde? El panadero no se ha levantado.") },
    { id: "school", from: t("Harbour School", "Escuela del Puerto"), text: t("Thirty-one children and one goat. Is the goat a problem?", "Treinta y un niños y una cabra. ¿La cabra es un problema?") },
    { id: "ines", from: "Ines Marrow", text: t("I left a yellow umbrella on the last boat.", "Me dejé un paraguas amarillo en el último barco.") },
  ];
  const [gone, setGone] = useState<string[]>([]);
  const [read, setRead] = useState<string[]>(["ines"]);
  const [last, setLast] = useState("");
  const [later, setLater] = useState<Record<string, number>>({});
  const jobs = [t("Paint the buoys", "Pintar las boyas"), t("Oil the winch", "Engrasar el cabrestante"), t("Count the life jackets before the children do", "Contar los chalecos antes de que lo hagan los niños")];
  const take = (id: string, what: string) => {
    setGone((now) => [...now, id]);
    setLast(what);
  };
  return (
    <>
      <View style={styles.list}>
        <Text size="small" tone="ink2" style={styles.says}>{t("Slide a row aside for what's behind it. Slide it a long way and the first is done: its button grows, and the hand feels when it's far enough. Both sides can hold something.", "Aparta una fila para ver qué hay detrás. Si la llevas lejos se hace lo primero: su botón crece, y la mano nota cuándo basta. Los dos lados pueden tener algo.")}</Text>
        {letters.filter(({ id }) => !gone.includes(id)).map(({ id, from, text }) => (
          <Animated.View key={id} layout={LinearTransition.duration(300)}>
            <Card flush>
              <SwipeRow
                testID={id}
                actions={[
                  { label: t("Archive", "Archivar"), icon: Archive, tone: "accent", away: true, onSelect: () => take(id, t(`Archived: ${from}`, `Archivado: ${from}`)) },
                  { label: t("Delete", "Eliminar"), icon: Trash2, tone: "bad", onSelect: () => take(id, t(`Deleted: ${from}`, `Eliminado: ${from}`)) },
                ]}
                startActions={[{ label: read.includes(id) ? t("Not read", "No leído") : t("Read", "Leído"), icon: MailOpen, onSelect: () => setRead(read.includes(id) ? read.filter((each) => each !== id) : [...read, id]) }]}
              >
                <View style={styles.letter}>
                  <Avatar name={from} decorative />
                  <View style={styles.words}>
                    <View style={styles.from}>
                      <Text weight={read.includes(id) ? "regular" : "semibold"} style={styles.name}>{from}</Text>
                      {!read.includes(id) && <View role="img" aria-label={t("Not read", "No leído")} style={[styles.dot, { backgroundColor: colors.accent }]} />}
                    </View>
                    <Text size="small" tone="ink3" numberOfLines={2}>{text}</Text>
                  </View>
                </View>
              </SwipeRow>
            </Card>
          </Animated.View>
        ))}
        {gone.length > 0 && (
          <Animated.View layout={LinearTransition.duration(300)} style={styles.undo}>
            <Text size="small" tone="ink3" style={styles.name}>{last}</Text>
            <Button size="sm" variant="ghost" testID="back" onPress={() => setGone([])}>{t("Bring them back", "Recuperarlos")}</Button>
          </Animated.View>
        )}
      </View>
      <RowGroup title={t("Before Friday", "Antes del viernes")} hint={t("Rows of a card, which open as well. Slide one to put it off a day, or to keep it at the top.", "Filas de una tarjeta, que también se abren. Desliza una para dejarla un día más, o para fijarla arriba.")}>
          {jobs.map((job, index) => (
            <SwipeRow
              key={job}
              testID={`job-${index}`}
              flush
              onPress={() => setLast(job)}
              actions={[{ label: t("A day", "Un día"), icon: Clock, tone: "warn", onSelect: () => setLater({ ...later, [index]: (later[index] ?? 0) + 1 }) }]}
              startActions={[{ label: t("Keep", "Fijar"), icon: Pin, tone: "good", onSelect: () => {} }]}
            >
              <Row title={job} description={later[index] ? t(`Put off ${later[index]} ${later[index] === 1 ? "day" : "days"}`, `Aplazado ${later[index]} ${later[index] === 1 ? "día" : "días"}`) : t("Due on Friday", "Para el viernes")} chevron />
            </SwipeRow>
          ))}
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  says: { marginBottom: 2 },
  letter: { flexDirection: "row", alignItems: "center", gap: 12 },
  words: { flex: 1, minWidth: 0 },
  from: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  undo: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
});
