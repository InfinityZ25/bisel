const pictures = import.meta.glob<string>("../*/picture-*.webp", { eager: true, query: "?url", import: "default" });

/** The sample as it opens, by day or after dark, if anybody has taken its picture yet. */
export const pictureOf = (slug: string, mode: "light" | "dark"): string | undefined => pictures[`../${slug}/picture-${mode}.webp`];
