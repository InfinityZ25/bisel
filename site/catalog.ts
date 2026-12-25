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
      { slug: "hold-button", name: "Hold button", about: "Held, not pressed, for what shouldn’t happen by accident.", exports: ["HoldButton"], keys: [["Space or Enter", "Held down, fills it. Let go early and it runs back"], ["Esc", "Changes your mind while it’s held"]] },
      { slug: "power-button", name: "Power button", about: "The one big thing on a screen. Its ring wakes as you come near, runs round while it’s working and holds when it’s on.", exports: ["PowerButton"] },
      { slug: "menu", name: "Menu", about: "A short list of actions or places, opened from a button or a right click.", exports: ["Menu", "MenuItem", "Submenu", "MenuLabel", "MenuSeparator", "ContextMenu"], keys: [["↓ or ↑", "Opens it from its button, then moves through it"], ["→ ←", "Into a submenu, and back"], ["A letter", "Goes to the entry that starts with it"], ["Home, End", "First and last"], ["Esc", "Closes it and gives the focus back"]] },
      { slug: "radial-menu", name: "Radial menu", about: "Actions that open round the finger. Press and hold, slide to one and let go. Once the hand knows the way, a flick is enough.", exports: ["RadialMenu"], keys: [["Menu, or Shift F10", "Opens it over what has the focus"], ["Arrows", "From one action to the next"], ["A letter", "Goes to the action that starts with it"], ["Enter", "Does it, or opens the ring behind it"], ["Esc", "Back a ring, then closes it"]] },
      { slug: "toolbar", name: "Toolbar", about: "Tools in one bar: actions, switches and choices. What doesn’t fit goes into a menu.", exports: ["Toolbar"], keys: [["← →", "From tool to tool"], ["Home, End", "First and last"], ["Tab", "Leaves the bar"]] },
      { slug: "command-palette", name: "Command palette", about: "Every place and action, by name, from the keyboard.", exports: ["CommandPalette"], keys: [["⌘K or Ctrl K", "Opens and closes it from anywhere"], ["↓ ↑", "Moves"], ["Enter", "Goes there"]] },
    ],
  },
  {
    group: "Forms",
    entries: [
      { slug: "form", name: "Form", about: "Labels, hints and errors, checked where they’re typed.", exports: ["Form", "Field", "FieldRow", "FormSection", "FormActions", "SubmitButton"] },
      { slug: "input", name: "Input", about: "Text, money, search and longer notes. Flat and outlined where buttons are raised.", exports: ["Input", "Textarea", "AmountInput", "SearchInput", "PasswordInput"] },
      { slug: "pin-input", name: "PIN input", about: "A short code, a character to a box, over one real field.", exports: ["PinInput"], keys: [["← →", "From box to box"], ["Backspace", "Takes back the last one"], ["Home, End", "First and last"]] },
      { slug: "select", name: "Select", about: "One from a list: the platform’s own, or one you can type into.", exports: ["Select", "Combobox"], keys: [["↓ ↑", "Opens the list and moves"], ["Enter", "Chooses"], ["Esc", "Closes it and puts the choice back"]] },
      { slug: "tag-picker", name: "Tag picker", about: "Several words from a list, kept inside the field.", exports: ["TagPicker"], keys: [["Backspace", "Takes back the last one"], ["Enter", "Adds or removes the one that’s marked"]] },
      { slug: "checkbox", name: "Checkbox", about: "Yes or no, applied with the rest of the form.", exports: ["Checkbox"] },
      { slug: "radio-group", name: "Radio group", about: "One of a few, all of them in view.", exports: ["RadioGroup"] },
      { slug: "switch", name: "Switch", about: "On or off, at once. Press it, or take the thumb across.", exports: ["Switch"] },
      { slug: "slider", name: "Slider", about: "A number where the feel matters more than the figure.", exports: ["Slider", "RangeSlider", "Fader"], keys: [["Arrows", "One step"], ["Page Up, Page Down", "Ten"], ["Home, End", "Lowest and highest"]] },
      { slug: "dial", name: "Dial", about: "A number you turn: a knob for a desk, or a ring for the one that matters.", exports: ["Dial"], keys: [["Arrows", "One step"], ["Page Up, Page Down", "Ten"], ["Home, End", "Lowest and highest"], ["Delete", "Back to where it started"], ["Shift, while dragging", "Moves it eight times finer"]] },
      { slug: "color-picker", name: "Colour picker", about: "Any colour, or one of a few you’ve chosen.", exports: ["ColorPicker", "ColorSwatches"], keys: [["Arrows", "Across and up in the square, or along a rail"], ["Shift and an arrow", "Ten at a time in the square"], ["Page Up, Page Down", "Brighter and darker"]] },
      { slug: "stepper", name: "Stepper", about: "A small number, a press at a time.", exports: ["NumberStepper"], keys: [["↑ ↓", "One step"], ["Page Up, Page Down", "Ten"], ["Home, End", "Lowest and highest"]] },
      { slug: "wheel-picker", name: "Wheel picker", about: "A drum of choices to throw: an hour, a day, a kind of timber.", exports: ["WheelPicker", "WheelPickerGroup"], keys: [["↑ ↓", "Next and previous"], ["Page Up, Page Down", "Several at a time"], ["Home, End", "First and last"], ["Letters or figures", "Goes to the row that starts with them"]] },
      { slug: "rating", name: "Rating", about: "How good something was, in stars or anything else.", exports: ["Rating"], keys: [["Arrows", "One more, one less"], ["Delete", "Takes it back"]] },
      { slug: "segmented", name: "Segmented", about: "One of a few, side by side. The selection slides, or is slid.", exports: ["Segmented"], keys: [["← →", "Moves the choice"], ["Home, End", "First and last"]] },
      { slug: "date-input", name: "Date", about: "Typed in the reader’s own order, or picked from a month.", exports: ["DateInput", "Calendar"], keys: [["↓", "Opens the month from the field"], ["Arrows", "By day and by week"], ["Page Up, Page Down", "By month"], ["Home, End", "The week’s first and last day"]] },
      { slug: "date-range", name: "Date range", about: "From one day to another, typed or drawn across two months.", exports: ["DateRangeInput", "RangeCalendar"], keys: [["↓", "Opens the months from the field"], ["Arrows", "By day and by week, with the stretch following"], ["Enter", "Puts down the first day, then the last"], ["Page Up, Page Down", "By month"], ["Esc", "Takes the first day back"]] },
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
      { slug: "meter", name: "Meter", about: "How much of something there is, out of what there’s room for. A bar or a ring.", exports: ["Meter"] },
      { slug: "carousel", name: "Carousel", about: "Things side by side, with room for only some of them. Scrolled, thrown or stepped through.", exports: ["Carousel"], keys: [["← →", "One place at a time"], ["Home, End", "First and last"]] },
      { slug: "compare", name: "Compare", about: "Before and after, one over the other, with the edge between them to drag.", exports: ["Compare"], keys: [["← →", "Move the edge a hundredth"], ["Page Up, Page Down", "A tenth"], ["Home, End", "All of one, or all of the other"]] },
      { slug: "board", name: "Board", about: "Work moving through stages. Pick up a card and the board shows where it can go.", exports: ["Board", "BoardCard"], keys: [["Arrows", "From card to card"], ["Alt ← →", "Moves the card to the next column"], ["Alt ↑ ↓", "Moves it within its column, when the order is yours"], ["Esc", "Lets go of a card being dragged"]] },
      { slug: "sortable-list", name: "Sortable list", about: "Things in an order someone decides. Take one and the others make way.", exports: ["SortableList"], keys: [["Space", "Picks up the one whose handle has the focus, and puts it down"], ["Arrows", "Move it"], ["Home, End", "First and last"], ["Esc", "Puts it back"]] },
      { slug: "swipe-row", name: "Swipe row", about: "A row with things to do behind it. Slide it aside, or open its menu.", exports: ["SwipeRow"], keys: [["Enter", "Opens the menu, on the row’s button"], ["Esc", "Puts back a row that’s open"]] },
      { slug: "event-calendar", name: "Event calendar", about: "A month with what happens in it. A list where it’s narrow.", exports: ["EventCalendar"] },
      { slug: "activity", name: "Activity", about: "What happened and what was said, in one line of time.", exports: ["Activity", "CommentBox", "RelativeTime"] },
      { slug: "steps", name: "Steps", about: "Where someone is in something with an order.", exports: ["Steps"] },
      { slug: "tree", name: "Tree", about: "Things inside things, fetched as they’re opened.", exports: ["Tree"], keys: [["→ ←", "Opens and closes, or goes in and out"], ["↓ ↑", "Next and previous"], ["A letter", "Goes to the next one that starts with it"]] },
      { slug: "disclosure", name: "Disclosure", about: "More, for those who want it.", exports: ["Disclosure", "Accordion"] },
      { slug: "lit-text", name: "Lit text", about: "Big words made of something: neon, bulbs, chrome, or a cut in the page.", exports: ["LitText"] },
      { slug: "kbd", name: "Keyboard key", about: "The keys that do the same thing, beside the thing.", exports: ["Kbd"] },
    ],
  },
  {
    group: "Charts",
    entries: [
      { slug: "chart", name: "Chart", about: "Bars to compare and a line the size of a word. No chart library.", exports: ["BarChart", "ChartHeader", "Sparkline"], keys: [["← →", "Reads the values one position at a time"], ["Home, End", "First and last"], ["Esc", "Stops reading"]] },
      { slug: "line-chart", name: "Line chart", about: "How something has gone. Drag across it to see how much it changed.", exports: ["LineChart"], keys: [["← →", "Reads the values one position at a time"], ["Shift ← →", "Reads the change from where you started"], ["Page Up, Page Down", "A tenth of the way at a time"], ["Home, End", "First and last"], ["Esc", "Stops reading"]] },
      { slug: "time-chart", name: "Time chart", about: "Years by the minute. Get closer until there are single values, and back out without losing where you are.", exports: ["TimeChart"], keys: [["← →", "Reads it, a little at a time"], ["Shift ← →", "Measures a stretch from where you are"], ["↑ ↓", "From one line to the next"], ["+ −", "Closer and further, about what’s being read"], ["0", "All of it"], ["Page Up, Page Down", "A tenth of what’s shown"], ["Home, End", "First and last"], ["Enter", "Picks the line out, or goes into the stretch"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "price-chart", name: "Price chart", about: "Candles, indicators and everything to draw with, from five lines of code to a trading terminal.", exports: ["PriceChart", "bars"], keys: [["← →", "From bar to bar"], ["Page Up, Page Down", "A tenth of what’s shown"], ["Home, End", "First bar and last"], ["+ −", "Closer and further"], ["0", "Back to the last bars, and a scale that fits"], ["Esc", "Lets go, one thing at a time"], ["N, Shift N", "From one drawing to the next, and back"], ["↑ ↓ ← →", "Move the drawing that’s chosen, further with Shift"], ["Del", "Deletes it"], ["Ctrl Z, Ctrl Shift Z", "Undo and redo"], ["Ctrl C, V, D", "Copies it, puts it down, makes another"], ["Alt and a letter", "Takes up a tool: T a trend line, H a level, F a Fibonacci. The arrows move it and Enter puts it down"]] },
      { slug: "sankey", name: "Sankey", about: "Where it all goes. Point at anything and it’s followed all the way back and all the way on, in proportion.", exports: ["Sankey"], keys: [["← →", "Along the flow, onto its widest band and then to where that ends"], ["↑ ↓", "Through the places or the bands beside it"], ["Home, End", "Where it begins and where it ends"], ["Enter", "Keeps what you’re on, or lets go of it"], ["Space", "Opens a group, or closes it"], ["Alt ↑ ↓", "Moves it among the others"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "treemap", name: "Treemap", about: "Sizes within sizes, thousands at once. Step into any of them, or take a stretch of the colours and see where that is.", exports: ["Treemap"], keys: [["← → ↑ ↓", "To the one beside it"], ["Home, End", "The largest and the smallest"], ["Enter, +", "Steps into it"], ["Esc, −", "Back out, and then all the colours again"]] },
      { slug: "flame", name: "Flame", about: "Time inside time: tens of thousands of calls. Fill the width with one, add up all that are the same, or ask who calls it.", exports: ["Flame"], keys: [["← →", "To the call beside it"], ["↑ ↓", "To what called it, and to the longest it called"], ["Enter", "Fills the width with it, and goes back"], ["+ −", "Closer and further"], ["0", "All of it"], ["Home, End", "First and last on its level"], ["C", "Who calls it, and what it calls"], ["Esc", "Back, one step at a time"]] },
      { slug: "heatmap", name: "Heatmap", about: "Up to a million figures as colours, in an order that shows what belongs together. A year as a calendar too.", exports: ["Heatmap"], keys: [["Arrows", "From cell to cell"], ["Shift with arrows", "Picks several, and takes their average"], ["Page Up, Page Down", "From group to group, once it’s in order by likeness"], ["Enter", "Picks the cell"], ["+ −", "Closer and further"], ["0", "All of it"], ["Home, End", "First and last column"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "atlas", name: "Atlas", about: "A figure for every place, where the place is. With points on it, and a way to see past how large they are.", exports: ["Atlas"], keys: [["← → ↑ ↓", "To the place beside it"], ["Home, End", "The most and the least"], ["Enter", "Picks it, and lets go of it"], ["N, Shift N", "Through the points, the largest first"], ["+ −", "Closer and further"], ["0", "All of it"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "web", name: "Web", about: "What’s tied to what. It pulls itself into place and keeps still, and finds the shortest way between any two.", exports: ["Web"], keys: [["← → ↑ ↓", "Along a tie, to the next"], ["Home, End", "The largest and the smallest"], ["Enter", "Keeps it, and lets go of it"], ["+ −", "Closer and further"], ["0", "All of it"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "overlaps", name: "Overlaps", about: "What belongs to several sets at once, up to twelve of them, and which of it isn’t chance.", exports: ["Overlaps"], keys: [["← →", "From one combination to the next"], ["↑ ↓", "Through the sets"], ["Home, End", "First and last"], ["Enter", "Picks it, or everything with that set"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "spans", name: "Spans", about: "Stretches of time, a lane for each thing. Ten jobs or ten thousand patients, in the order that lines them up.", exports: ["Spans"], keys: [["↑ ↓", "From lane to lane"], ["← →", "Along one, from stretch to stretch"], ["Shift ← →", "Picks a stretch of time"], ["O", "The next order"], ["Enter", "Settles on the lane"], ["+ −", "Closer and further"], ["0", "All of it"], ["Home, End", "First lane and last"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "scatter", name: "Scatter", about: "Two hundred thousand points: a fog from afar, single things from near. Draw round some, and it says what they have in common.", exports: ["Scatter"], keys: [["Arrows", "From point to point"], ["Shift with arrows", "Picks a box"], ["Enter", "Goes into the box"], ["+ −", "Closer and further"], ["0", "Back to how it began, and then all of them"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "horizon", name: "Horizon", about: "Two hundred lines on one screen, each folded into 24 pixels. The odd ones first, and any of them opens in place.", exports: ["Horizon"], keys: [["← →", "Through time"], ["Shift ← →", "Picks a stretch"], ["↑ ↓", "From row to row"], ["Enter", "Opens the row, and closes it"], ["+ −", "Closer and further"], ["0", "All of it"], ["Home, End", "First and last"], ["Esc", "Lets go, one thing at a time"]] },
      { slug: "crossfilter", name: "Crossfilter", about: "Charts that filter each other. Drag across one, and all the others answer while the hand is still moving.", exports: ["useCrossfilter", "useNarrowed", "useStandouts"] },
      { slug: "distribution", name: "Distribution", about: "Where most of them are, what’s rare, and whether it’s one heap or two. For one group or twenty.", exports: ["Distribution"], keys: [["← →", "From bar to bar"], ["Shift ← →", "Picks a stretch and counts it"], ["↑ ↓", "From group to group"], ["+ −", "Closer and further"], ["0", "All of it"], ["Home, End", "First and last"], ["Enter", "Goes into the stretch"], ["Esc", "Lets go, one thing at a time"]] },
    ],
  },
  {
    group: "Instruments",
    entries: [
      { slug: "gauge", name: "Gauge", about: "A value on a scale, read from across the room. A needle with mass, or a band of light.", exports: ["Gauge"] },
      { slug: "level", name: "Level", about: "How loud, how strong, how full: lamps that come on at once and go out slowly.", exports: ["Level"] },
      { slug: "readout", name: "Readout", about: "Figures as an instrument shows them: segments, falling cards, glowing wire or points.", exports: ["Readout"] },
      { slug: "guard", name: "Guarded switch", about: "A switch under a cover, for what must never happen by accident. Lift it, throw it, and the cover falls shut by itself.", exports: ["GuardedSwitch"], keys: [["Space", "Lifts the cover, and then throws the switch"], ["Esc", "Lets the cover down"]] },
      { slug: "lever", name: "Lever and cord", about: "A throttle to push, a telegraph to swing round, with notches and a gate. And a cord to pull.", exports: ["Lever", "PullCord"], keys: [["Arrow keys", "One step. At the gate it stops; press again to go through"], ["Page up, Page down", "From notch to notch"], ["Space or Enter", "Pulls the cord"]] },
      { slug: "slide-to", name: "Slide to", about: "Slide to answer, to pay, to switch off. It takes a movement that nobody makes by accident.", exports: ["SlideTo"], keys: [["Space or Enter", "Held down, it goes across; let go, and it runs back"]] },
    ],
  },
  {
    group: "Feedback",
    entries: [
      { slug: "notice", name: "Notice", about: "Something to know before going on.", exports: ["Notice"] },
      { slug: "toast", name: "Toast", about: "Something that just happened, from anywhere in the code.", exports: ["Toaster"] },
      { slug: "progress", name: "Progress", about: "Bars, spinners and the shapes of what’s coming.", exports: ["Progress", "Skeleton", "Placeholder", "Spinner"] },
      { slug: "vessel", name: "Vessel", about: "How far along something is, as a liquid that tilts, slops and comes to rest.", exports: ["Vessel"] },
      { slug: "countdown", name: "Countdown", about: "Three, two, one, go. Each figure lands on its second with all its weight.", exports: ["Countdown"] },
      { slug: "combo", name: "Combo and pops", about: "How many in a row, for as long as they keep coming, and small figures that leap off what they came from.", exports: ["Combo", "Pops"] },
      { slug: "feel-settings", name: "Feel settings", about: "How much sound, shake, light and sparks someone wants, for them to say. And what gives every control its sound.", exports: ["FeelSettings", "SoundToggle", "Soundscape"] },
      { slug: "empty-state", name: "Empty state", about: "Nothing here, and what to do about it.", exports: ["EmptyState"] },
    ],
  },
  {
    group: "Light",
    entries: [
      { slug: "surface", name: "Surface", about: "Any part of a page as a thing: what it’s made of, how high it stands, and the shadow that follows.", exports: ["Surface"] },
      { slug: "lit", name: "Lit", about: "A lamp in the reader’s hand, and cards that answer it: their faces, their edges and their shadows.", exports: ["Lit", "LitGroup", "Beam"] },
      { slug: "tilt", name: "Tilt", about: "A card that leans towards the hand, with things on it at different heights and a finish that shifts.", exports: ["Tilt", "TiltLayer"] },
      { slug: "aura", name: "Aura", about: "A picture or a film that lights up what’s behind it, as a screen does a wall.", exports: ["Aura"] },
      { slug: "backdrop", name: "Backdrop", about: "A place behind the words: northern lights, water, silk, rain on a window. It answers the light and what lands on it.", exports: ["Backdrop"] },
    ],
  },
  {
    group: "Depth",
    entries: [
      { slug: "deck", name: "Deck", about: "A pile to go through, a card at a time. Thrown one way or the other, and brought back.", exports: ["Deck"], keys: [["← ↑ →", "Throws the top card that way, where that means something"], ["Backspace or ⌘Z", "Brings the last one back"]] },
      { slug: "hand", name: "Hand", about: "Cards held in a fan. Look through them, pull one out, and put it or throw it where it goes.", exports: ["Hand", "HandTarget", "PlayedCard"], keys: [["← →", "From card to card"], ["Enter or Space", "Plays it, or asks where"], ["Alt ← →", "Moves it along the hand, when the order is yours"], ["Home, End", "First and last"], ["Esc", "Puts back a card that’s been taken"]] },
      { slug: "scene", name: "Scene", about: "A picture made of layers with distance between them. It shifts with the hand, the scroll or the phone.", exports: ["Scene", "SceneLayer"] },
      { slug: "cover-flow", name: "Cover flow", about: "Covers on a shelf, in the round. The middle one faces you and the others stand turned beside it.", exports: ["CoverFlow"], keys: [["← →", "One cover at a time"], ["Home, End", "First and last"], ["Enter", "Opens the one in the middle"]] },
      { slug: "flip", name: "Flip", about: "A card with a back. Press it, or turn it round under your hand.", exports: ["Flip"], keys: [["Space or Enter", "Turns it over"]] },
    ],
  },
  {
    group: "Motion",
    entries: [
      { slug: "ticker", name: "Ticker", about: "A figure whose digits roll to their new value.", exports: ["Ticker"] },
      { slug: "decode", name: "Decode", about: "A short label that’s deciphered, or turns into another that way, in under a second.", exports: ["Decode"] },
      { slug: "reveal", name: "Reveal", about: "Things that open, change size or take another’s place, without a jump.", exports: ["Reveal", "Swap", "AutoSize"] },
      { slug: "veil", name: "Veil", about: "A value behind a blur until someone asks for it. Press it and it comes clear, press it again and it’s gone.", exports: ["Veil"], keys: [["Space or Enter", "Shows it, and hides it again"]] },
      { slug: "rearrange", name: "Rearrange", about: "Lists that glide into a new order, and selections that slide.", exports: ["Rearrange", "Glide"] },
    ],
  },
  {
    group: "Overlays",
    entries: [
      { slug: "dialog", name: "Dialog", about: "Stops the page for one short thing. The browser’s own, polished.", exports: ["Dialog", "ConfirmDialog", "Modal"], keys: [["Esc", "Closes it, unless work is running"]] },
      { slug: "panel", name: "Panel", about: "A record beside its list. A sheet you can throw back down on a phone.", exports: ["Panel", "PanelSection"], keys: [["Esc", "Closes it"]] },
      { slug: "popover", name: "Popover", about: "A few fields that belong to a button.", exports: ["Popover"], keys: [["Esc", "Closes it and gives the focus back"]] },
      { slug: "lightbox", name: "Lightbox", about: "A picture opens out of its thumbnail to fill the window, and goes back into it.", exports: ["Lightbox", "LightboxPicture"], keys: [["Enter", "Opens the picture"], ["← →", "Previous and next"], ["Home, End", "First and last"], ["+ −", "Closer and further"], ["0", "All of it again"], ["Esc", "Closes it"]] },
      { slug: "action-bar", name: "Action bar", about: "What can be done with the rows that are selected, rising from the bottom.", exports: ["ActionBar"], keys: [["Esc", "Lets go of the selection"]] },
      { slug: "floating-bar", name: "Floating bar", about: "One small bar for what’s going on, that changes shape with it.", exports: ["FloatingBar"] },
      { slug: "tooltip", name: "Tooltip", about: "A few words about a control, or a card with more.", exports: ["Tooltip", "InfoTip", "HoverCard"] },
    ],
  },
  {
    group: "Layout",
    entries: [
      { slug: "app-shell", name: "App shell", about: "The frame of an app: a sidebar that folds, a top bar, and a bar for the thumb.", exports: ["AppShell", "Sidebar", "SidebarGroup", "SidebarLink", "TopBar", "MobileNav"], keys: [["[", "Folds and unfolds the sidebar"]] },
      { slug: "page-header", name: "Page header", about: "What a page is, the way back up, and light or dark.", exports: ["PageHeader", "Breadcrumbs", "BackLink", "AppearanceToggle", "AppearancePicker"] },
      { slug: "tabs", name: "Tabs", about: "Parts of one thing, or pages that look like it.", exports: ["Tabs", "TabLinks"], keys: [["← →", "Moves between tabs"], ["Home, End", "First and last"]] },
      { slug: "nav-menu", name: "Navigation menu", about: "A site’s top navigation. Its entries share one panel that moves between them.", exports: ["NavMenu", "NavMenuLink"], keys: [["Enter", "Opens an entry’s panel, or closes it"], ["↓ ↑", "Into the panel, and along it"], ["← →", "From entry to entry"], ["Tab", "Through the panel, then to the next entry"], ["Esc", "Closes it"]] },
      { slug: "nav-bar", name: "Navigation bar", about: "The top of a site. It closes up, rises or runs together as the page goes under it, and on a phone it opens over the whole screen.", exports: ["NavBar"], keys: [["Enter", "Opens an entry’s panel, or closes it"], ["↓ ↑", "Into the panel, and along it"], ["← →", "From entry to entry"], ["Esc", "Closes it"]] },
      { slug: "island", name: "Island", about: "What the app is doing now, as one small shape at the edge of the screen that opens into a card.", exports: ["Island", "IslandActivity", "IslandPiece"], keys: [["Enter", "Opens what’s going on"], ["Tab", "From the pill to the drop, or along the card"], ["← →", "On the drop, whatever else is waiting"], ["Esc", "Puts the card away"]] },
      { slug: "dock", name: "Dock", about: "Icons on a shelf that swell under your hand. What you point at stays put, and the rest makes room.", exports: ["Dock", "DockTile"], keys: [["← → or ↑ ↓", "From one to the next"], ["Home, End", "First and last"], ["Alt and an arrow", "Moves it, when the order is yours"]] },
      { slug: "tab-bar", name: "Tab bar", about: "The places of an app along the bottom of a phone. What shows where you are travels, and a finger can take it along.", exports: ["TabBar"], keys: [["← →", "From one to the next"], ["Home, End", "First and last"], ["Enter", "Goes there"]] },
      { slug: "rail", name: "Rail", about: "The same places down the side of a wide screen: icons that open into words. Or one or the other, by the room there is.", exports: ["Rail", "Places"], keys: [["↓ ↑", "From one to the next"], ["Home, End", "First and last"], ["Enter", "Goes there, or folds a group"], ["Esc", "Shuts what opened over the page"]] },
      { slug: "splitter", name: "Splitter", about: "Panes with a handle between them. They snap shut and spring open again.", exports: ["Splitter", "SplitterPane"], keys: [["← → or ↑ ↓", "Moves the handle. With Shift, further"], ["Home, End", "As far as it goes"], ["Enter", "Shuts the pane, or opens it"]] },
      { slug: "contents", name: "Contents", about: "A page’s headings, with a mark that follows the reader.", exports: ["Contents"] },
    ],
  },
];

export const entries = catalog.flatMap((group) => group.entries);
