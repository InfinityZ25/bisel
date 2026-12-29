import { fireEvent } from "@testing-library/react-native";

type Node = { props: Record<string, unknown>; children: unknown[] };

/** Tells everything inside of something how wide it is: nothing's laid out in a test, and what's drawn in points waits to be told. */
export async function layOut(inside: unknown, width: number, height = 44) {
  const listeners: Node[] = [];
  const look = (node: Node) => {
    if (typeof node !== "object" || !node) return;
    if (node.props.onLayout) listeners.push(node);
    (node.children as Node[]).forEach(look);
  };
  look(inside as Node);
  for (const each of listeners) await fireEvent(each as never, "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height } } });
}
