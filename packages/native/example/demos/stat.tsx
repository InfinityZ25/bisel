import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Delta, Meter, Notice, Row, RowGroup, Stat, StatGrid, Text } from "@bisel/native";

import { useBoth } from "../parts";

export function StatDemo() {
  const t = useBoth();
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState("sea");
  const [opened, setOpened] = useState(false);
  const months = [
    { of: t("December", "diciembre"), on: t("on November", "frente a noviembre"), taken: t("$18,420", "18.420 $"), more: 0.124, hours: 312, harder: -0.041, late: 2, later: -0.5 },
    { of: t("November", "noviembre"), on: t("on October", "frente a octubre"), taken: t("$16,390", "16.390 $"), more: -0.082, hours: 325, harder: 0.063, late: 4, later: 0.333 },
    { of: t("October", "octubre"), on: t("on September", "frente a septiembre"), taken: t("$17,850", "17.850 $"), more: 0.057, hours: 306, harder: 0, late: 3, later: -0.25 },
  ];
  const month = months[at]!;
  const crossings = {
    boarding: [[t("Curlew to the lighthouse", "Zarapito, al faro"), t("Leaves at 09:40", "Sale a las 09:40"), t("North pier", "Muelle norte")]],
    sea: [[t("Heron to Saltholm", "Garza, a Saltholm"), t("Half-way across", "A mitad de camino"), "10:05"], [t("Petrel to the islands", "Petrel, a las islas"), t("Past the buoy", "Pasada la boya"), "10:20"], [t("Dunlin, back empty", "Correlimos, de vuelta y vacío"), t("In sight of the pier", "A la vista del muelle"), "09:55"]],
    late: [[t("Tern to Saltholm", "Charrán, a Saltholm"), t("Waiting for the tide", "Espera la marea"), t("25 min", "25 min")]],
  } as Record<string, [string, string, string][]>;
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("One figure and its name. The arrow says which way it went; the colour, whether that’s good. Another month rolls them over, and an arrow that changes its mind turns round.", "Una cifra y su nombre. La flecha dice hacia dónde fue; el color, si eso es bueno. Otro mes las hace girar, y una flecha que cambia de idea da la vuelta.")}</Text>
        <StatGrid>
          <Stat label={t(`Tickets in ${month.of}`, `Billetes en ${month.of}`)} value={month.taken} note={<Delta value={month.more}>{month.on}</Delta>} />
          <Stat label={t("Hours at sea", "Horas en el mar")} value={month.hours} note={<Delta value={month.harder}>{month.on}</Delta>} />
          <Stat label={t("Late crossings", "Travesías con retraso")} value={month.late} note={<Delta value={month.later} lowerIsBetter>{month.on}</Delta>} />
        </StatGrid>
        <Button size="sm" testID="before" style={styles.start} onPress={() => setAt((at + 1) % months.length)}>{at === months.length - 1 ? t("Back to December", "Volver a diciembre") : t("The month before", "El mes anterior")}</Button>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Figures that choose what’s under them. The mark slides from one to the next.", "Cifras que eligen lo que hay debajo. La marca se desliza de una a otra.")}</Text>
        <StatGrid>
          <Stat testID="boarding" label={t("Boarding", "Embarcando")} value={1} active={shown === "boarding"} onSelect={() => setShown("boarding")} />
          <Stat testID="sea" label={t("At sea", "En el mar")} value={3} active={shown === "sea"} onSelect={() => setShown("sea")} />
          <Stat testID="late" label={t("Late", "Con retraso")} value={1} tone="warn" active={shown === "late"} onSelect={() => setShown("late")} />
          <Stat testID="home" label={t("In for the night", "Ya en puerto")} value={0} active={shown === "home"} onSelect={() => setShown("home")} />
        </StatGrid>
        {crossings[shown] ? <RowGroup>{crossings[shown].map(([title, description, value]) => <Row key={title} title={title} description={description} value={value} />)}</RowGroup> : <Notice title={t("Nobody’s in yet", "Aún no hay nadie")}>{t("The last one is due at twenty past ten.", "El último llega a las diez y veinte.")}</Notice>}
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Something beside it, and a press that opens what the figure is made of.", "Con algo al lado, y una pulsación que abre de qué está hecha la cifra.")}</Text>
        <Stat
          testID="fuel"
          label={t("Diesel in the tanks", "Gasóleo en los depósitos")}
          value={t("6,240 l", "6.240 l")}
          note={opened ? t("Heron 2,900 l, Curlew 2,140 l, Tern 1,200 l", "Garza 2.900 l, Zarapito 2.140 l, Charrán 1.200 l") : t("Enough until Thursday", "Hay hasta el jueves")}
          aside={<Meter shape="ring" size={56} label={t("Of what fits", "De lo que cabe")} value={52} />}
          onPress={() => setOpened(!opened)}
        />
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("A name that doesn’t fit takes another line. A figure is whole or it’s wrong, so a long one is drawn smaller.", "Un nombre que no cabe ocupa otra línea. Una cifra está entera o está mal, así que una larga se dibuja más pequeña.")}</Text>
        <StatGrid>
          <Stat label={t("Everything the company has taken since it began", "Todo lo que la compañía ha ingresado desde que empezó")} value={t("$1,248,920,417.50", "1.248.920.417,50 $")} />
          <Stat label={t("Next inspection", "Próxima inspección")} ticker={false} value={t("Thursday 14 March", "Jueves 14 de marzo")} note={t("At the boatyard", "En el astillero")} />
        </StatGrid>
      </View>
    </>
  );
}

const styles = StyleSheet.create({ block: { gap: 12 }, start: { alignSelf: "flex-start" } });
