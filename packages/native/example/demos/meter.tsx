import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Meter, Row, RowGroup, Segmented, Slider, Text, Ticker } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function MeterDemo() {
  const t = useBoth();
  const [hours, setHours] = useState(212);
  const [charge, setCharge] = useState(72);
  const [sailing, setSailing] = useState<"morning" | "noon" | "night">("morning");
  const names = { cars: t("Cars", "Coches"), freight: t("Freight", "Carga"), bikes: t("Bicycles", "Bicicletas") };
  const deck = {
    morning: [{ label: names.cars, value: 11.5 }, { label: names.freight, value: 6 }, { label: names.bikes, value: 3.5 }],
    noon: [{ label: names.cars, value: 6.5 }, { label: names.freight, value: 9 }, { label: names.bikes, value: 0.4 }],
    night: [{ label: names.cars, value: 14 }, { label: names.freight, value: 4 }, { label: names.bikes, value: 6 }],
  }[sailing];
  const tonnes = (value: number) => t(`${value} t`, `${String(value).replace(".", ",")} t`);
  const sailings = <Segmented size="sm" label={t("Sailing", "Salida")} value={sailing} onValueChange={(next) => setSailing(next as typeof sailing)} options={[{ value: "morning", label: "09:40" }, { value: "noon", label: "13:15" }, { value: "night", label: "20:30" }]} />;
  const used = Math.round(deck.reduce((sum, part) => sum + part.value, 0) * 10) / 10;
  return (
    <>
      <Example column says={t("How much of something is used. Past its limit it turns red, and the mark on the rail says where that was.", "Cuánto se ha usado de algo. Pasado el límite se vuelve rojo, y la marca dice dónde estaba.")}>
        <Meter detailed testID="engine" label={t("Engine hours since its oil was changed", "Horas de motor desde el cambio de aceite")} value={hours} max={300} limit={250} format={(value) => `${value} h`} />
        <Slider testID="hours" aria-label={t("Hours", "Horas")} value={hours} max={300} onValueChange={setHours} />
      </Example>

      <Example column says={t("Several things in the same room. Each keeps its whole outline, however little there is of it. Touch one to tell it from the rest.", "Varias cosas en el mismo sitio. Cada una conserva su contorno entero, por poco que haya. Toca una para distinguirla.")}>
        <Meter detailed testID="deck" label={t("On the car deck", "En la cubierta de coches")} parts={deck} max={24} format={tonnes} />
        {sailings}
      </Example>

      <Example says={t("Bent into a ring, with room for something in the middle. Touch a part to read it there, or hold and go round.", "Doblado en un anillo, con sitio para algo en medio. Toca una parte para leerla ahí, o mantén el dedo y da la vuelta.")} style={styles.rings}>
        <Meter shape="ring" size={148} testID="ring" label={t("On the car deck", "En la cubierta de coches")} parts={deck} max={24} limit={22} format={tonnes}>
          {(part) => (
            <>
              {part ? <Text size="heading" tabular>{tonnes(part.value)}</Text> : <Ticker size="heading">{tonnes(used)}</Ticker>}
              <Text size="caption" tone="ink3" style={styles.centre}>{part ? part.label : t("of 24 t", "de 24 t")}</Text>
            </>
          )}
        </Meter>
        <View style={styles.charge}>
          <Meter shape="ring" size={148} label={t("Battery", "Batería")} value={charge} tone={charge < 20 ? "bad" : undefined} style={styles.middle} />
          <Slider aria-label={t("Battery", "Batería")} value={charge} onValueChange={setCharge} />
        </View>
      </Example>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Small enough for a row, where the figure is already beside it.", "Lo bastante pequeño para una fila, donde la cifra ya está al lado.")}</Text>
        <RowGroup>
          {([[t("Heron", "Garza"), 91, undefined], [t("Curlew", "Zarapito"), 38, "warn"], [t("The little tender nobody has charged since the summer", "La lanchita que nadie ha cargado desde el verano"), 4, "bad"], [t("Tern", "Charrán"), 0, undefined]] as const).map(([name, left, tone]) => (
            <Row key={name} leading={<Meter shape="ring" size={26} label={name} value={left} tone={tone}>{null}</Meter>} title={name} value={`${left} %`} />
          ))}
        </RowGroup>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  rings: { justifyContent: "space-around", alignItems: "flex-start", gap: 28 },
  centre: { textAlign: "center" },
  charge: { width: 176, maxWidth: "100%", gap: 12, flexGrow: 0 },
  middle: { alignSelf: "center" },
});
