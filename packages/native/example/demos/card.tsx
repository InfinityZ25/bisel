import { StyleSheet, View } from "react-native";

import { AvatarGroup, Badge, Button, Card, Count, Facts, IconButton, Person, Stage, Tag, Text, useTheme, Well } from "@bisel/native";
import { MoreHorizontal } from "@bisel/native/icons";

import { useBoth } from "../parts";

export function CardDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const jobs = [
    { name: t("New rubber on the bow", "Goma nueva en la proa"), boat: t("Heron", "Garza"), far: 0.75, says: t("Three quarters done", "Tres cuartos hechos"), kind: t("Hull", "Casco"), crew: ["Idris Kane", "Olu Adeyemi"] },
    { name: t("The bilge pump runs all night and nobody can say why", "La bomba de achique funciona toda la noche y nadie sabe por qué"), boat: t("Curlew", "Zarapito"), far: 0, says: t("Not begun", "Sin empezar"), kind: t("Engine", "Motor"), crew: ["Maren Holt"] },
    { name: t("Life jackets counted", "Chalecos contados"), boat: t("Heron", "Garza"), far: 1, says: t("Done", "Hecho"), kind: t("Safety", "Seguridad"), crew: ["Ines Falk", "Tomás Vidal", "Pilar Soto", "Noémie Laurent", "Idris Kane"] },
  ];
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("One subject on its own surface. What can be done about it is at its end and at its foot.", "Un tema en su propia superficie. Lo que se puede hacer está a su lado y al pie.")}</Text>
        <Card
          title={t("The 09:40 to the lighthouse", "El de las 09:40 al faro")}
          description={t("Curlew, from the north pier", "Zarapito, desde el muelle norte")}
          actions={<IconButton label={t("More about this crossing", "Más de esta travesía")} icon={MoreHorizontal} size="sm" />}
          footer={<><Text size="small" tone="ink2" style={styles.fills}>{t("Boards in 25 minutes", "Embarca en 25 minutos")}</Text><Button size="sm">{t("See who’s aboard", "Ver quién va")}</Button></>}
        >
          <Facts
            items={[
              { label: t("Status", "Estado"), value: <Badge dot tone="warn">{t("Waiting for the tide", "Espera la marea")}</Badge> },
              { label: t("Seats", "Plazas"), value: t("31 of 40", "31 de 40") },
              { label: t("Skipper", "Patrona"), value: <Person name="Maren Holt" role={t("Skipper", "Patrona")} details={t("On the north pier until six", "En el muelle norte hasta las seis")} /> },
              { label: t("Bicycles", "Bicicletas"), value: null },
            ]}
          />
        </Card>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("A well is a recess that holds cards. Its corner is theirs and the space between them, so the two curves run side by side.", "Un hueco guarda tarjetas. Su esquina es la de ellas más el espacio que las separa, y las dos curvas corren a la par.")}</Text>
        <Well style={styles.well}>
          <View style={styles.heading}>
            <Text weight="medium" role="heading">{t("In the boatyard", "En el astillero")}</Text>
            <Count aria-label={t("3 jobs", "3 trabajos")}>{jobs.length}</Count>
          </View>
          {jobs.map(({ name, boat, far, says, kind, crew }) => (
            <Card key={name} title={name} description={boat} actions={<AvatarGroup size="sm" people={crew.map((each) => ({ name: each }))} />}>
              <View style={styles.marks}>
                <View style={styles.stage}><Stage progress={far} /><Text size="small" tone="ink2" style={styles.says}>{says}</Text></View>
                <Tag>{kind}</Tag>
              </View>
            </Card>
          ))}
        </Well>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Facts in a grid, for the top of a record. They take as many columns as fit.", "Los datos en cuadrícula, para lo alto de una ficha. Ocupan las columnas que quepan.")}</Text>
        <Facts layout="grid" items={[{ label: t("Boat", "Barco"), value: t("Heron", "Garza") }, { label: t("Built", "Construido"), value: "1998" }, { label: t("Hours at sea this year", "Horas en el mar este año"), value: t("1,284", "1.284") }, { label: t("Last out of the water", "Última vez en seco"), value: t("14 March", "14 de marzo") }, { label: t("Notes", "Notas"), value: undefined }]} />
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("From edge to edge, for a list with room of its own round each row.", "De borde a borde, para una lista con su propio espacio en cada fila.")}</Text>
        <Card flush title={t("On duty today", "De guardia hoy")} footer={t("Changes at two o’clock", "Cambia a las dos")}>
          {([["Maren Holt", t("Skipper of the Curlew", "Patrona del Zarapito")], ["Idris Kane", t("Engineer", "Mecánico")], ["Noémie Laurent-Vasconcellos de la Torre", t("Tickets", "Billetes")]] as const).map(([name, does], index) => (
            <View key={name} style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
              <Person name={name} role={does} details={t("Radio channel 9", "Canal 9 de la radio")} style={styles.who} />
              <Text size="small" tone="ink3" style={styles.does}>{does}</Text>
            </View>
          ))}
        </Card>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  fills: { flexGrow: 1, flexShrink: 1 },
  well: { gap: 10 },
  heading: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingTop: 6 },
  marks: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  stage: { flexDirection: "row", alignItems: "center", flexShrink: 1, gap: 6 },
  says: { flexShrink: 1 },
  who: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 24, rowGap: 4, minHeight: 52, alignContent: "center", paddingHorizontal: 20, paddingVertical: 10 },
  does: { flexShrink: 1 },
});
