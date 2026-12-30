import { useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";

import { Card, Facts, Field, Input, Person, Tabs, Text, useTheme } from "@bisel/native";
import { CalendarDays, FileText, Star } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function TabsDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const [part, setPart] = useState("crossing");
  const months = [t("January", "Enero"), t("February", "Febrero"), t("March", "Marzo"), t("April", "Abril"), t("May", "Mayo"), t("June", "Junio"), t("July", "Julio"), t("August", "Agosto"), t("September", "Septiembre"), t("October", "Octubre"), t("November", "Noviembre"), t("December", "Diciembre")];
  const boats = ["Heron", "Curlew", "Tern"];
  return (
    <>
      <View style={styles.example}>
        <Text size="small" tone="ink2">{t("Parts of one thing, in the same place. Press one, or pull the next panel in with a finger: the line goes along. The page makes room for its height.", "Partes de una misma cosa, en el mismo sitio. Pulsa una, o tira del panel siguiente con un dedo: la línea va con él. La página hace sitio a su altura.")}</Text>
        <Tabs
          testID="booking"
          label={t("Booking 0142", "Reserva 0142")}
          value={part}
          onValueChange={setPart}
          items={[
            { value: "crossing", label: t("Crossing", "Travesía"), content: <Facts items={[{ label: t("From", "Desde"), value: t("North pier", "Muelle norte") }, { label: t("To", "Hasta"), value: t("Cork Island", "Isla Corcho") }, { label: t("Leaves", "Sale"), value: "07:15" }, { label: t("Takes", "Tarda"), value: "50 min" }]} /> },
            { value: "aboard", label: t("Aboard", "A bordo"), count: 3, content: <View style={styles.people}><Person name="Ines Marrow" details={t("Seat 12, by the window", "Plaza 12, junto a la ventana")} /><Person name="Bruno Tallis" details={t("Seat 13", "Plaza 13")} /><Person name="Odile Farrow" details={t("Seat 14, with a bicycle", "Plaza 14, con bicicleta")} /></View> },
            { value: "luggage", label: t("Luggage", "Equipaje"), count: 2, content: <Text tone="ink2">{t("Two bags in the hold, 14 kilos each. The bicycle goes on last and comes off first.", "Dos bolsas en la bodega, de 14 kilos cada una. La bicicleta sube la última y baja la primera.")}</Text> },
          ]}
        />
      </View>
      <View style={styles.example}>
        <Text size="small" tone="ink2">{t("More of them than fit. The row scrolls, fades where there's more, and brings the chosen one to the middle.", "Más de las que caben. La fila se desplaza, se desvanece donde hay más, y trae la elegida al medio.")}</Text>
        <Tabs testID="months" label={t("Crossings in 2027", "Travesías en 2027")} defaultValue="4" items={months.map((month, index) => ({ value: String(index), label: month, content: <Text tone="ink2">{t(`${(index * 5) % 7 + 2} crossings a day in ${month}.`, `${(index * 5) % 7 + 2} travesías al día en ${month.toLowerCase()}.`)}</Text> }))} />
      </View>
      <Example column says={t("On a card, with icons. What was typed in one is kept while another is shown.", "En una tarjeta, con iconos. Lo escrito en una se guarda mientras se ve otra.")}>
        <Tabs
          testID="notes"
          keepMounted
          ground={colors.surface}
          label={t("About this crossing", "Sobre esta travesía")}
          items={[
            { value: "note", label: t("Note", "Nota"), icon: FileText, content: <Field label={t("For the crew", "Para la tripulación")}><Input placeholder={t("A pram, a dog, a bad knee", "Un cochecito, un perro, una rodilla mala")} /></Field> },
            { value: "days", label: t("Days", "Días"), icon: CalendarDays, content: <Text tone="ink2">{t("Every weekday until the clocks change.", "Todos los días laborables hasta que cambie la hora.")}</Text> },
            { value: "stars", label: t("Stars", "Estrellas"), icon: Star, content: <Text tone="ink2">{t("Four and a half, from 212 people. Most of them mention the soup.", "Cuatro y media, de 212 personas. La mayoría habla de la sopa.")}</Text> },
          ]}
        />
      </Example>
      <View style={styles.example}>
        <Text size="small" tone="ink2">{t("As tall as its place, with lists that scroll by themselves.", "Tan alto como su sitio, con listas que se desplazan solas.")}</Text>
        <Card flush>
          <View style={styles.screen}>
            <Tabs
              fill
              testID="boats"
              ground={colors.surface}
              label={t("Boats", "Barcos")}
              items={boats.map((boat, at) => ({
                value: boat,
                label: boat,
                content: (
                  <FlatList
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                    data={Array.from({ length: 16 }, (_, index) => index)}
                    keyExtractor={String}
                    renderItem={({ item }) => (
                      <View style={[styles.line, item > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                        <Text tabular weight="medium">{`${String(6 + item).padStart(2, "0")}:${["15", "05", "40"][at]}`}</Text>
                        <Text size="small" tone="ink3">{(item + at) % 3 ? t("Seats left", "Quedan plazas") : t("Almost full", "Casi lleno")}</Text>
                      </View>
                    )}
                  />
                ),
              }))}
            />
          </View>
        </Card>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  example: { gap: 10 },
  people: { gap: 16 },
  screen: { height: 280, paddingHorizontal: 20, paddingTop: 4 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
});
