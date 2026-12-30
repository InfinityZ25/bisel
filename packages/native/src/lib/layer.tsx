import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AppState, Modal, Platform, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useDirection } from "../theme/provider";

import { browser } from "./browser";
import { FieldContext } from "./field";
import { Host } from "./host";

/*
 * An iPhone shows one modal over another only when the second is inside the
 * first. Beside it, it isn't shown at all, and nobody says so. So one that's
 * asked for while its neighbour is leaving waits for that, which is a tenth of a
 * second, and one that could never be shown says why.
 */
type Entry = { over: readonly Entry[]; leaving: boolean };
let shown: Entry[] = [];
const waiting = new Set<() => void>();
const changed = () => waiting.forEach((each) => each());
const Over = createContext<readonly Entry[]>([]);
/** Whether the window it's in could have the keyboard yet. */
const Ready = createContext(true);
/** The layer this is drawn in, to tell it from the others, or null in the app itself. */
export const useInLayer = (): object | null => use(Over).at(-1) ?? null;

const inTheWay = (entry: Entry) => (Platform.OS === "ios" ? shown.find((each) => each !== entry && !entry.over.includes(each) && !each.over.includes(entry)) : undefined);

/** Whether something is there: from when it's asked for until it has been seen to go. Call `gone` once it has. */
export function useLayer(open: boolean) {
  const over = use(Over);
  const [entry] = useState<Entry>(() => ({ over, leaving: false }));
  const [there, setThere] = useState(false);
  /** In a browser, what had the focus: it goes back to it. A phone does that by itself. */
  const before = useRef<NonNullable<typeof browser.document>["activeElement"]>(null);

  // Said as it's drawn: what's inside may have gone already, and tells of it before any effect out here.
  entry.leaving = !open;
  useEffect(() => {
    if (!open) return;
    const arrive = () => {
      if (shown.includes(entry)) return;
      const other = inTheWay(entry);
      if (other) {
        if (!other.leaving) console.error("Bisel: a sheet or a dialog was opened beside one that's still open, and an iPhone won't show it. Put it inside the one it opens over.");
        return;
      }
      waiting.delete(arrive);
      shown = [...shown, entry];
      before.current = browser.document?.activeElement ?? null;
      setThere(true);
    };
    waiting.add(arrive);
    arrive();
    return () => void waiting.delete(arrive);
  }, [open, entry]);

  const gone = useCallback(() => {
    // Asked for again on its way out, it stays.
    if (!entry.leaving) return;
    shown = shown.filter((each) => each !== entry);
    setThere(false);
    setTimeout(() => {
      // The system takes a moment to put one away, and won't bring the next until it has.
      changed();
      const page = browser.document;
      if (page && page.activeElement === page.body && before.current?.isConnected) before.current.focus?.({ preventScroll: true });
    }, 50);
  }, [entry]);
  useEffect(
    () => () => {
      shown = shown.filter((each) => each !== entry);
      changed();
    },
    [entry],
  );
  return { there, gone, entry };
}

/**
 * For a field that has the focus as it arrives: what to hand it as `autoFocus`.
 * An Android asks for the keyboard once, as the field is drawn, and by then a
 * modal's window hasn't been given the focus. The field would have it, and no
 * keyboard would come. So there it's asked for a moment later.
 */
export function useAutoFocus(field: RefObject<{ focus: () => void } | null>, wanted = false): boolean {
  const ready = use(Ready);
  const waits = useRef(wanted && !ready);
  useEffect(() => {
    if (!ready || !waits.current) return;
    waits.current = false;
    if (wanted) field.current?.focus();
  }, [ready, field, wanted]);
  return wanted && !waits.current;
}

export type LayerProps = {
  /** From useLayer. */
  layer: ReturnType<typeof useLayer>;
  /** What a screen reader calls it. */
  label?: string;
  /** Android's back, a browser's Escape. */
  onBack: () => void;
  children: ReactNode;
};

/**
 * Something over the whole app that has to be answered first. It stays where it
 * is in the tree, so whatever's inside finds every context it would have found.
 * Dialog and Sheet are made of it. It has nothing to look at of its own.
 */
export const Layer = (props: LayerProps) => (props.layer.there ? <Shown {...props} /> : null);

/** On an Android, whether a modal's window has been given the focus. Nobody says so, but the app says that it has lost it. Over another modal it had lost it already, and then it's a matter of time. */
function useReady() {
  const [ready, setReady] = useState(Platform.OS !== "android");
  useEffect(() => {
    if (ready) return;
    const turn = () => setReady(true);
    let soon: ReturnType<typeof setTimeout>;
    const late = setTimeout(turn, 400);
    const lost = AppState.addEventListener("blur", () => (soon ??= setTimeout(turn, 40)));
    return () => {
      clearTimeout(soon);
      clearTimeout(late);
      lost.remove();
    };
  }, [ready]);
  return ready;
}

function Shown({ layer, label, onBack, children }: LayerProps) {
  const direction = useDirection();
  const ready = useReady();
  return (
    <Over value={[...layer.entry.over, layer.entry]}>
      {/* It's drawn from edge to edge, and what's in it moves by itself: the system's own way of coming in would be a second one. */}
      <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent supportedOrientations={ORIENTATIONS} onRequestClose={onBack} {...(Platform.OS === "web" && label ? { "aria-label": label } : undefined)}>
        {/* A modal is a tree of its own: gestures need a root in each, and so does the way it reads. */}
        <GestureHandlerRootView style={[styles.root, { direction }]} {...(Platform.OS === "web" && ({ dir: direction } as object))}>
          {/* It isn't in the Field it was opened from any more, and what's in it isn't called that. */}
          <FieldContext value={null}><Ready value={ready && !layer.entry.leaving}>{children}</Ready></FieldContext>
          {/* On its way out it takes nobody in: a toast that comes as a sheet goes would go with it. */}
          {!layer.entry.leaving && <Host />}
        </GestureHandlerRootView>
      </Modal>
    </Over>
  );
}

/** However the phone is held. Left out, an iPhone turns it upright. */
const ORIENTATIONS: ("portrait" | "portrait-upside-down" | "landscape" | "landscape-left" | "landscape-right")[] = ["portrait", "portrait-upside-down", "landscape", "landscape-left", "landscape-right"];
const styles = StyleSheet.create({ root: { flex: 1 } });
