import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Button, oklchToHex, Text, Tilt, TiltLayer } from "@bisel/native";

import { useBoth } from "../parts";
import { inlayFoil, InlayPrint, lampFoil, LampPrint, LighthousePrint, tideFoil, TidePrint, Valley, windowFoil } from "../prints";

const c = oklchToHex;

/** What's written on a card, at two heights of its own. */
const Words = ({ number, color, top = "8%", children }: { number: string; color: string; top?: `${number}%`; children: ReactNode }) => (
  <>
    <TiltLayer depth={8} style={[styles.across, { top }]}>
      <Text size="caption" weight="medium" maxFontSizeMultiplier={1.3} style={{ color }}>{number}</Text>
    </TiltLayer>
    <TiltLayer depth={22} style={[styles.across, styles.name]}>
      <Text size="title" maxFontSizeMultiplier={1.3} style={{ color }}>{children}</Text>
    </TiltLayer>
  </>
);

export function TiltDemo() {
  const t = useBoth();
  const [shown, setShown] = useState(false);
  return (
    <>
      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("Rest a finger on a card and it leans. Four finishes: gold and silver stamped on, a film over a picture, and mother-of-pearl laid in.", "Deja un dedo sobre una carta y se inclina. Cuatro acabados: oro y plata estampados, una lámina sobre un dibujo, y nácar incrustado.")}</Text>
        <View style={styles.cards}>
          <Tilt testID="lamp" foil="gold" foilMask={lampFoil} picture={<LampPrint />} style={styles.card}><Words number="9" color={c(0.86, 0.1, 90)}>{t("The Lamp", "La Lámpara")}</Words></Tilt>
          <Tilt testID="tide" foil="silver" foilMask={tideFoil} picture={<TidePrint />} style={styles.card}><Words number="4" color={c(0.92, 0.01, 230)}>{t("The Tide", "La Marea")}</Words></Tilt>
          <Tilt testID="light" foil="holo" foilMask={windowFoil} film picture={<LighthousePrint />} style={styles.card}><Words number="1" top="3%" color={c(0.3, 0.03, 70)}>{t("The Light", "El Faro")}</Words></Tilt>
          <Tilt testID="inlay" foil="pearl" foilMask={inlayFoil} picture={<InlayPrint />} style={styles.card}><Words number="7" top="6.4%" color={c(0.92, 0.02, 60)}>{t("The Inlay", "La Taracea")}</Words></Tilt>
        </View>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("What's at different heights slides apart. Below nothing is inside the card, so this one is a box you look into. It leans with the phone.", "Lo que está a distinta altura se separa. Por debajo de cero está dentro, así que esta es una caja a la que te asomas. Se inclina con el teléfono.")}</Text>
        <Tilt testID="valley" motion max={12} glare={0.3} picture={<Valley label={t("A valley at sundown, cut out of paper", "Un valle al anochecer, recortado en papel")} />} style={styles.box}>
          <TiltLayer depth={36} style={styles.place}>
            <Text size="display" maxFontSizeMultiplier={1.4} style={styles.white}>{t("The valley", "El valle")}</Text>
          </TiltLayer>
        </Tilt>
      </View>

      <View style={styles.block}>
        <Text size="small" tone="ink2">{t("A pass for the season, with a film over all of it. What's pressed on it is still pressed.", "Un abono de temporada, con una lámina encima. Lo que se pulsa en él se sigue pulsando.")}</Text>
        <Tilt testID="pass" motion foil="pearl" picture={<View style={styles.paint} />} style={styles.pass}>
          <View style={styles.inside}>
            <TiltLayer depth={14}>
              <Text size="caption" style={styles.pale}>{t("Season pass, all boats", "Abono de temporada, todos los barcos")}</Text>
              <Text size="heading" style={styles.white}>Ines Marrow</Text>
            </TiltLayer>
            <TiltLayer depth={26} style={styles.foot}>
              <Text size="title" tabular style={[styles.white, styles.code]}>{shown ? "4417 0292 88" : "•••• •••• 88"}</Text>
              <Button size="sm" testID="show" onPress={() => setShown(!shown)}>{shown ? t("Hide it", "Ocultarlo") : t("Show it", "Mostrarlo")}</Button>
            </TiltLayer>
          </View>
        </Tilt>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 16, justifyContent: "center" },
  card: { flexGrow: 1, flexBasis: 130, maxWidth: 230, aspectRatio: 5 / 7, borderRadius: 20 },
  across: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  name: { bottom: "8.5%" },
  box: { width: "100%", maxWidth: 440, alignSelf: "center", aspectRatio: 1.5, borderRadius: 20 },
  place: { position: "absolute", start: "6.5%", bottom: "8%" },
  white: { color: "#ffffff" },
  pale: { color: "#ffffffd9" },
  pass: { width: "100%", maxWidth: 440, alignSelf: "center", minHeight: 200, borderRadius: 20 },
  paint: { ...StyleSheet.absoluteFill, backgroundImage: `linear-gradient(150deg, ${c(0.44, 0.1, 235)}, ${c(0.3, 0.09, 265)} 75%)` },
  inside: { flexGrow: 1, justifyContent: "space-between", padding: 20, gap: 24 },
  foot: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  code: { flexGrow: 1 },
});
