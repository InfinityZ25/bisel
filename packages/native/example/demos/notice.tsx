import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, Notice, Text } from "@bisel/native";

import { useBoth } from "../parts";

export function NoticeDemo() {
  const t = useBoth();
  const [open, setOpen] = useState(true);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Something to know before going on. What just happened is a toast.", "Algo que saber antes de seguir. Lo que acaba de pasar es un aviso breve.")}</Text>
        <View style={styles.list}>
          <Notice>{t("No crossings from 24 December to 6 January.", "No hay travesías del 24 de diciembre al 6 de enero.")}</Notice>
          <Notice tone="accent" title={t("The summer timetable is here", "Ya está el horario de verano")}>{t("Two more crossings a day from the first of June.", "Dos travesías más al día desde el uno de junio.")}</Notice>
          <Notice tone="highlight" title={t("You can now take a kayak", "Ya puedes llevar un kayak")}>{t("Choose it beside the number of seats.", "Elígelo junto al número de plazas.")}</Notice>
          <Notice tone="good">{t("The deposit arrived.", "Ha llegado la señal.")}</Notice>
          <Notice tone="warn" title={t("The 09:40 leaves late", "El de las 09:40 sale tarde")} action={<Button size="sm">{t("Take the 11:20", "Ir a las 11:20")}</Button>}>{t("The tide won’t let it past the sandbank before ten.", "La marea no lo deja pasar el banco de arena antes de las diez.")}</Notice>
          <Notice tone="bad" title={t("Your card was turned down", "Han rechazado tu tarjeta")}>{t("Nothing was charged. Check the date on it, or pay with another one.", "No se ha cobrado nada. Revisa su fecha o paga con otra.")}</Notice>
        </View>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("One that’s put away once it’s read. The page makes room for it, and closes up after it.", "Una que se quita al leerla. La página le hace sitio y se cierra tras ella.")}</Text>
        <View>
          <Notice open={open} onDismiss={() => setOpen(false)} tone="accent" title={t("The north pier closes on Friday", "El muelle norte cierra el viernes")} style={styles.over}>{t("Boats leave from the slipway until then.", "Hasta entonces los barcos salen de la rampa.")}</Notice>
          <Card title={t("Low Island, there and back", "Isla Baja, ida y vuelta")} description={t("Leaves on Tuesday at ten", "Sale el martes a las diez")} footer={<Button size="sm" testID="again" disabled={open} onPress={() => setOpen(true)}>{t("Show the notice again", "Mostrar el aviso otra vez")}</Button>} />
        </View>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("One that says what went wrong, where it went wrong. It’s read aloud as it appears.", "Una que dice qué falló, donde falló. Se lee en voz alta al aparecer.")}</Text>
        <Card title={t("Pay for two seats", "Pagar dos plazas")} description={t("$48.00", "48,00 $")}>
          <Notice open={failed} tone="bad" title={t("The harbour didn’t answer", "El puerto no responde")} style={styles.over}>{t("Your seats are held for ten minutes. Try again when you have signal.", "Guardamos tus plazas diez minutos. Inténtalo cuando tengas cobertura.")}</Notice>
          <Button variant="primary" testID="pay" onPress={() => setFailed(!failed)}>{failed ? t("Try again", "Intentarlo otra vez") : t("Pay $48.00", "Pagar 48,00 $")}</Button>
        </Card>
      </View>
    </>
  );
}

const styles = StyleSheet.create({ block: { gap: 10 }, list: { gap: 12 }, over: { marginBottom: 12 } });
