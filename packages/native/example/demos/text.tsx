import { View } from "react-native";

import { Text, type TextSize } from "@bisel/native";
import { CalendarDays, Check, CircleAlert, Search, Star } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function TextDemo() {
  const t = useBoth();
  const sizes: [TextSize, string][] = [
    ["display", t("Nine boats today", "Nueve barcos hoy")],
    ["heading", t("Low Island and back", "Isla Baja, ida y vuelta")],
    ["title", t("The 07:15 crossing", "La travesía de las 07:15")],
    ["body", t("Bring something warm. There's wind on deck, even in June.", "Trae algo de abrigo. Hay viento en cubierta, incluso en junio.")],
    ["small", t("Leaves from the north pier", "Sale del muelle norte")],
    ["caption", t("Changed yesterday", "Cambiado ayer")],
    ["micro", t("Timetable", "Horario")],
  ];
  return (
    <>
      <Example column says={t("Seven sizes. They grow with the phone's own setting.", "Siete tamaños. Crecen con el ajuste del teléfono.")}>
        {sizes.map(([size, words]) => <Text key={size} size={size}>{words}</Text>)}
      </Example>
      <Example column says={t("Ink has three steps, and colours are for what they mean.", "La tinta tiene tres pasos, y los colores son para lo que significan.")}>
        <View style={{ gap: 4 }}>
          <Text>{t("What matters", "Lo que importa")}</Text>
          <Text tone="ink2">{t("Running text", "Texto corrido")}</Text>
          <Text tone="ink3">{t("What can wait", "Lo que puede esperar")}</Text>
          <Text tone="accent" weight="medium">{t("Selected", "Seleccionado")}</Text>
          <Text tone="good">{t("It arrived", "Llegó")}</Text>
          <Text tone="warn">{t("It's late", "Va con retraso")}</Text>
          <Text tone="bad">{t("It was cancelled", "Se canceló")}</Text>
        </View>
        <Text>{t("Some ", "Algunas ")}<Text weight="semibold">{t("words", "palabras")}</Text>{t(" inside of others keep their size.", " dentro de otras conservan su tamaño.")}</Text>
        <View style={{ alignItems: "flex-end" }}>
          <Text tabular>1,111.10</Text>
          <Text tabular>984.75</Text>
        </View>
      </Example>
      <Example says={t("Icons are Lucide's: 1.75 of stroke, and 2.25 for the small ones, so they don't fade.", "Los iconos son de Lucide: 1,75 de trazo, y 2,25 los pequeños, para que no se pierdan.")}>
        <Search size={24} label={t("Search", "Buscar")} />
        <CalendarDays size={18} />
        <Star />
        <CircleAlert />
        <Check size={14} />
      </Example>
    </>
  );
}
