import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Avatar, AvatarGroup, Button, Person, Text } from "@bisel/native";

import idris from "../assets/crew-idris.png";
import maren from "../assets/crew-maren.png";
import { Example, useBoth } from "../parts";

export function AvatarDemo() {
  const t = useBoth();
  const [count, setCount] = useState(3);
  const everyone = [{ name: "Maren Holt", src: maren }, { name: "Idris Kane" }, { name: "Tomás Vidal" }, { name: "Noémie Laurent" }, { name: "Ines Falk" }, { name: "Olu Adeyemi" }, { name: "Pilar Soto" }];
  return (
    <>
      <Example says={t("Initials when there’s no picture, while it comes, and when it never does. Everyone gets the same tint: a colour each would mean something it doesn’t.", "Iniciales cuando no hay foto, mientras llega y si no llega nunca. Todos tienen el mismo tono: un color para cada uno diría algo que no es.")}>
        <Avatar name="Olu Adeyemi" size="sm" />
        <Avatar name="Idris Kane" />
        <Avatar name="Pilar Soto" size="lg" />
        <Avatar name="Maren Holt" size="lg" src={maren} />
        <Avatar name="Quill" size="lg" src="data:image/png;base64,AAAA" />
        <Avatar name="Idris Kane" size="xl" src={idris} />
        <Avatar name="Ñusta" size="xl" />
      </Example>

      <Example column says={t("A few faces and how many more. What’s between two of them is the page itself, so it’s right on any surface.", "Algunas caras y cuántas más. Lo que hay entre dos es la propia página, así que queda bien en cualquier superficie.")}>
        <View style={styles.group}>
          <AvatarGroup testID="crew" size="lg" people={everyone.slice(0, count)} />
          <Text size="small" tone="ink3">{t("Aboard the Curlew this morning", "A bordo del Zarapito esta mañana")}</Text>
        </View>
        <View style={styles.buttons}>
          <Button size="sm" testID="leaves" disabled={count === 1} onPress={() => setCount(count - 1)}>{t("Someone leaves", "Alguien se va")}</Button>
          <Button size="sm" testID="joins" disabled={count === everyone.length} onPress={() => setCount(count + 1)}>{t("Someone joins", "Alguien llega")}</Button>
        </View>
      </Example>

      <Example says={t("In every size, and on a line with words.", "En todos los tamaños, y en línea con palabras.")}>
        <AvatarGroup size="sm" people={everyone} />
        <AvatarGroup people={everyone} max={3} label={t("Seven on duty", "Siete de guardia")} />
        <AvatarGroup size="lg" people={[{ name: "Idris Kane", src: idris }, { name: "Maren Holt", src: maren }, { name: "Olu Adeyemi" }]} />
      </Example>

      <Example column says={t("A person, with the rest of them a tap away.", "Una persona, con lo demás a un toque.")}>
        <View style={styles.said}>
          <Person testID="maren" name="Maren Holt" src={maren} role={t("Skipper of the Curlew", "Patrona del Zarapito")} details={<Contact />} />
          <Text size="small" tone="ink3">{t("moved the 09:40 to 10:15, for the tide", "pasó el de las 09:40 a las 10:15, por la marea")}</Text>
        </View>
        <View style={styles.said}>
          <Person name="Bartholomew Achterberg-Quintanilla of the Outer Sandbank" role={t("Lighthouse keeper", "Farero")} />
          <Text size="small" tone="ink3">{t("asked for a stop on Sunday", "pidió una parada el domingo")}</Text>
        </View>
        <View style={styles.tight}>
          <Text size="small" tone="ink2">{t("Signed by", "Firmado por")}</Text>
          <Person compact name="Ines Falk" role={t("Harbour office", "Oficina del puerto")} />
          <Person compact name="Idris Kane" src={idris} role={t("Engineer", "Mecánico")} />
        </View>
      </Example>
    </>
  );
}

function Contact() {
  const t = useBoth();
  return (
    <View style={styles.contact}>
      <Text tone="ink3">{t("On the north pier until six. Radio channel 9.", "En el muelle norte hasta las seis. Canal 9 de la radio.")}</Text>
      <View style={styles.buttons}>
        <Button size="sm" variant="primary">{t("Call her", "Llamarla")}</Button>
        <Button size="sm">{t("Write to her", "Escribirle")}</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { alignItems: "center", gap: 10, paddingTop: 4 },
  buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  said: { gap: 4 },
  tight: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 20 },
  contact: { alignItems: "flex-start", gap: 14 },
});
