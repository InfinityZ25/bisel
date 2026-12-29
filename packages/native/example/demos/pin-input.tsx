import { useState } from "react";
import { Button, Field, PinInput } from "@bisel/native";

import { Example, useBoth } from "../parts";

export function PinInputDemo() {
  const t = useBoth();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();
  const check = async (typed: string) => {
    await new Promise((done) => setTimeout(done, 1400));
    const right = typed === "246810";
    if (!right) setProblem(t("That isn't the code. Look at the latest message", "Ese no es el código. Mira el último mensaje"));
    return right;
  };
  return (
    <>
      <Example column says={t("One field under six boxes: the phone offers the code it was sent, and pasting fills them all. Try 246 810. Any other is refused.", "Un solo campo bajo seis casillas: el teléfono ofrece el código que le llegó, y pegarlo las llena todas. Prueba 246 810. Cualquier otro se rechaza.")}>
        <Field label={t("The code we sent to your phone", "El código que enviamos a tu teléfono")} hint={t("It lasts until the boat sails", "Vale hasta que zarpe el barco")} error={problem}>
          <PinInput
            testID="code"
            every={3}
            value={code}
            onValueChange={(next) => {
              setCode(next);
              if (next) setProblem(undefined);
            }}
            onComplete={check}
          />
        </Field>
        <Button testID="again" onPress={() => setCode("")} style={{ alignSelf: "flex-start" }}>{t("Start again", "Empezar de nuevo")}</Button>
      </Example>
      <Example column says={t("Dots, for a code that's always the same. This locker opens with 1234.", "Puntos, para un código que es siempre el mismo. Esta taquilla se abre con 1234.")}>
        <Field label={t("Your locker", "Tu taquilla")}>
          <PinInput testID="locker" length={4} mask defaultValue="12" onComplete={(typed) => typed === "1234"} />
        </Field>
      </Example>
      <Example column says={t("Letters are written as capitals, however they're typed. Press a box to put it right.", "Las letras se escriben en mayúscula, se tecleen como se tecleen. Pulsa una casilla para corregirla.")}>
        <Field label={t("Your booking", "Tu reserva")} hint={t("On your ticket, under the date", "En tu billete, bajo la fecha")}>
          <PinInput testID="booking" letters length={5} defaultValue="QTR" />
        </Field>
        <Field label={t("A booking that has sailed", "Una reserva que ya zarpó")} disabled>
          <PinInput letters length={5} defaultValue="HKM41" />
        </Field>
      </Example>
    </>
  );
}
