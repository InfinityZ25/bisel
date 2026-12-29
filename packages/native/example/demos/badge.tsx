import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";

import { Badge, Button, Card, Count, Stage, Tag, Text, tagColors, useStill, type Tone } from "@bisel/native";
import { Check, Star } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function BadgeDemo() {
  const t = useBoth();
  const still = useStill();
  const [at, setAt] = useState(1);
  const words = [t("Bicycle", "Bicicleta"), t("Wheelchair", "Silla de ruedas"), t("Dog", "Perro"), t("Pram", "Cochecito"), t("Group", "Grupo"), t("Island resident", "Residente de la isla")];
  const places = t("Pier 1,Pier 2,Pier 3,Slipway,Buoy,Channel,Light,Sandbank,Closed", "Muelle 1,Muelle 2,Muelle 3,Rampa,Boya,Canal,Faro,Banco de arena,Cerrado").split(",");
  const [gone, setGone] = useState<string[]>([]);
  const states: [string, Tone][] = [
    [t("Booked", "Reservado"), "neutral"],
    [t("Boarding", "Embarcando"), "accent"],
    [t("Waiting for the tide", "Espera la marea"), "warn"],
    [t("At sea", "En el mar"), "accent"],
    [t("Arrived", "Ha llegado"), "good"],
  ];
  const [state, tone] = states[at]!;
  const jobs: [string, number][] = [[t("Not begun", "Sin empezar"), 0], [t("A quarter", "Un cuarto"), 0.25], [t("Half", "La mitad"), 0.5], [t("Nearly", "Casi"), 0.85], [t("Done", "Hecho"), 1]];
  const [far, setFar] = useState(2);
  return (
    <>
      <Example says={t("A state in a word. The dot marks one that changes. The words carry the meaning, and the colour only repeats it.", "Un estado en una palabra. El punto marca el que cambia. Las palabras dicen lo que es y el color solo lo repite.")}>
        <Badge dot>{t("Booked", "Reservado")}</Badge>
        <Badge dot tone="accent">{t("Boarding", "Embarcando")}</Badge>
        <Badge dot tone="warn">{t("Waiting for the tide", "Espera la marea")}</Badge>
        <Badge dot tone="good">{t("Arrived", "Ha llegado")}</Badge>
        <Badge dot tone="bad">{t("Cancelled", "Cancelado")}</Badge>
      </Example>

      <Example column says={t("From one state to the next it changes where it stands: its words, its colour and its width.", "De un estado al siguiente cambia en su sitio: sus palabras, su color y su ancho.")}>
        <View style={styles.row}>
          <View style={styles.trip}>
            <Text weight="medium">{t("The 09:40 to the lighthouse", "El de las 09:40 al faro")}</Text>
            <Badge testID="state" dot tone={tone}>{state}</Badge>
          </View>
          <Button size="sm" testID="next-state" onPress={() => setAt((at + 1) % states.length)}>{at === states.length - 1 ? t("Start again", "Otra vez") : t("Next", "Siguiente")}</Button>
        </View>
      </Example>

      <Example says={t("Plain labels, small ones and counts. The highlight is for what’s worth noticing and isn’t a state.", "Etiquetas simples, pequeñas y contadores. El destacado es para lo que merece atención y no es un estado.")}>
        <Badge>{t("Freight", "Carga")}</Badge>
        <Badge tone="good" icon={Check}>{t("Paid", "Pagado")}</Badge>
        <Badge tone="highlight" icon={Star}>{t("Skipper’s choice", "Favorito del patrón")}</Badge>
        <Badge size="sm" tone="highlight">{t("New", "Nuevo")}</Badge>
        <Badge size="sm" dot tone="bad">{t("Full", "Lleno")}</Badge>
        <Count>12</Count>
        <Count tone="accent">3</Count>
        <Count tone="highlight">1</Count>
        <Count tone="bad">99+</Count>
      </Example>

      <Example column says={t("How far along something is, by its shape. At the end it’s a check.", "Cuánto lleva hecho algo, por su forma. Al final es una marca.")}>
        <View style={styles.stages}>
          {jobs.map(([name, progress]) => <View key={name} style={styles.stage}><Stage progress={progress} /><Text size="small" tone="ink2">{name}</Text></View>)}
        </View>
        <View style={styles.row}>
          <View testID="job" style={[styles.stage, styles.trip, styles.flat]}><Stage progress={jobs[far]![1]} tone={far === 4 ? "good" : "accent"} /><Text>{t("Paint the wheelhouse", "Pintar la cabina")}</Text></View>
          <Button size="sm" testID="next-stage" onPress={() => setFar((far + 1) % jobs.length)}>{t("Get on with it", "Avanzar")}</Button>
        </View>
      </Example>

      <Example says={t("What people file things under. Square where a badge is round, and a word always gets the same colour.", "Las palabras con que se clasifica. Rectas donde una insignia es redonda, y cada una siempre con el mismo color.")} style={styles.tags}>
        {[...words, t("Freight", "Carga"), t("Night crossing", "Travesía nocturna")].map((word) => <Tag key={word}>{word}</Tag>)}
      </Example>

      <Example says={t("The nine colours, to choose from when the word doesn’t.", "Los nueve colores, para elegir cuando no lo hace la palabra.")} style={styles.tags}>
        {tagColors.map((color, index) => <Tag key={color} color={color}>{places[index]!}</Tag>)}
      </Example>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("With a cross, they’re a little taller, for the finger. The others close up when one goes.", "Con aspa son algo más altas, para el dedo. Las demás se juntan cuando una se va.")}</Text>
        <Card title={t("Travelling with", "Viaja con")} description={t("Booking of Pilar Soto, 14 May", "Reserva de Pilar Soto, 14 de mayo")}>
          <View style={styles.removable}>
            {words.filter((word) => !gone.includes(word)).map((word) => (
              <Animated.View key={word} layout={still ? undefined : LinearTransition.duration(300)} exiting={FadeOut.duration(120)}>
                <Tag onRemove={() => setGone([...gone, word])}>{word}</Tag>
              </Animated.View>
            ))}
            {gone.length > 0 && <Button size="sm" onPress={() => setGone([])}>{t("Put them back", "Devolverlas")}</Button>}
          </View>
        </Card>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  trip: { flexGrow: 1, flexShrink: 1, flexBasis: 170, gap: 4 },
  flat: { gap: 8 },
  stages: { flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 10 },
  stage: { flexDirection: "row", alignItems: "center", gap: 6 },
  tags: { gap: 8 },
  removable: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 16 },
});
