import { useState } from "react";
import { View } from "react-native";

import { Card, Switch, Text } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function SwitchDemo() {
  const t = useBoth();
  const [calls, setCalls] = useState(true);
  return (
    <>
      <Example says={t("On or off, at once. Press it, or take the thumb across and throw it.", "Encendido o apagado, al momento. Púlsalo, o lleva el botón de un lado a otro y suéltalo con impulso.")}>
        <Switch aria-label={t("Lights", "Luces")} defaultChecked testID="lights" />
        <Switch aria-label={t("Anchor", "Ancla")} />
        <Switch aria-label={t("Engine", "Motor")} disabled />
        <Switch aria-label={t("Pump", "Bomba")} disabled defaultChecked />
      </Example>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("In a list of settings it stands at the end, and the whole row can be pressed.", "En una lista de ajustes va al final, y se puede pulsar toda la fila.")}</Text>
        <Card title={t("Tell me when", "Avísame cuando")}>
          <Switch end label={t("The ferry is late", "El ferri se retrasa")} description={t("As soon as the skipper knows", "En cuanto lo sepa el patrón")} defaultChecked />
          <Switch end label={t("Someone calls about a crossing", "Alguien llama por una travesía")} description={calls ? t("Between nine and six", "Entre las nueve y las seis") : t("Nobody will ring", "No sonará")} checked={calls} onCheckedChange={setCalls} />
          <Switch end label={t("The harbour closes for wind", "El puerto cierra por viento")} />
          <Switch end label={t("There's news of the company", "Hay noticias de la empresa")} disabled />
        </Card>
      </View>
      <Example column says={t("Or before its words, in a form.", "O antes de sus palabras, en un formulario.")}>
        <Switch label={t("Bring a bicycle", "Llevar bicicleta")} description={t("There's room for six on each boat", "Caben seis en cada barco")} />
      </Example>
    </>
  );
}
