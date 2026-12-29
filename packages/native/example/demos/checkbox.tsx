import { useState } from "react";
import { View } from "react-native";

import { Button, Card, Checkbox, Text } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function CheckboxDemo() {
  const t = useBoth();
  const crossing = [t("Life jackets, forty of them", "Chalecos salvavidas, cuarenta"), t("The radio answers", "La radio responde"), t("Fuel for there and back", "Combustible para ir y volver")];
  const [done, setDone] = useState([0]);
  const [agreed, setAgreed] = useState(false);
  const [asked, setAsked] = useState(false);
  return (
    <>
      <Example column says={t("Yes or no, sent with the rest. The words are part of what's pressed, and the tick is drawn.", "Sí o no, y se envía con lo demás. Las palabras también se pulsan, y la marca se dibuja.")}>
        <View>
          <Checkbox testID="bicycle" label={t("I'm bringing a bicycle", "Llevo una bicicleta")} defaultChecked />
          <Checkbox testID="dog" label={t("A dog is coming with me", "Me acompaña un perro")} description={t("On a lead, and out on deck. It sails for nothing", "Con correa y en cubierta. No paga")} />
          <Checkbox label={t("Dinner on board", "Cena a bordo")} description={t("The kitchen is closed on Mondays", "La cocina cierra los lunes")} disabled />
        </View>
      </Example>
      <View style={{ gap: 10 }}>
        <Text size="small" tone="ink2">{t("The first stands for the rest: a line while only some are done, and it swings into a tick with the last of them.", "La primera vale por las demás: una raya mientras solo hay algunas, que gira y se vuelve marca con la última.")}</Text>
        <Card title={t("Before she sails", "Antes de zarpar")} description={t("The 07:15 to Low Island", "El de las 07:15 a Isla Baja")}>
          <Checkbox testID="all" label={t("Everything is checked", "Todo está revisado")} checked={done.length === crossing.length} indeterminate={done.length > 0 && done.length < crossing.length} onCheckedChange={(all) => setDone(all ? crossing.map((_, at) => at) : [])} />
          <View style={{ paddingStart: 28 }}>
            {crossing.map((label, at) => (
              <Checkbox key={label} testID={`part-${at}`} label={label} checked={done.includes(at)} onCheckedChange={(on) => setDone(on ? [...done, at] : done.filter((each) => each !== at))} />
            ))}
          </View>
        </Card>
      </View>
      <Example column says={t("One that's needed says so in red until it's ticked. In a form, FormField does this by itself.", "La que hace falta lo dice en rojo hasta que se marca. En un formulario lo hace FormField sin que se lo pidas.")}>
        <Checkbox testID="agree" label={t("I'll be at the pier ten minutes before she sails", "Estaré en el muelle diez minutos antes de zarpar")} checked={agreed} onCheckedChange={setAgreed} invalid={asked && !agreed} />
        <Button testID="book" onPress={() => setAsked(true)}>{t("Book it", "Reservar")}</Button>
      </Example>
    </>
  );
}
