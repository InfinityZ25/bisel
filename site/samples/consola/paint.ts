/* For what's painted once and laid down in every picture. */

/** A drawing of its own, as sharp as the screen it's for. */
export function canvasOf(width: number, height: number, sharp: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: Math.ceil(width * sharp), height: Math.ceil(height * sharp) });
  const context = canvas.getContext("2d")!;
  context.scale(sharp, sharp);
  draw(context);
  return canvas;
}

/** What's filled next throws a shade. It's in pixels of the screen, whatever the drawing is measured in. */
export const shade = (context: CanvasRenderingContext2D, ink: string, soft: number, down: number) => void Object.assign(context, { shadowColor: ink, shadowBlur: soft, shadowOffsetY: down });
