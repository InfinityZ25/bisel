import { Button, Toaster, toast } from "bisel";

export default function App() {
  return (
    <>
      <Button variant="primary" onClick={() => toast.good("It works")}>Press me</Button>
      <Toaster />
    </>
  );
}
