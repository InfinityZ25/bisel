/* What an element knows of its component. scripts/meta.mjs reads it from Bisel's types, and the build gives each element its own. */

/** How a prop is written in markup, and what may be in it. */
export type Kind =
  | "string"
  | "number"
  | "boolean"
  /** A word, a number or a yes: whichever it looks like. */
  | "mixed"
  /** Something to draw: words, an element, or a <bisel-part slot="…">. */
  | "node"
  | "data"
  /** Data in which some of it may be drawn: rows, columns, items. */
  | "data+nodes"
  | "function"
  /** A function that says what to draw, for each of several. */
  | "draw"
  | "event";

/** One component, as it's in meta.json. */
export type Entry = {
  tag: string;
  /** Where it is in Bisel's dist. */
  file: string;
  props: Record<string, Kind>;
  required?: string[];
  /** Whatever isn't a prop of its own goes to the native element in it. */
  rest?: boolean;
  /** That native element's class, and whether it's one a form has a value from. */
  element?: string;
  control?: boolean;
  /** Its ref is a thing with functions, and these are their names. */
  handle?: string[];
  ref?: boolean;
  className?: boolean;
  style?: boolean;
  children?: Kind;
  childrenType?: string;
  /** A value, and the event that says it has another. */
  two?: Record<string, string>;
  /** Events it looks for to know what to be: with onRemove a tag has a cross. */
  asks?: string[];
};

/** What the build keeps of that for the element. */
export type Spec = Pick<Entry, "tag" | "props" | "rest" | "element" | "control" | "handle" | "ref" | "children" | "two" | "asks"> & {
  /** Data it can't be drawn without. */
  needs?: string[];
  /** Values it has to be given, so it never keeps one itself. */
  needsTwo?: string[];
};

/** What can't be read from the types. See overrides.ts. */
export type Extra = {
  /** Children of these tags aren't drawn by themselves: they say how a piece of this one is. */
  takes?: string[];
  /** Nothing can be between it and its children: it looks after their places, or the browser does. */
  bare?: boolean;
  /** Its children are drawn one by one, each in a frame of its own, so each has to be a <bisel-part>. */
  apart?: boolean;
  needs?: string[];
};

export type Meta = Spec & Extra & {
  /** The prop for each attribute. */
  attrs: Record<string, string>;
  events: string[];
  /** The value each event changes, by the event's prop. */
  goes: Record<string, string>;
  /** Where a value starts, for those that go back to it when a form is reset. */
  starts: Record<string, string>;
  /** Props that draw one of several, by what their parts are called: item, cell. */
  each: Record<string, string>;
  /** The value the browser keeps in the control, when the component leaves it to it. */
  native?: "value" | "checked";
  /** An id tells it that it shows something else now, and it has the old go as the new comes. */
  turns: boolean;
};

export const kebab = (name: string) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();
/** onCheckedChange is heard as checked-change. */
export const eventName = (prop: string) => kebab(prop.slice(2));

/** Two lists of the same things. */
export const same = (one: unknown[], other: unknown[]) => one.length === other.length && one.every((each, index) => each === other[index]);

/** Works out once, for a class, what every one of its elements asks. */
export function describe(spec: Spec, extra: Extra = {}): Meta {
  const { two = {} } = spec;
  const props = { ...spec.props };
  const meta: Meta = { ...spec, ...extra, props, attrs: {}, events: [], goes: {}, starts: {}, each: {}, turns: "id" in props };
  // The browser tells of a click by itself, and it passes through the element on its way.
  delete props.onClick;
  if (spec.control) {
    if (two.checked && !props.checked) meta.native = "checked";
    else if (!props.value) meta.native = "value";
  }
  if (meta.native) props[meta.native] = meta.native === "checked" ? "boolean" : "string";
  for (const name in props) {
    if (props[name] === "event") meta.events.push(name);
    else meta.attrs[kebab(name)] = name;
    if (props[name] === "draw") meta.each[kebab(name.replace(/^render/, ""))] = name;
  }
  for (const prop in two) {
    meta.goes[two[prop]] = prop;
    const start = `default${prop[0].toUpperCase()}${prop.slice(1)}`;
    if (start in props) meta.starts[prop] = start;
  }
  return meta;
}
