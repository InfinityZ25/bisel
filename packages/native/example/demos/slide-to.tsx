import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { icon, SlideTo, Text } from "@bisel/native";
import { LockOpen, Moon } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

/** One of your own: any path on 24 by 24. */
const Phone = icon("M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384");
const waited = (works: boolean) => new Promise<void>((resolve, reject) => setTimeout(works ? resolve : reject, 1400));

export function SlideToDemo() {
  const t = useBoth();
  const [turned, setTurned] = useState(false);
  return (
    <>
      <Example column says={t("Take it across, or throw it. Let go too soon and it runs back. Pressed and not slid, it sets off to show how.", "Llévalo hasta el final, o lánzalo. Si sueltas antes, vuelve. Si lo pulsas sin deslizar, se asoma para enseñar cómo.")}>
        <SlideTo testID="answer" tone="good" icon={Phone} done={t("Answered", "Contestada")} onSlide={() => {}}>{t("Slide to answer", "Desliza para contestar")}</SlideTo>
        <SlideTo testID="engine" tone="bad" done={t("Engine off", "Motor parado")} onSlide={() => {}}>{t("Slide to cut the engine", "Desliza para parar el motor")}</SlideTo>
      </Example>
      <Example column says={t("With something to wait for, it waits there. Turned down, it runs back, and says why in its own words.", "Si hay algo que esperar, espera allí. Si le dicen que no, vuelve, y dice por qué con sus palabras.")}>
        <View style={styles.total}>
          <Text weight="medium">{t("Two seats, 07:15", "Dos plazas, 07:15")}</Text>
          <Text weight="semibold" tabular>24.50</Text>
        </View>
        <SlideTo testID="pay" done={t("Paid", "Pagado")} again={3000} onSlide={() => waited(true)}>{t("Slide to pay 24.50", "Desliza para pagar 24.50")}</SlideTo>
        <SlideTo testID="berth" size="md" tone="bad" onSlide={() => { setTurned(false); return waited(false); }} onBack={() => setTurned(true)}>{turned ? t("The gate is stuck. Try again", "La compuerta no abre. Prueba otra vez") : t("Slide to open the lock gate", "Desliza para abrir la compuerta")}</SlideTo>
      </Example>
      <Example column says={t("Some things are done once and stay done. And some can't be done yet.", "Hay cosas que se hacen una vez y quedan hechas. Y otras que aún no se pueden hacer.")}>
        <SlideTo testID="unlock" size="md" icon={LockOpen} again={false} done={t("The shed is open", "El cobertizo está abierto")} onSlide={() => {}}>{t("Slide to unlock the shed", "Desliza para abrir el cobertizo")}</SlideTo>
        <SlideTo size="md" icon={Moon} disabled onSlide={() => {}}>{t("Lights out, after ten", "Apagar luces, después de las diez")}</SlideTo>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({ total: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 } });
