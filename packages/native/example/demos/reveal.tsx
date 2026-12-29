import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Avatar, AutoSize, Button, Input, Reveal, Room, Swap, Switch, Text, useTheme } from "@bisel/native";
import { Check, Copy } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function RevealDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const [bike, setBike] = useState(false);
  const [{ at, way }, setStep] = useState<{ at: number; way: 1 | -1 }>({ at: 0, way: 1 });
  const [copied, setCopied] = useState(false);
  const [all, setAll] = useState(false);
  const steps = [
    { title: t("Measure what you're bringing", "Mide lo que traes"), text: t("Width first, then how tall it stands on the deck.", "Primero el ancho, y luego lo que mide de pie en cubierta.") },
    { title: t("Choose where it goes", "Elige dónde va"), text: t("The hold is dry and the deck isn't. If it has strings, a battery or a pulse, ask for the cabin: it costs no more, and someone will carry it down the stairs with you.", "La bodega está seca y la cubierta no. Si tiene cuerdas, batería o pulso, pide la cabina: no cuesta más, y alguien lo bajará contigo por la escalera.") },
    { title: t("Come twenty minutes early", "Llega veinte minutos antes"), text: t("It takes two people.", "Hacen falta dos personas.") },
  ];
  const crew = ["Maren Holt", "Idris Vane", "Tomás Quill", "Ines Marrow", "Bo Larkin"];
  const code = "HERON-0715";
  return (
    <>
      <Example column says={t("Reveal: the page makes room for it, and closes up after it.", "Reveal: la página le hace sitio, y se cierra tras él.")}>
        <View>
          <Switch end testID="bike" label={t("I'm bringing a bicycle", "Llevo una bicicleta")} checked={bike} onCheckedChange={setBike} />
          <Reveal open={bike}>
            <View style={styles.more}><Input aria-label={t("What it looks like", "Cómo es")} placeholder={t("Green, with a basket", "Verde, con cesta")} /></View>
          </Reveal>
          <Text size="small" tone="ink3" style={[styles.foot, { borderTopColor: colors.line }]}>{t("Sails on Thursday at 07:15.", "Zarpa el jueves a las 07:15.")}</Text>
        </View>
      </Example>

      <Example column says={t("Swap: one step takes the place of another, forwards or back. AutoSize: the card grows to fit.", "Swap: un paso ocupa el lugar de otro, hacia delante o hacia atrás. AutoSize: la tarjeta crece a su medida.")}>
        <View>
          <AutoSize testID="steps">
            <Swap id={at} direction={way}>
              <Text size="caption" tone="ink3">{t(`Step ${at + 1} of ${steps.length}`, `Paso ${at + 1} de ${steps.length}`)}</Text>
              <Text role="heading" size="title" style={styles.title}>{steps[at]!.title}</Text>
              <Text tone="ink2" style={styles.text}>{steps[at]!.text}</Text>
            </Swap>
          </AutoSize>
          <View style={styles.ways}>
            <Button variant="ghost" testID="back" disabled={at === 0} onPress={() => setStep({ at: at - 1, way: -1 })}>{t("Back", "Atrás")}</Button>
            <Button testID="next" disabled={at === steps.length - 1} onPress={() => setStep({ at: at + 1, way: 1 })}>{t("Next", "Siguiente")}</Button>
          </View>
        </View>
      </Example>

      <Example column says={t("AutoSize by itself, for a list that gets longer.", "AutoSize por sí solo, para una lista que se alarga.")}>
        <View>
          <AutoSize>
            <View style={styles.crew}>
              {(all ? crew : crew.slice(0, 2)).map((name) => (
                <View key={name} style={styles.person}>
                  <Avatar name={name} size="sm" decorative />
                  <Text style={styles.name}>{name}</Text>
                </View>
              ))}
            </View>
          </AutoSize>
          <Button testID="all" size="sm" variant="ghost" onPress={() => setAll(!all)} style={styles.show}>{all ? t("Show fewer", "Mostrar menos") : t("Show all five", "Mostrar los cinco")}</Button>
        </View>
      </Example>

      <Example says={t("Swap in place, with a Room round it for the width.", "Swap sin moverse, con un Room alrededor para el ancho.")}>
        <Text tabular weight="medium">{code}</Text>
        <Button size="sm" testID="copy" icon={copied ? Check : Copy} onPress={() => {
          setCopied(true);
          setTimeout(setCopied, 1600, false);
        }}>{copied ? t("Copied", "Copiado") : t("Copy the code", "Copiar el código")}</Button>
        <Room axis="width" watch={String(copied)}>
          <Swap id={String(copied)}><Text numberOfLines={1} size="small" tone="ink3">{copied ? t("Show it at the gangway", "Enséñalo en la pasarela") : t("Good for one crossing", "Vale para un viaje")}</Text></Swap>
        </Room>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  more: { paddingTop: 12 },
  foot: { marginTop: 12, borderTopWidth: 1, paddingTop: 12 },
  title: { marginTop: 2 },
  text: { marginTop: 4 },
  ways: { flexDirection: "row", justifyContent: "space-between", paddingTop: 16 },
  crew: { gap: 10 },
  person: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { flex: 1 },
  show: { alignSelf: "flex-start", marginTop: 8, marginStart: -12 },
});
