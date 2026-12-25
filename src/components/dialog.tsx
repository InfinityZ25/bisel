"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type MouseEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { X } from "../lib/icons.js";
import { PHONE, useKeyboardFit } from "../lib/keyboard-fit.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { cover, mindScrollbar, uncover } from "../lib/scrollbar.js";
import { useSheetDrag } from "../lib/sheet-drag.js";
import { wayBack } from "../lib/way-back.js";

import { Button, type ButtonVariant, QuietIconButton } from "./button.js";
import { AutoSize } from "./motion.js";
import { useWords } from "./provider.js";

const FIELD = "input:not([type=hidden], :disabled), select:not(:disabled), textarea:not(:disabled)";

function onBackdrop(event: MouseEvent<HTMLDialogElement> | PointerEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const box = event.currentTarget.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
}

/**
 * Closes it and lets it be seen to go. Only Chrome goes on drawing what has
 * left the top layer, and the shade behind it. Elsewhere the dialog goes back
 * there until it has gone, as a popover, which is in nobody's way: the page
 * can be used from the first moment.
 */
function leave(element: HTMLDialogElement, atRest: () => void) {
  const { backgroundColor, opacity } = getComputedStyle(element, "::backdrop");
  atRest();
  element.close();
  if (CSS.supports("overlay", "auto") || element.hasAttribute("data-instant") || !element.isConnected) return;
  element.style.setProperty("--shade", backgroundColor);
  element.style.setProperty("--shade-opacity", opacity);
  element.popover = "manual";
  element.showPopover();
}

export type ModalProps = Omit<ComponentProps<"dialog">, "open" | "onClose" | "onCancel"> & {
  open: boolean;
  onClose: () => void;
  /** Read out as its name. With a heading inside, that is used instead. */
  label?: string;
  /** Centred, or with its top edge held still while its content grows and shrinks. */
  placement?: "center" | "top";
  /** On a phone, rises from the bottom edge and can be thrown back down. */
  sheet?: boolean;
  /** Full height at the end edge, beside the page. A sheet on a phone. */
  panel?: boolean;
  /** With `panel`, on a phone: the heights the sheet rests at, as shares of the tallest, like [0.5, 1]. It opens at the first. */
  detents?: number[];
  /** Whether a press outside closes it. Leave it off for forms: a slip would lose what was typed. */
  dismissible?: boolean;
  /** While work runs, nothing closes it: the result needs somewhere to show. */
  busy?: boolean;
  className?: string;
  children: ReactNode;
};

const modalWords = { changeHeight: say.changeHeight };

/**
 * The bare native dialog under Dialog, Panel and CommandPalette: focus, Escape,
 * the inert page and the top layer come from the browser. While it leaves it
 * keeps showing what it showed. Use it for a surface with a layout of its own.
 */
export function Modal({ open, onClose, label, placement = "center", sheet = false, panel = false, detents, dismissible = false, busy = false, className, children, ref, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, onFocus, onClick, ...props }: ModalProps) {
  const t = useWords(modalWords);
  const dialog = useRef<HTMLDialogElement>(null);
  const ownCloses = useRef(0);
  const pressedOutside = useRef(false);
  const goBack = useRef<(() => void) | null>(null);
  const id = useId();
  const [shown, setShown] = useState<ReactNode>(open ? children : null);
  const [leaving, setLeaving] = useState(false);
  const named = Boolean(label ?? props["aria-label"] ?? props["aria-labelledby"]);
  if (open && shown !== children) setShown(children);
  if (open && leaving) setLeaving(false);
  if (!open && shown !== null && !leaving) setLeaving(true);
  const heights = panel ? detents : undefined;
  const drag = useSheetDrag(dialog, { enabled: sheet || panel, dismissible: dismissible && !busy, detents: heights, onDismiss: onClose });
  useKeyboardFit(dialog, open && (sheet || panel), panel && !heights);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    drag.reset();
    if (!element.open) {
      element.removeAttribute("popover");
      element.toggleAttribute("data-instant", keyboardInitiated());
      goBack.current = wayBack(document.activeElement);
      mindScrollbar();
      cover(element);
      element.showModal();
      // showModal focuses the first thing it can, often the cross. A form starts on its first field instead, but not
      // a record that is there to be read, nor on a phone, where that would raise the keyboard over it.
      const preferred = element.querySelector<HTMLElement>("[data-autofocus]");
      // Safari would put a ring on what a press has brought the focus to, and move the page to where a field is as its sheet sets off.
      const typed = preferred?.matches(FIELD);
      if (preferred) preferred.focus({ focusVisible: keyboardInitiated() || typed, preventScroll: typed && element.dataset.sheet !== undefined } as FocusOptions);
      else if (!element.dataset.dismissible && !matchMedia(PHONE).matches && document.activeElement?.closest("[data-dialog-close]")) element.querySelector<HTMLElement>(FIELD)?.focus();
      else {
        const first = document.activeElement;
        const byHand = !keyboardInitiated();
        const title = element.querySelector("h2");
        // Nobody opens a sheet to change its height. And Safari puts a ring on the cross of what was opened with a press.
        if (first?.closest("[data-sheet-grabber]") || (byHand && first?.closest("[data-dialog-close]") && first.matches(":focus-visible"))) {
          if (title) Object.assign(title, { tabIndex: -1 }).style.outline = "none";
          (byHand && title ? title : element.querySelector<HTMLElement>("[data-dialog-close]"))?.focus({ preventScroll: true });
        }
      }
    }
    const heading = element.querySelector("h2");
    if (heading && !named) {
      heading.id ||= `${id}-title`;
      element.setAttribute("aria-labelledby", heading.id);
    }
    return () => {
      uncover(element);
      if (!element.open) return;
      element.toggleAttribute("data-instant", keyboardInitiated());
      ownCloses.current += 1;
      leave(element, drag.close);
    };
  }, [open, id, named, drag]);

  useEffect(() => {
    const element = dialog.current;
    if (!leaving || !element) return;
    let current = true;
    const finish = () => {
      if (!current) return;
      // It has gone. From here on there's nothing of it, not even for the moment a transition would take.
      element.setAttribute("data-instant", "");
      element.removeAttribute("popover");
      // The browser gives the focus back to what opened it, unless that's what was deleted.
      goBack.current?.();
      setLeaving(false);
      setShown(null);
    };
    const exit = element.getAnimations().map((animation) => animation.finished);
    Promise.allSettled(exit).then(finish);
    const fallback = setTimeout(finish, 600);
    return () => {
      current = false;
      clearTimeout(fallback);
    };
  }, [leaving]);

  return (
    <dialog
      {...props}
      ref={useMergedRefs(dialog, ref)}
      aria-label={label ?? props["aria-label"]}
      data-leaving={(leaving && !open) || undefined}
      aria-hidden={(leaving && !open) || undefined}
      inert={leaving && !open}
      data-sheet={sheet || panel || undefined}
      data-panel={panel || undefined}
      data-detents={heights ? "" : undefined}
      data-dismissible={dismissible || undefined}
      data-placement={placement === "top" ? "top" : undefined}
      onClose={(event) => {
        if (event.target !== event.currentTarget) return;
        // Closed by the browser or by a form in it, and not by whoever uses it, who may keep it that way or not.
        if (!event.currentTarget.open) uncover(event.currentTarget);
        // close() queues its event: an earlier close must not dismiss a dialog that has been reopened since.
        if (ownCloses.current) ownCloses.current -= 1;
        else onClose();
      }}
      onCancel={(event) => {
        // A file input's cancel bubbles too. Only this dialog's own closes it.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!busy) onClose();
      }}
      onPointerDown={both(onPointerDown, (event) => {
        event.currentTarget.removeAttribute("data-instant");
        pressedOutside.current = event.button === 0 && onBackdrop(event);
        drag.onPointerDown(event);
      })}
      onPointerMove={both(onPointerMove, drag.onPointerMove)}
      onPointerUp={both(onPointerUp, drag.onPointerUp)}
      onPointerCancel={both(onPointerCancel, drag.onPointerUp)}
      onLostPointerCapture={both(onLostPointerCapture, drag.onPointerUp)}
      onFocus={both(onFocus, drag.onFocus)}
      onClick={both(onClick, (event) => {
        // The second half of a double click opened nothing and closes nothing.
        if (dismissible && !busy && pressedOutside.current && event.detail < 2 && onBackdrop(event)) return onClose();
        // A link followed from inside leaves the dialog behind.
        const link = (event.target as Element).closest?.("a[href]");
        if (link && link.getAttribute("target") !== "_blank" && !event.metaKey && !event.ctrlKey) onClose();
      })}
      className={cn(
        "bisel-modal floating-surface fixed inset-0 overscroll-contain text-body",
        !panel && "overflow-y-auto rounded-dialog",
        !panel && (placement === "top" ? "mx-auto mt-[max(1rem,12dvh)] mb-auto max-h-[calc(100dvh-max(1rem,12dvh)-1rem)]" : "m-auto max-h-[calc(100dvh-2rem)]"),
        className,
      )}
    >
      {(sheet || panel) && (
        <div data-sheet-handle className="group/handle sticky top-0 z-10 flex h-5 shrink-0 items-end justify-center bg-surface sm:hidden">
          {heights ? (
            <button type="button" data-sheet-grabber aria-label={t.changeHeight} onClick={drag.next} className="relative rounded-full focus-ring before:absolute before:-inset-x-8 before:-top-4 before:-bottom-2">
              <Grabber />
            </button>
          ) : <Grabber />}
        </div>
      )}
      {shown}
    </dialog>
  );
}

const Grabber = () => <span aria-hidden className="block h-1 w-9 rounded-full bg-line-strong transition-[background-color,scale] duration-(--bisel-duration-press) group-active/handle:scale-x-125 group-active/handle:bg-ink-3" />;

export type DialogProps = Omit<ModalProps, "title" | "label" | "panel" | "placement" | "detents"> & {
  title: ReactNode;
  description?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** The buttons that end it. The main one goes last. */
  actions?: ReactNode;
  /** Without a cross there must be another visible way out. */
  hideClose?: boolean;
};

const widths = { sm: "w-[min(25rem,calc(100vw-2rem))]", md: "w-[min(30rem,calc(100vw-2rem))]", lg: "w-[min(45rem,calc(100vw-2rem))]" };

const dialogWords = { close: say.close };

/** Stops the page for one short thing: a question, a small form, a few steps. When what it holds changes size, so does it, without a jump. */
export function Dialog({ title, description, size = "md", actions, hideClose, className, children, ...modal }: DialogProps) {
  const t = useWords(dialogWords);
  return (
    <Modal className={cn(widths[size], className)} {...modal}>
      <AutoSize className="[&>div]:p-5 max-sm:in-data-sheet:[&>div]:pt-2">
        <div data-sheet-handle className="flex items-start gap-3">
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h2 className="text-title font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-body text-ink-2">{description}</p>}
          </div>
          {!hideClose && <QuietIconButton data-dialog-close size="sm" label={t.close} disabled={modal.busy} onClick={modal.onClose} className="-me-1.5 -mt-1 touch:-me-3 touch:-mt-2.5"><X aria-hidden /></QuietIconButton>}
        </div>
        {children && <div className="mt-4">{children}</div>}
        {actions && <div data-dialog-foot className="mt-6 flex flex-wrap justify-end gap-2">{actions}</div>}
      </AutoSize>
    </Modal>
  );
}

export type ConfirmDialogProps = Omit<DialogProps, "title" | "description" | "size" | "actions" | "hideClose" | "sheet" | "dismissible" | "busy" | "children"> & {
  /** The question, naming the thing: "Delete the Alder table quote?" */
  title: ReactNode;
  /** What happens then, and whether it can be undone. */
  description?: ReactNode;
  /** The verb, not "OK". */
  confirmLabel: ReactNode;
  cancelLabel?: ReactNode;
  tone?: "default" | "danger";
  /** Under the question: a field for the name of what's being deleted, say. */
  children?: ReactNode;
  /** Not yet: what's asked for inside, such as the name of what's being deleted, isn't there. */
  disabled?: boolean;
  /** A promise keeps the dialog open, waiting, until it settles; it closes unless it throws. */
  onConfirm: () => unknown;
};

const confirmDialogWords = { cancel: say.cancel, loadFailed: say.loadFailed };

/** Asks before something that is hard to undo. The safe answer starts with the focus. */
export function ConfirmDialog({ open, onClose, title, description, confirmLabel, cancelLabel, tone = "default", disabled, onConfirm, children, ...dialog }: ConfirmDialogProps) {
  const t = useWords(confirmDialogWords);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // What went wrong the last time has nothing to do with this time. It goes now, and not as the dialog was leaving, where it would have been seen to.
  const [asked, setAsked] = useState(open);
  if (asked !== open) {
    setAsked(open);
    if (open) setProblem(null);
  }
  return (
    <Dialog
      {...dialog}
      open={open}
      onClose={onClose}
      busy={busy}
      dismissible
      hideClose
      size="sm"
      title={title}
      description={description}
      actions={
        <>
          <Button data-autofocus variant={tone === "danger" ? "secondary" : "ghost"} disabled={busy} onClick={onClose}>{cancelLabel ?? t.cancel}</Button>
          <Button
            variant={(tone === "danger" ? "grave" : "primary") as ButtonVariant}
            loading={busy}
            disabled={disabled}
            onClick={async () => {
              setBusy(true);
              setProblem(null);
              try {
                await onConfirm();
                onClose();
              } catch (error) {
                setProblem(error instanceof Error ? error.message : t.loadFailed);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {problem && <p role="alert" className={cn("bisel-appear text-small text-bad", Boolean(children) && "mt-3")}>{problem}</p>}
    </Dialog>
  );
}

export type PanelProps = Omit<ModalProps, "title" | "label" | "panel" | "sheet" | "placement"> & {
  title: ReactNode;
  /** A word or two over the title, saying what kind of thing this is. */
  eyebrow?: ReactNode;
  icon?: ReactNode;
  /** Under the title, always in view: who or what the panel is about. */
  context?: ReactNode;
  size?: "md" | "lg";
  /** At the bottom, always in view. The main one goes last. */
  actions?: ReactNode;
  /** Beside the actions: a total, a warning. */
  supporting?: ReactNode;
  /** Wraps the body and the actions, for a form whose submit is one of them. */
  form?: (content: ReactNode) => ReactNode;
};

const panelWords = { close: say.close };

/** A record or a long form, opened beside the list it came from. Only its body scrolls. On a phone it's a sheet, which can rest half-way up with `detents`. */
export function Panel({ title, eyebrow, icon, context, size = "md", actions, supporting, form, className, children, ...modal }: PanelProps) {
  const t = useWords(panelWords);
  const content = (
    <>
      <div data-panel-body className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-(--gutter) py-5">{children}</div>
      {(actions || supporting) && (
        <div data-panel-footer data-dialog-foot className="flex shrink-0 flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line px-(--gutter) py-4">
          {supporting && <div className="min-w-0 flex-1 text-small text-ink-2">{supporting}</div>}
          <div className="flex max-w-full flex-wrap items-center justify-end gap-2">{actions}</div>
        </div>
      )}
    </>
  );
  return (
    <Modal panel className={cn(size === "lg" ? "w-[min(57.5rem,100vw)]" : "w-[min(35rem,100vw)]", className)} {...modal}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div data-panel-header className="shrink-0 border-b border-line px-(--gutter) py-4 max-sm:pt-1">
          <div data-sheet-handle className="flex min-h-8 items-center gap-3">
            {icon && <span aria-hidden className="shrink-0 text-ink-3 [&_svg]:size-5">{icon}</span>}
            <div className="min-w-0 flex-1 wrap-anywhere">
              {eyebrow && <p className="text-caption text-ink-3">{eyebrow}</p>}
              <h2 className="text-title font-semibold text-ink">{title}</h2>
            </div>
            <QuietIconButton data-dialog-close label={t.close} size="sm" disabled={modal.busy} onClick={modal.onClose} className="-me-2"><X aria-hidden /></QuietIconButton>
          </div>
          {context && <div data-panel-context className="mt-2 text-small wrap-anywhere text-ink-2">{context}</div>}
        </div>
        {form ? form(content) : content}
      </div>
    </Modal>
  );
}

/** A named part of a Panel's body. */
export function PanelSection({ title, description, children }: { title: ReactNode; description?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-body font-semibold wrap-anywhere text-ink">{title}</h3>
      {description && <p className="mt-0.5 text-small wrap-anywhere text-ink-3">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}
