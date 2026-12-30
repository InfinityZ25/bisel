import { useState } from "react";
import { View } from "react-native";

import { Avatar, Badge, Button, NumberStepper, Row, RowGroup, Select, Text } from "@bisel/native";
import { icon, Lock, Sun } from "@bisel/native/icons";

import { useBoth } from "../parts";

/* Lucide's, one line each: an app takes them from lucide-react-native. */
const Bell = icon("M10.268 21a2 2 0 0 0 3.464 0M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326");
const Wind = icon("M12.8 19.6A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2");
const Phone = icon("M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384");
const Globe = icon("M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20");
const LogOut = icon("M16 17l5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4");

export function RowDemo() {
  const t = useBoth();
  const [seen, setSeen] = useState("");
  const [calls, setCalls] = useState(true);
  const [pier, setPier] = useState("north");
  const [asking, setAsking] = useState(false);
  const piers = [
    { id: "north", name: t("North pier, second gate", "Muelle norte, segunda puerta"), note: t("Four minutes from the car park", "A cuatro minutos del aparcamiento") },
    { id: "fish", name: t("Fish market steps", "Escalera de la lonja"), note: t("No step-free way down", "Sin acceso sin escalones") },
    { id: "yard", name: t("Boatyard", "Astillero"), note: t("From October to March", "De octubre a marzo") },
  ];
  return (
    <>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("Most of a phone is rows. One is pressed as a whole, and says what it's set to.", "Casi todo en un teléfono son filas. Cada una se pulsa entera y dice cómo está puesta.")}</Text>
        <RowGroup hint={seen && t(`You pressed ${seen}`, `Has pulsado ${seen}`)}>
          <Row testID="person" leading={<Avatar name="Ines Marrow" size="lg" decorative />} title="Ines Marrow" description={t("Skipper of the Heron", "Patrona del Heron")} chevron onPress={() => setSeen("Ines Marrow")} />
          <Row testID="sign-in" icon={Lock} title={t("Signing in", "Inicio de sesión")} value={t("With a finger", "Con el dedo")} chevron onPress={() => setSeen(t("Signing in", "Inicio de sesión"))} />
          <Select
            defaultValue="en"
            title={t("Language", "Idioma")}
            options={[{ value: "en", label: "English" }, { value: "es", label: "Español" }]}
            trigger={<Row testID="language" icon={Globe} title={t("Language", "Idioma")} chevron="choices" />}
          />
        </RowGroup>
      </View>
      <RowGroup title={t("Tell me when", "Avísame cuando")} hint={t("Between nine and six. Outside of that only the harbour rings.", "Entre las nueve y las seis. Fuera de esas horas solo llama el puerto.")}>
        <Row testID="late" icon={Bell} title={t("The ferry is late", "El ferri se retrasa")} description={t("As soon as the skipper knows", "En cuanto lo sepa el patrón")} defaultChecked />
        <Row icon={Phone} title={t("Someone calls about a crossing", "Alguien llama por una travesía")} checked={calls} onCheckedChange={setCalls} />
        <Row icon={Wind} title={t("The harbour closes for wind", "El puerto cierra por viento")} defaultChecked={false} />
        <Row icon={Sun} title={t("There's a summer timetable", "Hay horario de verano")} description={t("From the first of June", "Desde el primero de junio")} defaultChecked={false} disabled />
      </RowGroup>
      <RowGroup title={t("Where the boat waits", "Dónde espera el barco")} aside={piers.length} role="radiogroup" aria-label={t("Where the boat waits", "Dónde espera el barco")}>
        {piers.map(({ id, name, note }) => <Row key={id} testID={`pier-${id}`} title={name} description={note} selected={id === pier} onPress={() => setPier(id)} />)}
      </RowGroup>
      <RowGroup title={t("The 07:15 to Kelder Sound", "La de las 07:15 a Kelder Sound")}>
        <Row title={t("Boat", "Barco")} value="Heron" />
        <Row title={t("Seats", "Plazas")} value={<Badge tone="warn">{t("Almost full", "Casi lleno")}</Badge>} />
        <Row
          title={t("Bicycles", "Bicicletas")}
          description={t("Six at most", "Seis como mucho")}
          control={<NumberStepper size="sm" aria-label={t("Bicycles", "Bicicletas")} min={0} max={6} defaultValue={2} />}
        />
        <Row title={t("Who sails with you, and what they said they'd bring along for the crossing", "Quién viaja contigo, y qué dijo que llevaría para la travesía")} value={t("Tomas Reed and eleven others", "Tomas Reed y once más")} chevron onPress={() => setSeen("Tomas Reed")} />
        <Row title={t("Ask for the weather", "Pedir el tiempo")} loading={asking} onPress={() => { setAsking(true); setTimeout(() => setAsking(false), 2400); }} testID="weather" />
      </RowGroup>
      <RowGroup hint={t("Until ten minutes before. After that, ring the harbour.", "Hasta diez minutos antes. Después, llama al puerto.")}>
        <Row icon={LogOut} tone="bad" title={t("Give up your seat…", "Ceder tu plaza…")} onPress={() => setSeen(t("Give up your seat", "Ceder tu plaza"))} testID="leave" />
      </RowGroup>
      <RowGroup title={t("Tickets", "Billetes")} aside={<View style={{ marginEnd: -12 }}><Button size="sm" variant="ghost">{t("See all", "Ver todos")}</Button></View>}>
        <Row title={t("Return, two people", "Ida y vuelta, dos personas")} description={t("Used on Thursday", "Usado el jueves")} value="24.00" />
        <Row title={t("Single, with a dog", "Ida, con perro")} description={t("Until the end of June", "Hasta finales de junio")} value="9.50" disabled onPress={() => {}} />
      </RowGroup>
    </>
  );
}
