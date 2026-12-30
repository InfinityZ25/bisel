import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Accordion, Badge, Button, Checkbox, Disclosure, Text, Textarea } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function DisclosureDemo() {
  const t = useBoth();
  const jobs = [t("Fuel for there and back", "Combustible para ida y vuelta"), t("Life jackets counted", "Chalecos contados"), t("The goat has a ticket", "La cabra tiene billete")];
  const [done, setDone] = useState<number[]>([0]);
  const [open, setOpen] = useState(false);
  const left = jobs.length - done.length;
  return (
    <>
      <Example column says={t("More, for those who want it. Press it again half-way and it turns round.", "Más, para quien lo quiera. Púlsalo otra vez a medio camino y da la vuelta.")}>
        <Disclosure testID="price" title={t("How the fare is worked out", "Cómo se calcula la tarifa")} aside={t("1 minute", "1 minuto")}>
          {t("Fuel at cost, the crew's hours, and a tenth for what goes wrong. If nothing goes wrong, you get the tenth back.", "El combustible a su precio, las horas de la tripulación y un décimo por lo que salga mal. Si nada sale mal, te devolvemos ese décimo.")}
        </Disclosure>
      </Example>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Several as one surface. With a name, opening one closes the last, and what's under them both keeps still.", "Varios en una sola superficie. Con un nombre, abrir uno cierra el anterior, y lo que hay debajo de los dos no se mueve.")}</Text>
        <Accordion
          testID="questions"
          name="questions"
          items={[
            { title: t("Can I bring my bicycle?", "¿Puedo llevar la bicicleta?"), content: t("Yes, and it travels free. Wheel it on last, so it's the first one off.", "Sí, y viaja gratis. Súbela al final, y será la primera en bajar."), defaultOpen: true },
            { title: t("What if I miss the last boat?", "¿Y si pierdo el último barco?"), content: t("The harbour office has four beds and a kettle. Ring the bell and wait: Idris sleeps upstairs.", "La oficina del puerto tiene cuatro camas y una tetera. Toca la campana y espera: Idris duerme arriba.") },
            { title: t("Is there anything to eat on board, or should I bring my own?", "¿Hay algo de comer a bordo, o llevo lo mío?"), aside: t("Changes daily", "Cambia cada día"), content: t("Soup until it runs out, and bread for as long as the baker gets up in time.", "Sopa hasta que se acabe, y pan mientras el panadero se levante a tiempo.") },
          ]}
        />
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Without one, each opens on its own. What's typed in one is still there when it's opened again.", "Sin nombre, cada uno se abre por su cuenta. Lo escrito dentro sigue ahí al volver a abrirlo.")}</Text>
        <Accordion
          testID="trip"
          items={[
            { title: t("Something to tell the skipper", "Algo que decirle al patrón"), content: <Textarea aria-label={t("Something to tell the skipper", "Algo que decirle al patrón")} placeholder={t("A wheelchair, a cello, a cake", "Una silla de ruedas, un violonchelo, una tarta")} /> },
            { title: t("Seats and tables", "Asientos y mesas"), aside: "9 / 40", content: t("Nine are free, four of them by a window.", "Quedan nueve libres, cuatro junto a una ventana.") },
          ]}
        />
      </View>

      <Example column says={t("Its app can keep it too: this one closes by itself when the last thing's done.", "La app también puede llevarlo: este se cierra solo al terminar lo último.")}>
        <View>
          <Disclosure testID="cast-off" title={t("Before we cast off", "Antes de zarpar")} aside={<Badge tone={left ? "warn" : "good"}>{left ? t(`${left} to do`, `Faltan ${left}`) : t("Ready", "Listo")}</Badge>} open={open} onOpenChange={setOpen}>
            <View style={styles.jobs}>
              {jobs.map((job, index) => (
                <Checkbox key={job} label={job} checked={done.includes(index)} onCheckedChange={(on) => {
                  const next = on ? [...done, index] : done.filter((each) => each !== index);
                  setDone(next);
                  if (next.length === jobs.length) setTimeout(setOpen, 500, false);
                }} />
              ))}
            </View>
          </Disclosure>
          <Button disabled={left > 0} style={styles.go}>{t("Cast off", "Zarpar")}</Button>
        </View>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  jobs: { gap: 4 },
  go: { marginTop: 12 },
});
