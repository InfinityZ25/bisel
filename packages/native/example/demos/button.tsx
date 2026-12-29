import { useState } from "react";
import { StyleSheet } from "react-native";

import { Button, IconButton, ToggleButton } from "@bisel/native";
import { CalendarDays, Check, Pin, Plus, Search, Star, Trash2 } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function ButtonDemo() {
  const t = useBoth();
  const [seats, setSeats] = useState(2);
  const [sent, setSent] = useState<"no" | "going" | "yes">("no");
  const [on, setOn] = useState<Record<string, boolean>>({ window: true });
  const send = () => {
    setSent("going");
    setTimeout(() => setSent("yes"), 1400);
    setTimeout(() => setSent("no"), 3400);
  };
  return (
    <>
      <Example says={t("One primary to a view. The rest are secondary, or ghost where they repeat. Red starts something that can't be undone.", "Un botón principal por vista. Los demás son secundarios, o invisibles donde se repiten. El rojo empieza algo que no se puede deshacer.")}>
        <Button variant="primary">{t("Book the boat", "Reservar el barco")}</Button>
        <Button>{t("Ask the skipper", "Preguntar al patrón")}</Button>
        <Button variant="ghost">{t("Not today", "Hoy no")}</Button>
        <Button variant="danger">{t("Cancel the trip", "Cancelar el viaje")}</Button>
      </Example>
      <Example says={t("Three sizes, and none of them under 44 points.", "Tres tamaños, y ninguno baja de 44 puntos.")}>
        <Button size="sm">{t("Small", "Pequeño")}</Button>
        <Button>{t("Medium", "Mediano")}</Button>
        <Button size="lg">{t("Large", "Grande")}</Button>
      </Example>
      <Example says={t("While it works it says so, and takes no more presses. New words take the place of the old, and the button their width.", "Mientras trabaja lo dice, y no admite más pulsaciones. Las palabras nuevas ocupan el lugar de las anteriores, y el botón su anchura.")}>
        <Button variant="primary" icon={sent === "yes" ? Check : CalendarDays} loading={sent === "going"} onPress={send} testID="send">
          {sent === "no" ? t("Send", "Enviar") : sent === "going" ? t("Sending…", "Enviando…") : t("Sent to the harbour", "Enviado al puerto")}
        </Button>
        <Button icon={Plus} onPress={() => setSeats(seats + 1)}>{t(`${seats} seats, add one`, `${seats} plazas, añadir una`)}</Button>
      </Example>
      <Example says={t("An icon by itself has a name, which is read aloud. The smallest is for inside of a field, and a finger still finds it.", "Un icono solo tiene nombre, que se lee en voz alta. El más pequeño es para dentro de un campo, y el dedo lo encuentra igual.")}>
        <IconButton icon={Search} label={t("Search", "Buscar")} />
        <IconButton icon={CalendarDays} label={t("Calendar", "Calendario")} variant="secondary" />
        <IconButton icon={Plus} label={t("Add a crossing", "Añadir una travesía")} variant="primary" />
        <IconButton icon={Trash2} label={t("Delete", "Eliminar")} variant="danger" />
        <IconButton icon={Star} label={t("Favourite", "Favorita")} pressed={Boolean(on.star)} variant="secondary" onPress={() => setOn({ ...on, star: !on.star })} />
        <IconButton icon={Plus} label={t("Add", "Añadir")} size="xs" />
      </Example>
      <Example says={t("On or off, and still a button. On, it's pressed in and stays there.", "Encendido o apagado, y sigue siendo un botón. Encendido, queda hundido.")}>
        <ToggleButton pressed={Boolean(on.window)} onPressedChange={(window) => setOn({ ...on, window })}>{t("By the window", "Junto a la ventana")}</ToggleButton>
        <ToggleButton icon={Pin} pressed={Boolean(on.deck)} onPressedChange={(deck) => setOn({ ...on, deck })}>{t("On deck", "En cubierta")}</ToggleButton>
      </Example>
      <Example says={t("Off, and as wide as what it's in.", "Desactivado, y tan ancho como su sitio.")}>
        <Button disabled>{t("Harbour closed", "Puerto cerrado")}</Button>
        <Button variant="primary" disabled>{t("Pay", "Pagar")}</Button>
        <Button variant="primary" size="lg" style={styles.wide}>{t("Leave at seven, from the north pier", "Salir a las siete, desde el muelle norte")}</Button>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({ wide: { width: "100%" } });
