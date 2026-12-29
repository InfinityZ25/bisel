import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, HoldButton, Reveal, Text } from "@bisel/native";
import { Lock, Sparkles, Trash2, Upload } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function HoldButtonDemo() {
  const t = useBoth();
  const [gone, setGone] = useState(false);
  const [sent, setSent] = useState(0);
  return (
    <>
      <Example says={t("Hold it down. It fills, the words change colour where the edge passes, and the hand feels each quarter. Let go early and it runs back from where it was.", "Mantenlo pulsado. Se llena, las palabras cambian de color por donde pasa el borde, y la mano nota cada cuarto. Si sueltas antes, vuelve desde donde estaba.")}>
        <HoldButton testID="delete" icon={Trash2} done={t("Deleted", "Eliminado")} onHold={() => {}}>{t("Hold to delete", "Mantén para eliminar")}</HoldButton>
        <HoldButton testID="send" tone="primary" icon={Upload} done={t("Sent to the harbour", "Enviado al puerto")} onHold={() => setSent(sent + 1)}>{t("Hold to send", "Mantén para enviar")}</HoldButton>
        <Text size="small" tone="ink3" tabular>{t(`Sent ${sent} times`, `Enviado ${sent} veces`)}</Text>
      </Example>
      <Example column says={t("Instead of asking twice. What can't be undone gets a button nobody presses by accident, and no dialog.", "En lugar de preguntar dos veces. Lo que no se puede deshacer tiene un botón que nadie pulsa sin querer, y ningún diálogo.")}>
        <View style={styles.words}>
          <Text role="heading" size="title">{t("Log of the Petrel, spring", "Diario del Petrel, primavera")}</Text>
          <Text tone="ink2">{t("Forty-one crossings, and no copy of them anywhere else. Once they're gone they're gone.", "Cuarenta y una travesías, y ninguna copia en otro sitio. Una vez borradas, no vuelven.")}</Text>
          <Reveal open={gone}>
            <View style={styles.gone}>
              <Text size="small" tone="ink3" style={styles.fill}>{t("The log is empty.", "El diario está vacío.")}</Text>
              <Button size="sm" testID="again" onPress={() => setGone(false)}>{t("Start over", "Empezar de nuevo")}</Button>
            </View>
          </Reveal>
        </View>
        <HoldButton testID="log" wide icon={Trash2} done={t("Gone", "Borrado")} disabled={gone} onHold={() => setGone(true)}>{t("Hold to clear the log", "Mantén para vaciar el diario")}</HoldButton>
      </Example>
      <Example says={t("Longer for what matters more. Three seconds is a long time to be sure.", "Más largo para lo que importa más. Tres segundos dan para estar seguro.")}>
        <HoldButton testID="short" size="sm" tone="primary" icon={Sparkles} duration={600} done={t("Lit", "Encendida")} onHold={() => {}}>{t("Hold for a moment", "Mantén un momento")}</HoldButton>
        <HoldButton testID="long" size="lg" icon={Lock} duration={3000} done={t("Closed until March", "Cerrada hasta marzo")} onHold={() => {}}>{t("Hold to close the season", "Mantén para cerrar la temporada")}</HoldButton>
      </Example>
    </>
  );
}

const styles = StyleSheet.create({
  words: { gap: 6 },
  gone: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, paddingTop: 10 },
  fill: { flexGrow: 1 },
});
