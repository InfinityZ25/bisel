import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, ConfirmDialog, Field, Input, Press, Sheet, Switch, Text, useTheme } from "@bisel/native";
import { Check } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function SheetDemo() {
  const t = useBoth();
  const { colors } = useTheme();
  const [open, setOpen] = useState<"seat" | "half" | "form" | null>(null);
  const [sure, setSure] = useState(false);
  const [seat, setSeat] = useState(1);
  const close = () => setOpen(null);
  const seats = [t("On deck, forward", "En cubierta, delante"), t("On deck, aft", "En cubierta, detrás"), t("Inside, by the window", "Dentro, junto a la ventana"), t("Inside, near the bar", "Dentro, cerca del bar")];
  return (
    <>
      <Example says={t("It comes from below, where the thumb is. Throw it down to be rid of it, or catch it on its way.", "Viene de abajo, donde está el pulgar. Échala hacia abajo para quitarla, o atrápala por el camino.")}>
        <Button onPress={() => setOpen("seat")} testID="open-seat">{t("Choose a seat", "Elegir asiento")}</Button>
        <Button onPress={() => setOpen("half")} testID="open-half">{t("Every crossing", "Todas las travesías")}</Button>
        <Button onPress={() => setOpen("form")} testID="open-form">{t("Edit the booking", "Editar la reserva")}</Button>
      </Example>

      <Sheet open={open === "seat"} onClose={close} title={t("Where will you sit?", "¿Dónde te sentarás?")} flush>
        {seats.map((each, index) => (
          <Press key={each} role="radio" aria-checked={seat === index} sinks={false} ringInside tint={colors.surface3} onPress={() => { setSeat(index); close(); }} style={styles.row}>
            <Text weight={seat === index ? "medium" : "regular"} style={styles.words}>{each}</Text>
            {seat === index && <Check color={colors.accentInk} strokeWidth={2.25} />}
          </Press>
        ))}
      </Sheet>

      <Sheet open={open === "half"} onClose={close} title={t("Crossings today", "Travesías de hoy")} description={t("Pull it up for the rest", "Súbela para ver el resto")} detents={[0.5, 1]} flush actions={<Button variant="primary" onPress={close} style={styles.wide}>{t("Book the next one", "Reservar la próxima")}</Button>}>
        {Array.from({ length: 18 }, (_, index) => (
          <View key={index} style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <Text tabular weight="medium" style={styles.words}>{`${String(6 + index).padStart(2, "0")}:15`}</Text>
            <Text size="small" tone="ink3">{index % 3 === 1 ? t("Almost full", "Casi lleno") : t("Seats left", "Quedan plazas")}</Text>
          </View>
        ))}
      </Sheet>

      <Sheet open={open === "form"} onClose={close} title={t("Your booking", "Tu reserva")} dismissible={false} actions={<><Button variant="danger" onPress={() => setSure(true)} testID="cancel-trip">{t("Cancel it", "Cancelarla")}</Button><Button variant="primary" onPress={close}>{t("Save it", "Guardarla")}</Button></>}>
        <View style={styles.form}>
          <Field label={t("Name on the ticket", "Nombre en el billete")}><Input defaultValue="Ines Marrow" /></Field>
          <Field label={t("Luggage", "Equipaje")} hint={t("In kilos", "En kilos")}><Input defaultValue="14" inputMode="numeric" /></Field>
          <Switch end label={t("Bring a bicycle", "Llevar bicicleta")} />
        </View>
        {/* What opens over a sheet goes inside of it. */}
        <ConfirmDialog
          open={sure}
          onClose={() => setSure(false)}
          tone="danger"
          title={t("Cancel the crossing at 07:15?", "¿Cancelar la travesía de las 07:15?")}
          description={t("Your seat goes to someone else. You'll have your money back by Friday.", "Tu plaza será de otra persona. Tendrás tu dinero el viernes.")}
          confirmLabel={t("Cancel it", "Cancelarla")}
          cancelLabel={t("Keep it", "Mantenerla")}
          onConfirm={() => new Promise<void>((done) => setTimeout(done, 1200)).then(close)}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 20, paddingVertical: 8 },
  words: { flex: 1 },
  wide: { flexGrow: 1 },
  form: { gap: 16 },
});
