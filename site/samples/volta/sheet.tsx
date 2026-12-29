/* What comes up from below on a phone. It isn't there at first, so it isn't fetched at first either. */
import { Modal } from "@bisel/react";
import type { ReactNode } from "react";

export default function Sheet({ open, label, onClose, children }: { open: boolean; label: string; onClose: () => void; children: ReactNode }) {
  return <Modal open={open} onClose={onClose} label={label} sheet dismissible className="volta-sheet">{children}</Modal>;
}
