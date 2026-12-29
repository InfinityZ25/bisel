import { useState } from "react";

import { Button, ConfirmDialog, Dialog, Field, Input } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function DialogDemo() {
  const t = useBoth();
  const [open, setOpen] = useState<"name" | "delete" | "fails" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <Example says={t("In the middle, because it's a question. While the work runs nothing closes it.", "En el centro, porque es una pregunta. Mientras trabaja, nada lo cierra.")}>
        <Button onPress={() => setOpen("name")} testID="open-name">{t("Rename the boat", "Cambiar el nombre")}</Button>
        <Button variant="danger" onPress={() => setOpen("delete")} testID="open-delete">{t("Delete the route", "Eliminar la ruta")}</Button>
        <Button variant="ghost" onPress={() => setOpen("fails")} testID="open-fails">{t("One that fails", "Uno que falla")}</Button>
      </Example>
      <Dialog open={open === "name"} onClose={close} title={t("Rename the boat", "Cambiar el nombre del barco")} description={t("It's painted on the stern, so choose with care.", "Se pinta en la popa, así que elige con calma.")} actions={<><Button variant="ghost" onPress={close}>{t("Cancel", "Cancelar")}</Button><Button variant="primary" onPress={close}>{t("Rename it", "Cambiarlo")}</Button></>}>
        <Field label={t("Name", "Nombre")}><Input defaultValue="Heron" autoFocus /></Field>
      </Dialog>
      <ConfirmDialog
        open={open === "delete"}
        onClose={close}
        tone="danger"
        title={t("Delete the route to Low Island?", "¿Eliminar la ruta a Isla Baja?")}
        description={t("Its timetable goes with it. This can't be undone.", "Su horario desaparece con ella. No se puede deshacer.")}
        confirmLabel={t("Delete it", "Eliminarla")}
        onConfirm={() => new Promise((done) => setTimeout(done, 1200))}
      />
      <ConfirmDialog
        open={open === "fails"}
        onClose={close}
        title={t("Send the timetable?", "¿Enviar el horario?")}
        confirmLabel={t("Send it", "Enviarlo")}
        onConfirm={() => new Promise((_, fail) => setTimeout(() => fail(new Error(t("The harbour didn't answer. Try again in a minute.", "El puerto no respondió. Prueba en un minuto."))), 900))}
      />
    </>
  );
}
