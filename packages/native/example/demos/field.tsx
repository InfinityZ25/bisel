import { useState } from "react";

import { Button, Field, Input, SearchInput, Textarea } from "@bisel/native";
import { CalendarDays } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function FieldDemo() {
  const t = useBoth();
  const [name, setName] = useState("");
  const [asked, setAsked] = useState(false);
  const missing = asked && !name.trim();
  return (
    <>
      <Example column says={t("A label, a field and what to know about it. What's wrong takes the hint's place, says how to put it right, and is read aloud.", "Una etiqueta, un campo y lo que hay que saber de él. Lo que está mal ocupa el lugar de la ayuda, dice cómo arreglarlo y se lee en voz alta.")}>
        <Field label={t("Name on the ticket", "Nombre en el billete")} hint={t("As it is on your papers", "Como está en tus documentos")} error={missing ? t("Write the name of whoever is sailing", "Escribe el nombre de quien viaja") : undefined}>
          <Input value={name} onChangeText={setName} placeholder={t("Ines Marrow", "Inés Marrón")} autoComplete="name" testID="name" />
        </Field>
        <Field label={t("Telephone", "Teléfono")} optional hint={t("Only if the boat is late", "Solo si el barco se retrasa")}>
          <Input keyboardType="phone-pad" autoComplete="tel" />
        </Field>
        <Button variant="primary" onPress={() => setAsked(true)} testID="next">{t("Next", "Siguiente")}</Button>
      </Example>
      <Example column says={t("An icon or a word before it, and a unit or a button after. The whole field can be pressed.", "Un icono o una palabra delante, y una unidad o un botón detrás. Se puede pulsar todo el campo.")}>
        <Field label={t("Day", "Día")}>
          <Input prefix={CalendarDays} defaultValue={t("Thursday, 4 June", "Jueves, 4 de junio")} />
        </Field>
        <Field label={t("Weight of your luggage", "Peso del equipaje")} aside={t("20 at most", "20 como mucho")}>
          <Input inputMode="decimal" defaultValue="14.5" suffix="kg" />
        </Field>
        <SearchInput placeholder={t("Search the crossings", "Buscar travesías")} />
      </Example>
      <Example column says={t("Several lines grow with what's written.", "Varias líneas crecen con lo que se escribe.")}>
        <Field label={t("A note for the crew", "Una nota para la tripulación")} aside="0 / 240">
          <Textarea placeholder={t("A pram, a dog, a cello…", "Un cochecito, un perro, un violonchelo…")} />
        </Field>
      </Example>
      <Example column says={t("Wrong, off, and only to be read.", "Mal, desactivado y solo para leer.")}>
        <Field label={t("Booking", "Reserva")} error={t("There's no booking with that number. It's on your ticket, and has six letters", "No hay ninguna reserva con ese número. Está en tu billete y tiene seis letras")}>
          <Input defaultValue="QTR-41" />
        </Field>
        <Field label={t("Cabin", "Camarote")} disabled hint={t("Opens a week before", "Se abre una semana antes")}>
          <Input placeholder={t("None yet", "Todavía ninguno")} />
        </Field>
        <Field label={t("Pier", "Muelle")}>
          <Input readOnly value={t("North, second gate", "Norte, segunda puerta")} />
        </Field>
      </Example>
    </>
  );
}
