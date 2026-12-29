import { useState } from "react";

import { Button, Field, Segmented, Text } from "@bisel/native";
import { CalendarDays, Menu, Monitor, Moon, Sun } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function SegmentedDemo() {
  const t = useBoth();
  const [way, setWay] = useState<"one" | "both">("both");
  const places = [
    { value: "any", label: t("Any", "Cualquiera") },
    { value: "deck", label: t("On deck", "En cubierta") },
    { value: "window", label: t("By a window", "Junto a una ventana") },
    { value: "saloon", label: t("In the saloon", "En el salón") },
    { value: "bar", label: t("Near the bar", "Cerca del bar") },
    { value: "lee", label: t("Out of the wind", "Al abrigo del viento") },
  ];
  return (
    <>
      <Example says={t("Press one, or take the selection along: it's as wide as whatever it's over. The hand is told at each.", "Pulsa una, o lleva la selección: es tan ancha como lo que tiene debajo. La mano nota cada una.")}>
        <Segmented testID="period" label={t("Period", "Periodo")} defaultValue="tide" options={[{ value: "day", label: t("Day", "Día") }, { value: "tide", label: t("Tide", "Marea") }, { value: "season", label: t("Season", "Temporada") }]} />
        <Segmented label={t("Light", "Luz")} options={[{ value: "light", icon: Sun, name: t("Light", "Claro") }, { value: "dark", icon: Moon, name: t("Dark", "Oscuro") }, { value: "system", icon: Monitor, name: t("As the phone is", "Como el teléfono") }]} />
      </Example>
      <Example column says={t("As wide as its place, the segments sharing it. Three sizes.", "Tan ancho como su sitio, que los segmentos se reparten. Tres tamaños.")}>
        {(["sm", "md", "lg"] as const).map((size) => (
          <Segmented key={size} full size={size} label={t("Way", "Trayecto")} value={way} onValueChange={setWay} options={[{ value: "one", label: t("One way", "Solo ida") }, { value: "both", label: t("There and back", "Ida y vuelta") }]} />
        ))}
      </Example>
      <Example column says={t("When there isn't room for them all the row scrolls, and brings the choice into view.", "Cuando no caben todas la fila se desplaza, y trae a la vista la elegida.")}>
        <Segmented testID="where" label={t("Where", "Dónde")} options={places} defaultValue="saloon" />
      </Example>
      <Example column says={t("With icons, in a field, with one that's sold out, and off.", "Con iconos, en un campo, con una agotada, y desactivado.")}>
        <Segmented full label={t("View", "Vista")} options={[{ value: "list", label: t("Crossings", "Travesías"), icon: Menu }, { value: "calendar", label: t("Calendar", "Calendario"), icon: CalendarDays }]} />
        <Field label={t("Class", "Clase")} hint={t("Cabins are gone until Sunday", "No quedan camarotes hasta el domingo")}>
          <Segmented full options={[{ value: "deck", label: t("Deck", "Cubierta") }, { value: "saloon", label: t("Saloon", "Salón") }, { value: "cabin", label: t("Cabin", "Camarote"), disabled: true }]} />
        </Field>
        <Segmented full disabled label={t("Meal", "Comida")} options={[{ value: "none", label: t("None", "Ninguna") }, { value: "fish", label: t("Fish", "Pescado") }, { value: "beans", label: t("Beans", "Alubias") }]} />
      </Example>
      <Example says={t("One by itself, and one whose name doesn't fit.", "Una sola, y una cuyo nombre no cabe.")}>
        <Segmented label={t("Pier", "Muelle")} options={[{ value: "north", label: t("North", "Norte") }]} />
        <Segmented label={t("Boat", "Barco")} options={[{ value: "heron", label: t("Heron, which leaves from the old north pier at low tide", "Garza, que sale del viejo muelle norte con marea baja") }, { value: "curlew", label: t("Curlew", "Zarapito") }]} />
      </Example>
      <Text size="small" tone="ink3">{way === "one" ? t("One seat", "Una plaza") : t("Two seats", "Dos plazas")}</Text>
      <Button size="sm" testID="other-way" onPress={() => setWay(way === "one" ? "both" : "one")} style={{ alignSelf: "flex-start" }}>{t("The other way", "El otro trayecto")}</Button>
    </>
  );
}
