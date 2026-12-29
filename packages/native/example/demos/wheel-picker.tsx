import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Field, Row, RowGroup, Sheet, Text, Ticker, WheelPicker, WheelPickerGroup } from "@bisel/native";

import { Example, useBoth } from "../parts";

const two = (count: number, by = 1) => Array.from({ length: count }, (_, index) => String(index * by).padStart(2, "0"));
const [hours, fives, minutes] = [two(24), two(12, 5), two(60)];

export function WheelPickerDemo() {
  const t = useBoth();
  const [[hour, minute], setLeaves] = useState(["07", "30"]);
  const [watch, setWatch] = useState(["01", "45"]);
  const [asked, setAsked] = useState(watch);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("eight");
  const knots = [
    { value: "bowline", label: t("Bowline", "As de guía") },
    { value: "cleat", label: t("Cleat hitch", "Vuelta de cornamusa") },
    { value: "clove", label: t("Clove hitch", "Ballestrinque") },
    { value: "eight", label: t("Figure of eight", "Ocho") },
    { value: "reef", label: t("Reef knot", "Nudo de rizo") },
    { value: "rolling", label: t("Rolling hitch", "Vuelta mordida") },
    { value: "bend", label: t("Sheet bend", "Vuelta de escota") },
  ];
  const long = `${Number(watch[0])} h ${watch[1]} min`;
  return (
    <>
      <Example column says={t("Throw it, and catch it on its way if it goes too far. It always stops on a row, and the hand feels each go by. These two share a band and go round and round.", "Lánzala, y atrápala por el camino si se pasa. Siempre para en una fila, y la mano nota cada una. Estas dos comparten la banda y dan vueltas sin fin.")}>
        <View style={styles.time}>
          <View style={styles.said}>
            <Text size="small" tone="ink3" style={styles.words}>{t("The first boat leaves at", "El primer barco sale a las")}</Text>
            <Ticker size="display" testID="leaves" style={styles.middle}>{`${hour}:${minute}`}</Ticker>
            <View style={styles.row}>
              <Button size="sm" testID="early" onPress={() => setLeaves(["06", "00"])}>{t("Early", "Pronto")}</Button>
              <Button size="sm" testID="late" onPress={() => setLeaves(["09", "15"])}>{t("Late", "Tarde")}</Button>
            </View>
          </View>
          <WheelPickerGroup label={t("The first boat leaves at", "El primer barco sale a las")}>
            <WheelPicker testID="hour" label={t("Hour", "Hora")} loop options={hours} unit="h" value={hour} onValueChange={(next) => setLeaves((now) => [next, now[1]!])} />
            <WheelPicker testID="minute" label={t("Minutes", "Minutos")} loop options={fives} unit="min" value={minute} onValueChange={(next) => setLeaves((now) => [now[0]!, next])} />
          </WheelPickerGroup>
        </View>
      </Example>
      <Example column says={t("A short list, with an end that gives a little. Press a row and it comes to the middle. It's saved once, when it rests.", "Una lista corta, con un extremo que cede un poco. Pulsa una fila y viene al centro. Se guarda una vez, cuando para.")}>
        <Field label={t("Knot for today's lesson", "Nudo para la clase de hoy")} hint={t(`Saved: ${knots.find(({ value }) => value === saved)?.label}`, `Guardado: ${knots.find(({ value }) => value === saved)?.label}`)}>
          <WheelPicker testID="knot" options={knots} defaultValue="eight" onValueCommit={setSaved} style={styles.wide} />
        </Field>
      </Example>
      <Example column says={t("Fewer rows where there's little room, and none that turn while it's closed.", "Menos filas donde hay poco sitio, y ninguna que gire mientras está cerrado.")}>
        <WheelPickerGroup label={t("Deliver the ice", "Entregar el hielo")}>
          <WheelPicker rows={3} label={t("Day", "Día")} options={[t("Monday", "Lunes"), t("Tuesday", "Martes"), t("Wednesday", "Miércoles"), t("Thursday", "Jueves"), t("Friday", "Viernes")]} defaultValue={t("Wednesday", "Miércoles")} />
          <WheelPicker rows={3} label={t("Part of the day", "Parte del día")} options={[t("morning", "mañana"), t("afternoon", "tarde"), t("evening", "noche")]} defaultValue={t("afternoon", "tarde")} />
        </WheelPickerGroup>
        <Field label={t("Boats on the slip", "Barcos en la rampa")} disabled>
          <WheelPicker rows={3} options={["1", "2", "3"]} defaultValue="2" />
        </Field>
      </Example>
      <RowGroup hint={t("In a sheet, for something that's set now and then. The finger turns the wheel and doesn't bring the sheet down.", "En una hoja, para algo que se ajusta de vez en cuando. El dedo gira la rueda y no baja la hoja.")}>
        <Row title={t("Wake the next watch", "Despertar al siguiente turno")} value={t(`in ${long}`, `en ${long}`)} chevron="choices" testID="open-watch" onPress={() => { setAsked(watch); setOpen(true); }} />
      </RowGroup>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("Wake the next watch in", "Despertar al siguiente turno en")} actions={<Button variant="primary" style={styles.grows} onPress={() => { setWatch(asked); setOpen(false); }}>{t("Set it", "Ajustarlo")}</Button>}>
        <WheelPickerGroup label={t("Wake the next watch in", "Despertar al siguiente turno en")} style={styles.stretch}>
          <WheelPicker testID="watch-hours" label={t("Hours", "Horas")} loop options={hours} unit="h" value={asked[0]} onValueChange={(next) => setAsked((now) => [next, now[1]!])} />
          <WheelPicker testID="watch-minutes" label={t("Minutes", "Minutos")} loop options={minutes} unit="min" value={asked[1]} onValueChange={(next) => setAsked((now) => [now[0]!, next])} />
        </WheelPickerGroup>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-evenly", gap: 20 },
  said: { alignItems: "center", maxWidth: "100%" },
  words: { textAlign: "center" },
  middle: { alignSelf: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 12 },
  wide: { width: 240 },
  stretch: { alignSelf: "stretch" },
  grows: { flexGrow: 1 },
});
