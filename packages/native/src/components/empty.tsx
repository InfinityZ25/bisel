"use client";

import type { ReactNode } from "react";
import { Platform, StyleSheet, View, type TextStyle, type ViewProps } from "react-native";

import { useTextScale, type IconType } from "../icons/icon";
import { isThere, wordsOf } from "../lib/names";
import { useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Text } from "./text";

export type EmptyStateProps = Omit<ViewProps, "children"> & {
  /** What will be here, or what was looked for: one of @bisel/native/icons, or one of yours. */
  icon?: IconType;
  /** What isn't here, in a few words. */
  title: ReactNode;
  /** How to get the first one here, or how to find what's missing. */
  children?: ReactNode;
  /** The button that does it. */
  action?: ReactNode;
  /** "sm" is for inside of a card or under a search. */
  size?: "sm" | "md";
};

const useStyles = makeStyles(({ edges, radius }) => ({
  stand: { ...edges.raised, borderRadius: radius.card, alignItems: "center", justifyContent: "center", marginBottom: 12 },
}));

/** Nothing here, and what to do about it. */
export function EmptyState({ icon: Icon, title, action, size = "md", style, children, ...props }: EmptyStateProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = useTextScale();
  // It's a picture, so it stops at half as large again.
  const grown = Math.min(scale, 1.5);
  return (
    <View {...props} style={[fixed.box, size === "sm" ? fixed.low : fixed.tall, style]}>
      {Icon && (
        <View style={[styles.stand, { width: 44 * grown, height: 44 * grown }]}>
          <Icon size={(20 * grown) / scale} color={colors.ink3} strokeWidth={1.75} />
        </View>
      )}
      {wordsOf(title) === null ? title : <Text weight="medium" textBreakStrategy="balanced" style={[fixed.words, balanced]}>{title}</Text>}
      {isThere(children) && <View style={fixed.says}>{wordsOf(children) === null ? children : <Text size="small" tone="ink3" textBreakStrategy="balanced" style={[fixed.words, balanced]}>{children}</Text>}</View>}
      {isThere(action) && <View style={fixed.action}>{action}</View>}
    </View>
  );
}

/** Lines about as long as each other. An Android is told by a prop, and an iPhone has no word for it. */
const balanced = Platform.OS === "web" ? ({ textWrap: "balance" } as unknown as TextStyle) : undefined;

const fixed = StyleSheet.create({
  box: { alignItems: "center", paddingHorizontal: 24 },
  tall: { paddingVertical: 48 },
  low: { paddingVertical: 24 },
  words: { textAlign: "center" },
  says: { marginTop: 4, maxWidth: 320, alignItems: "center" },
  action: { marginTop: 16, maxWidth: "100%" },
});
