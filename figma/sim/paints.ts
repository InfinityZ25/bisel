/*
 * Paints, effects and guides: checked as they come in, and in the shape Figma
 * keeps them when they're read back.
 */
import type { Doc } from "./document.ts";
import { no } from "./errors.ts";
import { check, copied, shapeNamed } from "./validate.ts";

type Fields = Record<string, unknown>;

const PAINTS = { is: "array", of: shapeNamed("Paint") } as const;

export function checkPaints(doc: Doc, property: string, value: unknown): Fields[] {
  check(property, PAINTS, value);
  return (value as Fields[]).map((paint) => {
    const made: Fields = { ...copied(paint) };
    made.visible ??= true;
    made.opacity ??= 1;
    made.blendMode ??= "NORMAL";
    if (paint.type === "SOLID") made.boundVariables ??= {};
    if (paint.type === "IMAGE") {
      const hash = paint.imageHash as string | null;
      // [notes: IMAGE paints validate imageHash as SHA-1]
      if (hash !== null && !/^[0-9a-f]{40}$/.test(hash)) no("Invalid SHA1 hash");
      if (hash && !doc.images.has(hash)) doc.note("image", `A paint has the image ${hash}, which isn't in this file`);
      made.imageTransform ??= [
        [1, 0, 0],
        [0, 1, 0],
      ];
      made.scalingFactor ??= 0.5;
      made.rotation ??= 0;
      made.filters ??= {};
    }
    if (paint.type === "PATTERN") no("Pattern paints must be set with setFillsAsync or setStrokesAsync");
    if (paint.type === "SHADER") no("Shader not imported. Call figma.importShaderById(id) first.");
    known(doc, made);
    for (const stop of (made.gradientStops as Fields[] | undefined) ?? []) {
      stop.boundVariables ??= {};
      known(doc, stop);
    }
    return made;
  });
}

function known(doc: Doc, thing: Fields) {
  for (const alias of Object.values((thing.boundVariables as Record<string, { id: string }> | undefined) ?? {})) {
    if (!doc.variables.has(alias.id)) no(`The variable with id "${alias.id}" does not exist`);
  }
}

export function checkEffects(doc: Doc, value: unknown): Fields[] {
  // A plain blur may be written without saying it's plain. [guide: plugin-api-patterns, Background Blur]
  const said = Array.isArray(value)
    ? value.map((effect: Fields) => (effect && typeof effect === "object" && /_BLUR$/.test(String(effect.type)) && !("blurType" in effect) ? { ...effect, blurType: "NORMAL" } : effect))
    : value;
  check("effects", { is: "array", of: shapeNamed("Effect") }, said);
  return (said as Fields[]).map((effect) => {
    const made: Fields = { ...copied(effect) };
    // Which may differ along the two sides, but not from each other. [typings: NoiseEffectBase.noiseSizeVector]
    const grain = effect.noiseSizeVector as { x: number } | undefined;
    if (grain && grain.x !== effect.noiseSize) no(`Effect noiseSize (${String(effect.noiseSize)}) does not match noiseSizeVector.x (${grain.x}).`);
    if (effect.type === "SHADER") no("Shader not imported. Call figma.importShaderById(id) first.");
    // "Must be >= 1." [typings: GlassEffect.depth]
    if (effect.type === "GLASS" && (effect.depth as number) < 1) no('Property "effects" failed validation: Too small: expected number to be >=1 at .depth');
    if (effect.type === "DROP_SHADOW" || effect.type === "INNER_SHADOW") made.spread ??= 0;
    if (effect.type === "DROP_SHADOW") made.showShadowBehindNode ??= false;
    made.boundVariables ??= {};
    known(doc, made);
    return made;
  });
}

const RED = { r: 1, g: 0, b: 0, a: 0.1 };

export function checkGuides(doc: Doc, value: unknown): Fields[] {
  check("layoutGrids", { is: "array", of: shapeNamed("LayoutGrid") }, value);
  return (value as Fields[]).map((grid) => {
    const made: Fields = { ...copied(grid) };
    made.visible ??= true;
    made.color ??= RED;
    made.boundVariables ??= {};
    known(doc, made);
    return made;
  });
}

/** Every field an effect may have a variable for. A blur has only its radius. [typings: VariableBindableEffectField] */
export const EFFECT_FIELDS: Record<string, "COLOR" | "FLOAT"> = { color: "COLOR", radius: "FLOAT", spread: "FLOAT", offsetX: "FLOAT", offsetY: "FLOAT" };
export const GUIDE_FIELDS = ["sectionSize", "count", "offset", "gutterSize"];
