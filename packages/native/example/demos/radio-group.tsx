import { RadioGroup } from "@bisel/native";
import { Moon, Star, Sun } from "@bisel/native/icons";

import { Example, useBoth } from "../parts";

export function RadioGroupDemo() {
  const t = useBoth();
  return (
    <>
      <Example column says={t("Cards, for what's worth reading before choosing. The selection slides from one to the next.", "Tarjetas, para lo que conviene leer antes de elegir. La selección pasa de una a otra.")}>
        <RadioGroup
          testID="cabins"
          variant="cards"
          label={t("Where will you sleep?", "¿Dónde vas a dormir?")}
          defaultValue="shared"
          options={[
            { value: "deck", label: t("On deck", "En cubierta"), description: t("A reclining chair and a blanket. Bring a hat.", "Una butaca reclinable y una manta. Trae gorro."), icon: Star },
            { value: "shared", label: t("In a cabin for four", "En un camarote de cuatro"), description: t("A bunk of your own, and a curtain round it.", "Una litera para ti, con su cortina."), icon: Moon },
            { value: "own", label: t("In a cabin of your own", "En un camarote para ti"), description: t("A window, a basin, and breakfast at seven.", "Ventana, lavabo y desayuno a las siete."), icon: Sun },
            { value: "captain", label: t("In the old captain's cabin", "En el camarote del antiguo capitán"), description: t("Taken until October.", "Ocupado hasta octubre."), icon: Star, disabled: true },
          ]}
        />
      </Example>
      <Example column says={t("A list, for a few short ones.", "Una lista, cuando son pocas y cortas.")}>
        <RadioGroup
          testID="wakes"
          label={t("Wake me", "Despiértame")}
          defaultValue="land"
          options={[
            { value: "land", label: t("When we can see land", "Cuando se vea tierra"), description: t("At about six", "Hacia las seis") },
            { value: "breakfast", label: t("For breakfast", "Para el desayuno") },
            { value: "never", label: t("Let me sleep until we're tied up", "Déjame dormir hasta atracar"), disabled: true },
          ]}
        />
      </Example>
    </>
  );
}
