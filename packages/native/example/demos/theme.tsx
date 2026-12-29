import { StyleSheet, View } from "react-native";

import { BiselProvider, Button, Card, Input, makeStyles, Slider, Switch, Text, type Look, type Scheme } from "@bisel/native";

import { useBoth } from "../parts";

const looks: { name: [string, string]; look: Look; scheme?: Scheme }[] = [
  { name: ["Bisel's own, at night", "El de Bisel, de noche"], look: {}, scheme: "dark" },
  { name: ["Printed", "Impreso"], look: { hue: 25, edge: "ink", cast: "hard", shape: "soft", round: 0.6, sun: -0.6 }, scheme: "light" },
  { name: ["A low sun, and lively", "Sol bajo, y vivo"], look: { hue: 150, cast: "long", sun: 0.7, paper: "main", tint: 4, motion: "lively" }, scheme: "light" },
  { name: ["Polished", "Pulido"], look: { hue: 300, edge: "deep", cast: "deep", motion: "fluid" }, scheme: "dark" },
];

export function ThemeDemo() {
  const t = useBoth();
  return (
    <>
      <Text size="small" tone="ink2">{t("A look is a few choices, called what the web calls them. A provider inside of another is an island with its own.", "Un aspecto son unas pocas decisiones, con los nombres de la web. Un proveedor dentro de otro es una isla con el suyo.")}</Text>
      {looks.map(({ name, look, scheme }) => (
        <BiselProvider key={name[0]} look={look} scheme={scheme}>
          <Island name={t(...name)} />
        </BiselProvider>
      ))}
    </>
  );
}

const useStyles = makeStyles(({ colors, radius }) => ({ island: { backgroundColor: colors.canvas, borderRadius: radius.well, padding: 16 } }));

function Island({ name }: { name: string }) {
  const t = useBoth();
  const styles = useStyles();
  return (
    <View style={styles.island}>
      <Card title={name} actions={<Switch aria-label={t("On", "Encendido")} defaultChecked />}>
        <View style={fixed.stack}>
          <Input placeholder={t("Where to?", "¿Adónde?")} />
          <Slider aria-label={t("Speed", "Velocidad")} defaultValue={60} />
          <View style={fixed.row}>
            <Button variant="primary">{t("Book it", "Reservar")}</Button>
            <Button>{t("Ask first", "Preguntar antes")}</Button>
          </View>
        </View>
      </Card>
    </View>
  );
}

const fixed = StyleSheet.create({ stack: { gap: 16 }, row: { flexDirection: "row", flexWrap: "wrap", gap: 12 } });
