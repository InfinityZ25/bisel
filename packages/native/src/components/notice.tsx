"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type ViewProps } from "react-native";

import { CircleAlert, CircleCheck, Info, Sparkles, TriangleAlert, X } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { announce } from "../lib/announce";
import { seeThrough } from "../lib/color";
import { isThere, wordsOf } from "../lib/names";
import { Press, reach } from "../lib/press";
import * as say from "../lib/say";
import { useTheme, useWords } from "../theme/provider";
import { text } from "../theme/tokens";

import { useTone, type Tone } from "./badge";
import { Reveal } from "./room";
import { Text } from "./text";

const marks: Record<Tone, IconType> = { neutral: Info, accent: Info, highlight: Sparkles, good: CircleCheck, warn: TriangleAlert, bad: CircleAlert };

export type NoticeProps = Omit<ViewProps, "children"> & {
  /** Whether it's good to know, or has to be seen to. A bad one is said aloud as it appears. */
  tone?: Tone;
  /** What it is, when there's more to say under it. */
  title?: ReactNode;
  /** One thing to do about it. In a narrow one it goes under the words. */
  action?: ReactNode;
  /** Whether it shows. Change it and the page makes room for the notice, or closes up after it. */
  open?: boolean;
  /** Gives it a cross. Called as it starts to leave: remember that it was read, and leave the notice where it is. */
  onDismiss?: () => void;
  children?: ReactNode;
};

const noticeWords = { close: say.close };

/** Something to know before going on, in the page where it matters. What just happened is a toast. */
export function Notice({ tone = "neutral", title, action, open, onDismiss, style, children, ...props }: NoticeProps) {
  const t = useWords(noticeWords);
  const { colors, radius } = useTheme();
  const { ground, ink } = useTone(tone);
  const scale = useTextScale();
  const [dismissed, setDismissed] = useState(false);
  const Mark = marks[tone];
  const shows = open ?? !dismissed;
  const [name, says] = [wordsOf(title), wordsOf(children)];

  // A browser says an alert by itself, and a phone has to be told. Only words can be.
  const aloud = tone === "bad" && shows && Platform.OS !== "web" ? [name, says].filter(Boolean).join(". ") : "";
  useEffect(() => announce(aloud), [aloud]);

  const notice = (
    <View {...props} style={[fixed.box, { backgroundColor: ground, borderRadius: radius.card }, style]}>
      <View style={[fixed.mark, { height: text.body.lineHeight * scale }]}><Mark size={16} color={ink} strokeWidth={1.75} /></View>
      <View style={fixed.row}>
        {/* Both at once to a screen reader, unless there's something in there to press. */}
        <View accessible={name !== null && says !== null} {...(tone === "bad" && { role: "alert" as const })} style={fixed.words}>
          {isThere(title) && (name === null ? title : <Text weight="medium" style={{ color: ink }}>{title}</Text>)}
          {isThere(children) && (says === null ? children : <Text {...(isThere(title) ? { tone: "ink2" } : { weight: "medium", style: { color: ink } })}>{children}</Text>)}
        </View>
        {isThere(action) && <View style={fixed.action}>{action}</View>}
      </View>
      {onDismiss && (
        <Press
          aria-label={t.close}
          tint={seeThrough(colors.ink, 0.12)}
          hitSlop={reach(24)}
          onPress={() => {
            setDismissed(true);
            onDismiss();
          }}
          style={fixed.cross}
        >
          <X size={14} color={ink} strokeWidth={2.25} />
        </Press>
      )}
    </View>
  );
  return open !== undefined || onDismiss ? <Reveal open={shows}>{notice}</Reveal> : notice;
}

const fixed = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  // At the middle of the first line, however tall that is.
  mark: { justifyContent: "center", flexShrink: 0 },
  row: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 10 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 192, minWidth: 0 },
  action: { flexShrink: 0, maxWidth: "100%" },
  cross: { minWidth: 24, minHeight: 24, borderRadius: 999, alignItems: "center", justifyContent: "center", marginEnd: -6, marginVertical: -1 },
});
