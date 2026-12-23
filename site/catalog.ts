export type Entry = {
  slug: string;
  name: string;
  /** One line under the title, and in the index. */
  about: string;
  /** What the page documents, in order. */
  exports: string[];
  /** What the keyboard does, when it does more than Tab and Enter. */
  keys?: [string, string][];
};

export const catalog: { group: string; entries: Entry[] }[] = [
  {
    group: "Actions",
    entries: [
      { slug: "button", name: "Button", about: "Raised, with an edge that catches the light. It sinks when it’s pressed.", exports: ["Button", "ButtonLink", "IconButton", "ButtonGroup", "GroupButton", "ToggleButton", "CopyButton", "TextLink"] },
      { slug: "menu", name: "Menu", about: "A short list of actions or places, opened from a button or a right click.", exports: ["Menu", "MenuItem", "MenuLabel", "MenuSeparator", "ContextMenu"], keys: [["↓ or ↑", "Opens it from its button, then moves through it"], ["A letter", "Goes to the entry that starts with it"], ["Home, End", "First and last"], ["Esc", "Closes it and gives the focus back"]] },
      { slug: "command-palette", name: "Command palette", about: "Every place and action, by name, from the keyboard.", exports: ["CommandPalette"], keys: [["⌘K or Ctrl K", "Opens and closes it from anywhere"], ["↓ ↑", "Moves"], ["Enter", "Goes there"]] },
    ],
  },
  {
    group: "Forms",
    entries: [
      { slug: "form", name: "Form", about: "Labels, hints and errors, checked where they’re typed.", exports: ["Form", "Field", "FieldRow", "FormSection", "FormActions", "SubmitButton"] },
      { slug: "input", name: "Input", about: "Text, money, search and longer notes. Flat and outlined where buttons are raised.", exports: ["Input", "Textarea", "AmountInput", "SearchInput"] },
      { slug: "select", name: "Select", about: "One from a list: the platform’s own, or one you can type into.", exports: ["Select", "Combobox"], keys: [["↓ ↑", "Opens the list and moves"], ["Enter", "Chooses"], ["Esc", "Closes it and puts the choice back"]] },
      { slug: "tag-picker", name: "Tag picker", about: "Several words from a list, kept inside the field.", exports: ["TagPicker"], keys: [["Backspace", "Takes back the last one"], ["Enter", "Adds or removes the one that’s marked"]] },
      { slug: "checkbox", name: "Checkbox", about: "Yes or no, applied with the rest of the form.", exports: ["Checkbox"] },
      { slug: "radio-group", name: "Radio group", about: "One of a few, all of them in view.", exports: ["RadioGroup"] },
      { slug: "switch", name: "Switch", about: "On or off, at once.", exports: ["Switch"] },
      { slug: "slider", name: "Slider", about: "A number where the feel matters more than the figure.", exports: ["Slider", "RangeSlider", "Fader"], keys: [["Arrows", "One step"], ["Page Up, Page Down", "Ten"], ["Home, End", "Lowest and highest"]] },
      { slug: "segmented", name: "Segmented", about: "One of a few, side by side. The selection slides.", exports: ["Segmented"], keys: [["← →", "Moves the choice"], ["Home, End", "First and last"]] },
      { slug: "date-input", name: "Date", about: "Typed in the reader’s own order, or picked from a month.", exports: ["DateInput", "Calendar"], keys: [["↓", "Opens the month from the field"], ["Arrows", "By day and by week"], ["Page Up, Page Down", "By month"], ["Home, End", "The week’s first and last day"]] },
      { slug: "file-upload", name: "File upload", about: "Dropped, pasted or chosen, with a reason for each one refused.", exports: ["FileUpload", "FileList", "FileRow", "FileName", "FileIcon"] },
      { slug: "filter-bar", name: "Filter bar", about: "What narrows a list, in one row, with a way back.", exports: ["FilterBar", "FilterSelect"] },
    ],
  },
  {
    group: "Content",
    entries: [
      { slug: "card", name: "Card", about: "One subject on its own surface, alone or in a well.", exports: ["Card", "Well", "Facts"] },
      { slug: "badge", name: "Badge and tag", about: "A state, a kind, a count, and the words people file things under.", exports: ["Badge", "Count", "Tag", "Stage"] },
      { slug: "avatar", name: "Avatar", about: "People: a face, a few faces, or a name with the rest a hover away.", exports: ["Avatar", "AvatarGroup", "Person"] },
      { slug: "stat", name: "Stat", about: "One figure, its name, and which way it’s going.", exports: ["Stat", "StatGrid", "Delta"] },
      { slug: "table", name: "Table", about: "Records to compare. It answers to its own width, not the window’s.", exports: ["Table", "Pagination"] },
      { slug: "chart", name: "Chart", about: "Bars to compare and a line the size of a word. No chart library.", exports: ["BarChart", "ChartHeader", "Sparkline"], keys: [["← →", "Reads the values one position at a time"]] },
      { slug: "board", name: "Board", about: "Work moving through stages. Pick up a card and the board shows where it can go.", exports: ["Board", "BoardCard"], keys: [["Arrows", "From card to card"], ["Alt ← →", "Moves the card to the next column"], ["Alt ↑ ↓", "Moves it within its column, when the order is yours"], ["Esc", "Lets go of a card being dragged"]] },
      { slug: "event-calendar", name: "Event calendar", about: "A month with what happens in it. A list where it’s narrow.", exports: ["EventCalendar"] },
      { slug: "activity", name: "Activity", about: "What happened and what was said, in one line of time.", exports: ["Activity", "CommentBox", "RelativeTime"] },
      { slug: "steps", name: "Steps", about: "Where someone is in something with an order.", exports: ["Steps"] },
      { slug: "tree", name: "Tree", about: "Things inside things, fetched as they’re opened.", exports: ["Tree"], keys: [["→ ←", "Opens and closes, or goes in and out"], ["↓ ↑", "Next and previous"], ["A letter", "Goes to the next one that starts with it"]] },
      { slug: "disclosure", name: "Disclosure", about: "More, for those who want it.", exports: ["Disclosure", "Accordion"] },
      { slug: "kbd", name: "Keyboard key", about: "The keys that do the same thing, beside the thing.", exports: ["Kbd"] },
    ],
  },
  {
    group: "Feedback",
    entries: [
      { slug: "notice", name: "Notice", about: "Something to know before going on.", exports: ["Notice"] },
      { slug: "toast", name: "Toast", about: "Something that just happened, from anywhere in the code.", exports: ["Toaster"] },
      { slug: "progress", name: "Progress", about: "Bars, spinners and the shapes of what’s coming.", exports: ["Progress", "Spinner", "Skeleton"] },
      { slug: "empty-state", name: "Empty state", about: "Nothing here, and what to do about it.", exports: ["EmptyState"] },
    ],
  },
  {
    group: "Motion",
    entries: [
      { slug: "ticker", name: "Ticker", about: "A figure whose digits roll to their new value.", exports: ["Ticker"] },
      { slug: "reveal", name: "Reveal", about: "Things that open, change size or take another’s place, without a jump.", exports: ["Reveal", "Swap", "AutoSize"] },
      { slug: "rearrange", name: "Rearrange", about: "Lists that glide into a new order, and selections that slide.", exports: ["Rearrange", "Glide"] },
    ],
  },
  {
    group: "Overlays",
    entries: [
      { slug: "dialog", name: "Dialog", about: "Stops the page for one short thing. The browser’s own, polished.", exports: ["Dialog", "ConfirmDialog", "Modal"], keys: [["Esc", "Closes it, unless work is running"]] },
      { slug: "panel", name: "Panel", about: "A record beside its list. A sheet you can throw back down on a phone.", exports: ["Panel", "PanelSection"], keys: [["Esc", "Closes it"]] },
      { slug: "popover", name: "Popover", about: "A few fields that belong to a button.", exports: ["Popover"], keys: [["Esc", "Closes it and gives the focus back"]] },
      { slug: "tooltip", name: "Tooltip", about: "A few words about a control, or a card with more.", exports: ["Tooltip", "InfoTip", "HoverCard"] },
    ],
  },
  {
    group: "Layout",
    entries: [
      { slug: "app-shell", name: "App shell", about: "The frame of an app: a sidebar that folds, a top bar, and a bar for the thumb.", exports: ["AppShell", "Sidebar", "SidebarGroup", "SidebarLink", "TopBar", "MobileNav"], keys: [["[", "Folds and unfolds the sidebar"]] },
      { slug: "page-header", name: "Page header", about: "What a page is, the way back up, and light or dark.", exports: ["PageHeader", "Breadcrumbs", "BackLink", "AppearanceToggle"] },
      { slug: "tabs", name: "Tabs", about: "Parts of one thing, or pages that look like it.", exports: ["Tabs", "TabLinks"], keys: [["← →", "Moves between tabs"], ["Home, End", "First and last"]] },
    ],
  },
];

export const entries = catalog.flatMap((group) => group.entries);
export const guides = [
  { path: "/docs/start", name: "Getting started" },
  { path: "/docs/style", name: "The style" },
  { path: "/docs/theming", name: "Theming" },
];
