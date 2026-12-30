import { useState } from "react";
import { View } from "react-native";

import { Button, Card, EmptyState, SearchInput, Text } from "@bisel/native";
import { CalendarDays, Search } from "@bisel/native/icons";

import { useBoth } from "../parts";

export function EmptyStateDemo() {
  const t = useBoth();
  const [typed, setTyped] = useState(t("volcano", "volcán"));
  const trips = [t("The lighthouse", "El faro"), t("Low Island", "Isla Baja"), t("The sandbank at low tide", "El banco de arena con marea baja")].filter((trip) => trip.toLowerCase().includes(typed.toLowerCase()));
  return (
    <>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("The first time: what will be here, and how to get it.", "La primera vez: qué habrá aquí y cómo conseguirlo.")}</Text>
        <Card>
          <EmptyState icon={CalendarDays} title={t("No crossings booked", "No hay travesías reservadas")} action={<Button variant="primary" size="sm">{t("Find a crossing", "Buscar una travesía")}</Button>}>
            {t("Book one and its ticket lands here. It works without signal too.", "Reserva una y su billete aparece aquí. También funciona sin cobertura.")}
          </EmptyState>
        </Card>
      </View>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("Nothing found: how to widen the search. Small, for under a field.", "No se encontró nada: cómo ampliar la búsqueda. Pequeño, para debajo de un campo.")}</Text>
        <Card>
          <SearchInput aria-label={t("Search the crossings", "Buscar travesías")} value={typed} onChangeText={setTyped} />
          {trips.length ? <View style={{ gap: 12, paddingTop: 20 }}>{trips.map((trip) => <Text key={trip}>{trip}</Text>)}</View> : (
            <EmptyState size="sm" icon={Search} title={t(`No crossing goes to “${typed}”`, `Ninguna travesía va a «${typed}»`)} action={<Button size="sm" testID="clear-search" onPress={() => setTyped("")}>{t("See them all", "Verlas todas")}</Button>}>
              {t("Try the name of the island, or of the pier.", "Prueba con el nombre de la isla o del muelle.")}
            </EmptyState>
          )}
        </Card>
      </View>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("Only words, where there’s nothing to do but wait.", "Solo palabras, cuando no queda más que esperar.")}</Text>
        <Card><EmptyState size="sm" title={t("Nobody has written yet", "Nadie ha escrito todavía")} /></Card>
      </View>
    </>
  );
}
