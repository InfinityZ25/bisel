import { useRef, useState } from "react";
import { View } from "react-native";

import { Card, Checkbox, FieldRow, Form, FormField, FormSection, Input, NumberStepper, RadioGroup, Select, SubmitButton, Switch, Text, Textarea } from "@bisel/native";

import { Example, useBoth } from "../parts";

type Guest = { name: string; email: string; bags: string };
type Crossing = { party: string; boat: string; cabin: string; people: number; ready: boolean };

const soon = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function FormDemo() {
  const t = useBoth();
  const [booked, setBooked] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const tries = useRef(0);
  return (
    <>
      <Example column says={t("Checked where it's typed. Send it empty and each says what it needs, and the first takes the keyboard. Its answer goes where it belongs: ines@example.com already has a place.", "Se revisa donde se escribe. Envíalo vacío y cada campo dice lo que falta, y el primero se lleva el teclado. La respuesta va a su sitio: ines@example.com ya tiene plaza.")}>
        <Form
          testID="guest"
          onSubmit={async (guest: Guest) => {
            setBooked(undefined);
            await soon(900);
            if (guest.email === "ines@example.com") return { email: t("Ines already has a place on this boat. Use another address", "Inés ya tiene plaza en este barco. Usa otra dirección") };
            setBooked(guest.name);
          }}
        >
          <FormField name="name" label={t("Name on the ticket", "Nombre en el billete")} hint={t("As it is on your papers", "Como está en tus documentos")} required>
            <Input testID="name" autoComplete="name" />
          </FormField>
          <FormField name="email" label={t("Where the ticket goes", "Dónde te mandamos el billete")} type="email" required>
            <Input testID="email" />
          </FormField>
          <FormField name="bags" label={t("Weight of your luggage", "Peso del equipaje")} aside={t("20 at most", "20 como mucho")} check={(kilos: string) => (Number(kilos.replace(",", ".")) > 20 ? t("The boat takes 20 kg each. Send the rest on the cargo boat", "El barco lleva 20 kg por persona. Envía lo demás en el de carga") : undefined)}>
            <Input testID="bags" inputMode="decimal" defaultValue="24.5" suffix="kg" />
          </FormField>
          <FormField name="pier" required>
            <Checkbox testID="pier" label={t("I'll be at the pier ten minutes before she sails", "Estaré en el muelle diez minutos antes de zarpar")} />
          </FormField>
          <SubmitButton testID="book">{t("Book it", "Reservar")}</SubmitButton>
        </Form>
        {booked !== undefined && <Text size="small" tone="good">{t(`Done. ${booked} sails at 07:15.`, `Hecho. ${booked} zarpa a las 07:15.`)}</Text>}
      </Example>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("A long one, in sections. The words go beside the fields where there's room, and above them on a phone.", "Uno largo, en secciones. Las palabras van al lado de los campos donde hay sitio, y encima en un teléfono.")}</Text>
        <Card>
          <Form
            testID="party"
            style={{ gap: 24 }}
            failure={t("There's no line to the harbour. What you wrote is still here. Try again", "No hay línea con el puerto. Lo que escribiste sigue aquí. Inténtalo otra vez")}
            onSubmit={async (crossing: Crossing) => {
              setSaved(undefined);
              await soon(700);
              tries.current += 1;
              if (tries.current === 1) throw new Error("No line");
              setSaved(crossing.party);
            }}
          >
            <FormSection title={t("The party", "El grupo")} description={t("What the crew sees on their list.", "Lo que ve la tripulación en su lista.")}>
              <FormField name="party" label={t("What you call yourselves", "Cómo os llamáis")} required>
                <Input testID="party-name" defaultValue={t("The Marrow wedding", "La boda de los Marrón")} />
              </FormField>
              <FieldRow least={130}>
                <FormField name="boat" label={t("Boat", "Barco")}>
                  <Select defaultValue="heron" options={[{ value: "heron", label: t("The Heron", "La Garza") }, { value: "plover", label: t("The Plover", "El Chorlito") }]} />
                </FormField>
                <FormField name="people" label={t("How many", "Cuántos")}>
                  <NumberStepper defaultValue={12} min={1} max={40} />
                </FormField>
              </FieldRow>
            </FormSection>
            <FormSection title={t("On board", "A bordo")} description={t("We ring the day before.", "Llamamos el día antes.")}>
              <FormField name="cabin" label={t("Where you'll sit", "Dónde os sentaréis")} required>
                <RadioGroup options={[{ value: "deck", label: t("On deck, if it's dry", "En cubierta, si no llueve") }, { value: "saloon", label: t("In the saloon", "En el salón") }]} />
              </FormField>
              <FormField name="note" label={t("A note for the crew", "Una nota para la tripulación")} optional>
                <Textarea placeholder={t("A pram, a dog, a cello…", "Un cochecito, un perro, un violonchelo…")} rows={2} />
              </FormField>
              <FormField name="ready">
                <Switch label={t("Tell all of us when she's late", "Avisad a todos si se retrasa")} defaultChecked />
              </FormField>
            </FormSection>
            <SubmitButton testID="save" />
          </Form>
          {saved !== undefined && <Text size="small" tone="good" style={{ marginTop: 16 }}>{t(`Saved. The crew expects ${saved}.`, `Guardado. La tripulación espera a ${saved}.`)}</Text>}
        </Card>
      </View>
    </>
  );
}
