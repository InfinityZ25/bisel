"use client";

import { isValidElement, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTextScale, type IconType } from "../icons/icon";

import { Room } from "./room";
import { Spinner } from "./spinner";
import { Swap } from "./swap";
import { Text, type TextSize } from "./text";

export type FaceProps = {
  icon?: IconType;
  loading?: boolean;
  /** Of the words. */
  size: TextSize;
  /** Of the icon. */
  mark: number;
  gap: number;
  color: string;
  children?: ReactNode;
};

/** What some words say, to tell when they've become others. */
function said(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(said).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? said(node.props.children) : "";
}
/** Whether it's something to read, which has to be in a Text, or already a piece of the screen. */
const isWords = (node: ReactNode) => (Array.isArray(node) ? node : [node]).every((each) => !isValidElement(each));

/**
 * The icon and the words of whatever's pressed. When either changes the old one
 * goes as the new one comes, and the button takes its new width. A figure in the
 * words changes where it stands. Until something changes there's only the icon
 * and the words.
 */
export function Face({ icon: Icon, loading = false, size, mark, gap, color, children }: FaceProps) {
  const scale = useTextScale();
  // An icon carries less weight than a word, so its side gets 2 less, and the two together look centred.
  const picture = {
    id: loading ? "loading" : Icon ? (Icon.displayName ?? Icon.name ?? "icon") : "",
    children: loading ? <Spinner size={mark} color={color} /> : Icon ? <Icon size={mark} color={color} strokeWidth={1.75} /> : null,
  };
  const text = said(children);
  const words = {
    id: text.replace(/\d/g, "0"),
    children:
      children === undefined || children === null ? null : isWords(children) ? (
        // With letters this large a line isn't enough for most of what a button says.
        <Text size={size} weight="medium" numberOfLines={scale > 1.3 ? undefined : 1} style={[styles.words, { color }]}>
          {children}
        </Text>
      ) : (
        children
      ),
  };
  const watch = `${picture.id}|${text}|${scale}`;
  const [first] = useState(watch);
  /** How it was the last time it was drawn, and how wide. */
  const seen = useRef({ picture, words });
  const place = useRef<ComponentRef<typeof View>>(null);
  const [turned, setTurned] = useState<{ width?: number; picture: typeof picture; words: typeof words } | null>(null);
  if (!turned && watch !== first) setTurned({ width: (place.current as unknown as { offsetWidth?: number } | null)?.offsetWidth, ...seen.current });
  useLayoutEffect(() => {
    seen.current = { picture, words };
  });
  const row = [styles.row, { gap: picture.children && words.children ? gap : 0 }];
  if (!turned)
    return (
      <View ref={place} style={row}>
        {picture.children && <View style={styles.icon}>{picture.children}</View>}
        {words.children}
      </View>
    );
  return (
    <Room axis="width" watch={watch} from={turned.width}>
      <View style={row}>
        <Swap id={picture.id} was={turned.picture} style={picture.children ? styles.icon : undefined}>{picture.children}</Swap>
        <Swap id={words.id} was={turned.words} style={styles.own}>{words.children}</Swap>
      </View>
    </Room>
  );
}

const styles = StyleSheet.create({
  icon: { marginStart: -2 },
  words: { flexShrink: 1, textAlign: "center", userSelect: "none" },
  row: { flexDirection: "row", alignItems: "center", flexShrink: 1, minWidth: 0 },
  own: { flexShrink: 1, minWidth: 0 },
});
