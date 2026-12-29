import { useState } from "react";

import { Avatar, Field, Row, RowGroup, Select, type SelectOption } from "@bisel/native";
import { icon, Moon, Sun } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

const Sunrise = icon("M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0");

/** Every place the ferries call at. None of them is on a map. */
const harbours: SelectOption[] = [
  ["Aldermouth", "ALM"], ["Birkness", "BRK"], ["Café Tramuntana, the old quay", "CTR"], ["Coldhaven", "CLH"], ["Dunnet Steps", "DNS"], ["Eastering", "EST"], ["Fallow Bay", "FLB"], ["Garrow Head", "GRH"], ["Hollin Point", "HLP"], ["Inverlay", "INL"],
  ["Kelder Sound", "KLS"], ["Lantern Rock", "LTR"], ["Marrow Quay", "MRQ"], ["Noémie’s Landing", "NML"], ["Oster Light", "OSL"], ["Pellan", "PLN"], ["Quarry Wharf", "QRW"], ["Rook Island", "RKI"], ["Saltmere", "SLM"], ["Tern Skerry", "TRS"], ["Upper Weir", "UPW"], ["Vessary", "VSS"], ["Withy Pool", "WTP"], ["Yarrow Ness", "YRN"],
].map(([label, code]) => ({ value: code!, label: label!, detail: code! }));

const people = ["Ada Lindqvist", "Idris Kane", "Ines Marrow", "Noor Hale", "Olu Adeyemi", "Pilar Soto", "Tomas Reed", "Wren Castell"];
/** Stands in for your server. */
async function findPeople(text: string): Promise<SelectOption[]> {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return people.filter((name) => name.toLowerCase().includes(text.toLowerCase())).map((name) => ({ value: name, label: name, leading: <Avatar name={name} size="sm" decorative /> }));
}

export function SelectDemo() {
  const t = useBoth();
  const [from, setFrom] = useState<string | null>(null);
  const [asked] = useState(true);
  const cabins: SelectOption[] = [
    { value: "deck", label: t("On deck", "En cubierta"), detail: t("With a blanket", "Con manta") },
    { value: "window", label: t("Inside, by the window", "Dentro, junto a la ventana") },
    { value: "bar", label: t("Near the bar", "Cerca del bar"), detail: t("It's loud until ten", "Hay ruido hasta las diez") },
    { value: "cabin", label: t("A cabin of your own", "Un camarote propio"), detail: t("None left for Thursday", "Ninguno libre el jueves"), disabled: true },
  ];
  return (
    <>
      <Example column says={t("Press it and choose from below. A press on its label opens it as well.", "Púlsalo y elige desde abajo. También se abre si pulsas la etiqueta.")}>
        <Field label={t("Where will you sit?", "¿Dónde te sentarás?")} hint={t("You can change it until it sails", "Puedes cambiarlo hasta que salga")}>
          <Select testID="seat" options={cabins} placeholder={t("Choose a place", "Elige un sitio")} />
        </Field>
        <Field label={t("Time of day", "Momento del día")} optional>
          <Select testID="time" clearable defaultValue="night" options={[{ value: "dawn", label: t("First thing", "A primera hora"), icon: Sunrise }, { value: "day", label: t("By day", "De día"), icon: Sun }, { value: "night", label: t("Overnight", "De noche"), icon: Moon }]} />
        </Field>
      </Example>
      <Example column says={t("A long one has a search, where the thumb is. Every word counts, in any order, accents aside: try “noemie”, or “quay old”.", "Una larga tiene buscador, donde está el pulgar. Cuenta cada palabra, en cualquier orden y sin acentos: prueba «noemie» o «quay old».")}>
        <Field label={t("Harbour you sail to", "Puerto de destino")}>
          <Select testID="harbour" options={harbours} defaultValue="VSS" />
        </Field>
        <Field label={t("Who meets you there", "Quién te espera allí")} hint={t("They come from a server, as you write", "Vienen de un servidor, mientras escribes")}>
          <Select testID="person" search={findPeople} selected={{ value: "Tomas Reed", label: "Tomas Reed", leading: <Avatar name="Tomas Reed" size="sm" decorative /> }} defaultValue="Tomas Reed" />
        </Field>
      </Example>
      <Example column says={t("Wrong, and off.", "Mal, y desactivado.")}>
        <Field label={t("Harbour you leave from", "Puerto de salida")} error={asked && !from ? t("Choose where you get on", "Elige dónde subes") : undefined}>
          <Select testID="from" options={harbours.slice(0, 6)} value={from} onValueChange={setFrom} />
        </Field>
        <Field label={t("Boat", "Barco")} disabled hint={t("Known the day before", "Se sabe el día antes")}>
          <Select options={[{ value: "heron", label: "Heron" }]} defaultValue="heron" />
        </Field>
      </Example>
      <RowGroup title={t("In a list of settings", "En una lista de ajustes")}>
        <Select title={t("Home harbour", "Puerto habitual")} options={harbours} defaultValue="KLS" trigger={<Row testID="home" title={t("Home harbour", "Puerto habitual")} chevron="choices" />} />
        <Select title={t("Remind me", "Avisarme")} defaultValue="20" options={[{ value: "10", label: t("Ten minutes before", "Diez minutos antes") }, { value: "20", label: t("Twenty minutes before", "Veinte minutos antes") }, { value: "60", label: t("An hour before", "Una hora antes") }]} trigger={<Row title={t("Remind me", "Avisarme")} chevron="choices" />} />
      </RowGroup>
    </>
  );
}
