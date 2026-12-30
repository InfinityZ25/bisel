import { useState } from "react";
import { StyleSheet } from "react-native";

import { Button, Field, Input, Sheet, Text, toast, Toaster } from "@bisel/native";

import { Example, useBoth } from "../parts";

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function ToastDemo() {
  const t = useBoth();
  const [open, setOpen] = useState(false);
  const [seats, setSeats] = useState(2);
  const close = () => setOpen(false);

  const send = (works: boolean) =>
    toast
      .promise(wait(1800).then(() => (works ? 3 : Promise.reject(new Error("offline")))), {
        loading: t("Sending the tickets…", "Enviando los billetes…"),
        good: (count) => t(`${count} tickets are on their way to Ines`, `${count} billetes van de camino a Inés`),
        bad: t("No signal. They're kept until there is", "Sin cobertura. Quedan guardados hasta que haya"),
      })
      .catch(() => {});
  const cancel = () =>
    toast(t("Crossing at 07:15 cancelled", "Travesía de las 07:15 cancelada"), {
      action: { label: t("Undo", "Deshacer"), onSelect: () => toast.good(t("It's yours again", "Vuelve a ser tuya")) },
    });
  const news = [
    t("The 09:40 leaves from the north pier", "La de las 09:40 sale del muelle norte"),
    t("Bruno took the seat beside yours", "Bruno ha cogido la plaza junto a la tuya"),
    t("Rough at the headland until noon", "Mar movida en el cabo hasta mediodía"),
    t("Your bicycle is on board", "Tu bicicleta está a bordo"),
  ];
  return (
    <>
      <Example says={t("Say that something happened, from anywhere in your code. The hand is told how it went.", "Cuenta que ha pasado algo, desde cualquier parte del código. La mano nota cómo ha ido.")}>
        <Button testID="plain" onPress={() => toast(t("Boarding starts at ten to seven", "Se embarca a las siete menos diez"))}>{t("Remind me", "Recordármelo")}</Button>
        <Button testID="good" onPress={() => toast.good(t("Booking saved", "Reserva guardada"))}>{t("Save it", "Guardarla")}</Button>
        <Button testID="warn" onPress={() => toast.warn(t("Two seats left", "Quedan dos plazas"), { description: t("Book before the tide turns, at noon.", "Reserva antes de que cambie la marea, a mediodía.") })}>{t("Wait a little", "Esperar un poco")}</Button>
        <Button testID="bad" onPress={() => toast.bad(t("The card was turned down", "La tarjeta ha sido rechazada"))}>{t("Pay", "Pagar")}</Button>
      </Example>

      <Example says={t("One thing to do about it. It stays longer, and gives the time an Android's owner asked for.", "Una cosa que hacer al respecto. Se queda más, y da el tiempo que pida quien usa el Android.")}>
        <Button testID="undo" variant="danger" onPress={cancel}>{t("Cancel the 07:15", "Cancelar la de las 07:15")}</Button>
      </Example>

      <Example says={t("Work that takes a moment: one that waits, and then says how it went. It fits itself to the new words.", "Un trabajo que tarda un momento: una que espera, y luego dice cómo ha ido. Se ajusta a las palabras nuevas.")}>
        <Button testID="work" onPress={() => void send(true)}>{t("Send the tickets", "Enviar los billetes")}</Button>
        <Button testID="fail" variant="ghost" onPress={() => void send(false)}>{t("Send them from the bay", "Enviarlos desde la bahía")}</Button>
      </Example>

      <Example says={t("Several stand behind the newest. Tap them and they spread out, and wait while you read. Throw any of them away, sideways or down.", "Varias se ponen detrás de la última. Tócalas y se separan, y esperan mientras lees. Echa cualquiera, de lado o hacia abajo.")}>
        <Button testID="several" onPress={() => news.forEach((each, index) => setTimeout(() => toast(each, { tone: index === 2 ? "warn" : index === 3 ? "good" : "neutral" }), index * 260))}>{t("Come back from the deck", "Volver de cubierta")}</Button>
        <Button testID="clear" variant="ghost" onPress={() => toast.dismiss()}>{t("Take them all away", "Quitarlas todas")}</Button>
      </Example>

      <Example says={t("It stands clear of a sheet's buttons and of the keyboard, by itself.", "Deja libres los botones de una hoja y el teclado, por sí sola.")}>
        <Button testID="open-sheet" onPress={() => setOpen(true)}>{t("Edit the booking", "Editar la reserva")}</Button>
      </Example>
      <Sheet
        open={open}
        onClose={close}
        title={t("Your booking", "Tu reserva")}
        actions={
          <>
            <Button testID="one-more" onPress={() => { setSeats(seats + 1); toast.good(t(`${seats + 1} seats, side by side`, `${seats + 1} plazas, una junto a otra`)); }}>{t("One more seat", "Una plaza más")}</Button>
            <Button variant="primary" onPress={() => { close(); toast.good(t("Booking saved", "Reserva guardada")); }}>{t("Save it", "Guardarla")}</Button>
          </>
        }
      >
        <Field label={t("Name on the tickets", "Nombre en los billetes")}><Input defaultValue="Ines Marrow" /></Field>
        <Text size="small" tone="ink2" style={styles.seats}>{t(`${seats} seats on the 07:15`, `${seats} plazas en la de las 07:15`)}</Text>
      </Sheet>

      <Example says={t("Words that go on for a while, with something to do.", "Palabras que se alargan, con algo que hacer.")}>
        <Button
          testID="long"
          onPress={() =>
            toast.warn(t("Heron is held at the old north pier until the fog lifts", "La Garza está retenida en el viejo muelle norte hasta que levante la niebla"), {
              description: t("The café on the quay opens early for anyone who's waiting.", "El café del muelle abre temprano para quien esté esperando."),
              action: { label: t("Change boats", "Cambiar de barco"), onSelect: () => toast.good(t("You're on Curlew, at 08:05", "Vas en el Zarapito, a las 08:05")) },
              duration: Infinity,
            })
          }
        >
          {t("Ask about the fog", "Preguntar por la niebla")}
        </Button>
      </Example>
      <Toaster />
    </>
  );
}

const styles = StyleSheet.create({ seats: { marginTop: 12 } });
