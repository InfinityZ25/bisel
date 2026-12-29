import { Button, Dialog, Field, Input, sound } from "@bisel/react";
import { useEffect, useState } from "react";

import { change } from "./house.js";
import { join } from "./model.js";

/** Somebody who hasn't been before. It opens as it arrives, since it's only fetched when somebody asks. */
export default function Newcomer({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(true), []);
  const shut = () => {
    setOpen(false);
    setTimeout(onClose, 400);
  };
  const sit = () => {
    if (!name.trim()) return;
    change((house) => join(house, name));
    sound("good", { volume: 0.5 });
    shut();
  };
  return (
    <Dialog open={open} onClose={shut} size="sm" sheet title="Who’s this?" description="They get a list and a history of their own. Nobody else’s business." actions={<><Button onClick={shut}>Never mind</Button><Button variant="primary" onClick={sit} disabled={!name.trim()}>Sit down</Button></>}>
      <form className="mt-4" onSubmit={(event) => { event.preventDefault(); sit(); }}><Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} autoComplete="off" autoFocus /></Field></form>
    </Dialog>
  );
}
