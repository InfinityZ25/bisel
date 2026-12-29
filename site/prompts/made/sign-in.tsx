import { Backdrop, Button, Card, Field, Form, Input, PasswordInput, PinInput, SubmitButton, Swap, TextLink, topo } from "@bisel/react";
import { useState } from "react";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function SignIn() {
  const [step, setStep] = useState<"who" | "code" | "in">("who");
  const [address, setAddress] = useState("");
  const [wrong, setWrong] = useState("");
  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-4 py-10">
      <Backdrop kind={topo} quiet="middle" strength={0.6} page />
      <div className="grid w-full max-w-96 gap-5">
        <h1 className="text-center text-heading font-semibold text-ink">Cairn</h1>
        <Card>
          <Swap id={step}>
            {step === "who" ? (
              <Form
                onSubmit={async (data) => {
                  await wait(500);
                  if (data.get("password") !== "larch") return { password: "That isn’t the password for this address." };
                  setAddress(String(data.get("email")));
                  setStep("code");
                }}
              >
                <Field label="Email" name="email"><Input type="email" autoComplete="username" required /></Field>
                <Field label="Password" name="password" hint="In this example it’s larch." aside={<TextLink href="#forgotten" className="text-small">Forgot it?</TextLink>}><PasswordInput autoComplete="current-password" required /></Field>
                <SubmitButton className="w-full">Sign in</SubmitButton>
              </Form>
            ) : step === "code" ? (
              <div className="grid justify-items-center gap-4 text-center">
                <div>
                  <h2 className="text-title font-semibold text-ink">And the code</h2>
                  <p className="mt-0.5 text-body text-pretty text-ink-2">It’s in the app where you keep your codes, for {address}. Here it’s 246 810.</p>
                </div>
                <Field label="Code" error={wrong} className="justify-items-center text-center">
                  <PinInput
                    autoFocus
                    autoComplete="one-time-code"
                    every={3}
                    onValueChange={(code) => code && setWrong("")}
                    onComplete={async (code) => {
                      await wait(500);
                      if (code !== "246810") return setWrong("That isn’t the code. They change every thirty seconds."), false;
                      setTimeout(() => setStep("in"), 700);
                      return true;
                    }}
                  />
                </Field>
                <Button variant="ghost" size="sm" onClick={() => setStep("who")}>Use another address</Button>
              </div>
            ) : (
              <div className="grid justify-items-center gap-4 text-center">
                <div>
                  <h2 className="text-title font-semibold text-ink">You’re in</h2>
                  <p className="mt-0.5 text-body text-ink-2">Three new walks since Sunday.</p>
                </div>
                <Button variant="primary" onClick={() => setStep("who")}>See them</Button>
              </div>
            )}
          </Swap>
        </Card>
      </div>
    </main>
  );
}
