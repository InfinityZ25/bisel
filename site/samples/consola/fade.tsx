import { useState, type CSSProperties } from "react";

/**
 * A light that turns into another: the new one comes up over the old one, which
 * goes once it can't be seen any more. Nothing is painted twice.
 */
export function Fade({ name, className, style }: { /** What tells one from the next. */ name: string; className?: string; style?: CSSProperties }) {
  const [layers, setLayers] = useState([{ id: 0, name, style }]);
  const last = layers[layers.length - 1];
  if (last.name !== name) setLayers([...layers.slice(-2), { id: last.id + 1, name, style }]);
  return layers.map((layer, index) => <i key={layer.id} data-over={index > 0 || layer.id > 0 || undefined} className={className} style={layer.style} onAnimationEnd={() => layer === last && setLayers([layer])} />);
}
