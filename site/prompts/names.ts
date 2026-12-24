/*
 * What other libraries call things. An agent has read far more of theirs than
 * of this one, so it will ask for a Sheet: this is where it finds that it's a
 * Panel. Names of parts are here too, when there's no part to find.
 */
export type Name = {
  /** What it's called elsewhere. */
  theirs: string;
  /** What to use here, by export. */
  ours: string[];
  /** What's different, when it isn't only the name. */
  how?: string;
};

export const names: { group: string; names: Name[] }[] = [
  {
    group: "Actions",
    names: [
      { theirs: "Button asChild, LinkButton", ours: ["ButtonLink"], how: "A link that looks like a button is its own component. There’s no `asChild` anywhere." },
      { theirs: "Button variant=\"default\", \"solid\", \"contained\"", ours: ["Button"], how: "`variant=\"primary\"`. Without a variant it’s secondary, which is raised." },
      { theirs: "Button variant=\"outline\", \"destructive\", \"link\"", ours: ["Button", "TextLink"], how: "Secondary for outline, `\"danger\"` for destructive, `TextLink` for link." },
      { theirs: "Button size=\"icon\", ActionIcon", ours: ["IconButton"], how: "Needs a `label`, which is also its tooltip." },
      { theirs: "Toggle", ours: ["ToggleButton"], how: "`pressed` and `onPressedChange`." },
      { theirs: "DropdownMenu, Dropdown, ActionList", ours: ["Menu"], how: "`trigger` is a prop. Items have `onSelect`." },
      { theirs: "DropdownMenuCheckboxItem, RadioItem", ours: ["MenuItem"], how: "`checked`." },
      { theirs: "Command, cmdk, Spotlight", ours: ["CommandPalette"], how: "Commands are data. It listens to ⌘K itself." },
      { theirs: "Menubar", ours: ["Toolbar", "Menu"], how: "One `Menu` for each entry, or a `Toolbar` for tools." },
      { theirs: "SplitButton", ours: ["ButtonGroup", "GroupButton", "Menu"] },
      { theirs: "Link, Anchor", ours: ["TextLink"] },
    ],
  },
  {
    group: "Forms",
    names: [
      { theirs: "FormField, FormItem, FormLabel, FormControl, FormMessage, Label", ours: ["Field"], how: "One element with `label`, `hint` and `error`. It ties them to the control inside." },
      { theirs: "react-hook-form, useForm", ours: ["Form"], how: "Not needed: `onSubmit` gets the `FormData`. If you have it, pass its message as `error`." },
      { theirs: "TextField, TextInput", ours: ["Input"], how: "In a `Field` for its label." },
      { theirs: "InputGroup, InputAdornment", ours: ["Input"], how: "`prefix` and `suffix`." },
      { theirs: "NumberInput", ours: ["NumberStepper", "AmountInput"], how: "Small counts, or money and measures." },
      { theirs: "NativeSelect", ours: ["Select"], how: "With `<option>` children." },
      { theirs: "Select, SelectTrigger, SelectContent, SelectItem", ours: ["Select", "Combobox"], how: "`Select` is the platform’s own. `Combobox` takes `options` and can be typed into." },
      { theirs: "Autocomplete, Listbox", ours: ["Combobox"] },
      { theirs: "MultiSelect, TagsInput", ours: ["TagPicker"] },
      { theirs: "RadioGroupItem, Radio", ours: ["RadioGroup"], how: "Choices go in `options`. `variant=\"cards\"` for cards." },
      { theirs: "ToggleGroup, SegmentedControl, ButtonGroup of toggles", ours: ["Segmented"] },
      { theirs: "DatePicker, DateField", ours: ["DateInput"], how: "Dates are strings: `\"2027-02-19\"`." },
      { theirs: "DateRangePicker", ours: ["DateRangeInput"], how: "`{ from, to }`." },
      { theirs: "InputOTP, PinField", ours: ["PinInput"] },
      { theirs: "Dropzone, Upload", ours: ["FileUpload"] },
      { theirs: "Fieldset", ours: ["FormSection"] },
      { theirs: "Knob", ours: ["Dial"] },
      { theirs: "Stars", ours: ["Rating"] },
    ],
  },
  {
    group: "Content",
    names: [
      { theirs: "CardHeader, CardTitle, CardDescription, CardContent, CardFooter", ours: ["Card"], how: "`title`, `description`, `actions`, `footer`, and its children." },
      { theirs: "Paper, Box, Container", ours: ["Card", "Well", "Surface"], how: "For space alone, a `div`." },
      { theirs: "DataTable, DataGrid, TanStack Table", ours: ["Table"], how: "`columns` and `rows`. It sorts by itself where a column has `sortBy`." },
      { theirs: "TableHeader, TableRow, TableCell", ours: ["Table"], how: "A column’s `cell` draws them." },
      { theirs: "Chip, Pill, Label", ours: ["Badge", "Tag"], how: "A `Badge` is a state, a `Tag` a word people file things under." },
      { theirs: "Badge variant=\"destructive\"", ours: ["Badge"], how: "`tone=\"bad\"`." },
      { theirs: "AvatarImage, AvatarFallback", ours: ["Avatar"], how: "`name` and `src`. The initials come by themselves." },
      { theirs: "Statistic, KPI, Metric", ours: ["Stat", "StatGrid"] },
      { theirs: "Recharts, ChartContainer", ours: ["BarChart", "LineChart", "Sparkline"], how: "`data` is `[{ label, values }]`." },
      { theirs: "AreaChart", ours: ["LineChart"] },
      { theirs: "uPlot, Brush", ours: ["TimeChart"], how: "`data` is columns: times in milliseconds, then a row of values for each series." },
      { theirs: "Lightweight Charts, Candlestick", ours: ["PriceChart"], how: "`bars({ time, open, high, low, close })` takes a column of each, not candles as objects." },
      { theirs: "Histogram, BoxPlot, Violin", ours: ["Distribution"], how: "`values` is every figure. It does the counting." },
      { theirs: "Calendar heatmap, Contribution graph", ours: ["Heatmap"], how: "`days` and a value for each." },
      { theirs: "Bubble chart, Scatter plot", ours: ["Scatter"], how: "`x` and `y` are a column each, and `size` makes bubbles." },
      { theirs: "Linked brushing, dc.js", ours: ["useCrossfilter"], how: "Each chart takes it as `from`." },
      { theirs: "Alluvial, Flow diagram", ours: ["Sankey"] },
      { theirs: "Sunburst, Icicle, Circle packing", ours: ["Treemap"] },
      { theirs: "Small multiples, Ridgeline", ours: ["Horizon"] },
      { theirs: "Flame graph, Trace, Waterfall", ours: ["Flame"] },
      { theirs: "Timeline, Feed", ours: ["Activity"] },
      { theirs: "Kanban", ours: ["Board"] },
      { theirs: "dnd-kit, Sortable, react-beautiful-dnd", ours: ["SortableList", "Board"] },
      { theirs: "DescriptionList, PropertyList", ours: ["Facts"] },
      { theirs: "Collapsible, Expander, details", ours: ["Disclosure"] },
      { theirs: "AccordionItem, AccordionTrigger, AccordionContent", ours: ["Accordion"], how: "`items`, each with `title` and `content`." },
      { theirs: "Embla, Swiper, CarouselItem", ours: ["Carousel"] },
      { theirs: "Separator, Divider", ours: ["MenuSeparator"], how: "In a page, `border-t border-line` or `divide-y divide-line`." },
      { theirs: "AspectRatio, ScrollArea", ours: [], how: "Not needed: `aspect-video` and `overflow-y-auto`." },
      { theirs: "FullCalendar, Scheduler", ours: ["EventCalendar"] },
      { theirs: "Stepper", ours: ["Steps", "NumberStepper"], how: "`Steps` for a process, `NumberStepper` for a number." },
      { theirs: "NumberFlow, CountUp", ours: ["Ticker"] },
    ],
  },
  {
    group: "Feedback",
    names: [
      { theirs: "Alert, Banner, Callout, InlineMessage", ours: ["Notice"] },
      { theirs: "useToast, Sonner, Snackbar, Notification", ours: ["toast", "Toaster"], how: "`toast.good`, `toast.bad`, and no hook." },
      { theirs: "Loader, CircularProgress, Loading", ours: ["Spinner"], how: "In a button, pass `loading` instead." },
      { theirs: "Suspense with skeletons", ours: ["Placeholder", "Skeleton"] },
      { theirs: "Empty, NoData, Result", ours: ["EmptyState"] },
      { theirs: "Progress (used and available)", ours: ["Meter"], how: "`Progress` is for work that will finish." },
      { theirs: "Confetti", ours: ["burst", "celebrate"], how: "Functions: `celebrate(element)`." },
    ],
  },
  {
    group: "Overlays",
    names: [
      { theirs: "DialogTrigger, DialogContent, DialogHeader, DialogFooter", ours: ["Dialog"], how: "`open`, `onClose`, `title`, `description` and `actions`." },
      { theirs: "Modal", ours: ["Dialog"], how: "There’s a `Modal`, which is the bare one: no title, no padding." },
      { theirs: "AlertDialog, Confirm", ours: ["ConfirmDialog"] },
      { theirs: "Sheet, Drawer, SidePanel, Vaul", ours: ["Panel"], how: "At the side on a wide screen, a sheet to drag on a phone." },
      { theirs: "BottomSheet", ours: ["Panel", "Dialog"], how: "`Dialog` with `sheet`." },
      { theirs: "PopoverTrigger, PopoverContent", ours: ["Popover"], how: "`trigger` is a prop, and the content its children." },
      { theirs: "TooltipProvider, TooltipTrigger, TooltipContent", ours: ["Tooltip"], how: "One element: `<Tooltip content=\"…\">` round a control." },
      { theirs: "HoverCardTrigger, HoverCardContent", ours: ["HoverCard"] },
      { theirs: "Portal, Overlay, Backdrop (behind a dialog)", ours: [], how: "Not needed: they open in the browser’s top layer. `Backdrop` here is a living background." },
    ],
  },
  {
    group: "Layout",
    names: [
      { theirs: "SidebarProvider, SidebarMenu, AppLayout, Shell", ours: ["AppShell", "Sidebar", "SidebarLink"] },
      { theirs: "Header, Navbar, AppBar", ours: ["NavBar", "TopBar"], how: "`NavBar` for a site, `TopBar` inside an app." },
      { theirs: "NavigationMenu, MegaMenu", ours: ["NavMenu"] },
      { theirs: "BottomNavigation, TabNavigator", ours: ["TabBar"] },
      { theirs: "TabsList, TabsTrigger, TabsContent", ours: ["Tabs"], how: "`items`, each with `value`, `label` and `content`." },
      { theirs: "Breadcrumb, BreadcrumbItem", ours: ["Breadcrumbs"], how: "`items`." },
      { theirs: "ResizablePanelGroup, ResizableHandle", ours: ["Splitter", "SplitterPane"] },
      { theirs: "ThemeProvider, next-themes, ModeToggle", ours: ["AppearanceToggle", "appearanceScript"], how: "No provider. A theme is `themeStyle(code)`." },
      { theirs: "TableOfContents, Toc, ScrollSpy", ours: ["Contents"] },
      { theirs: "Stack, HStack, Flex, Grid, Spacer", ours: [], how: "A `div` with `flex` or `grid` and `gap-…`." },
      { theirs: "Heading, Text, Typography", ours: ["PageHeader"], how: "Otherwise an `h2` with `text-title font-semibold`, a `p` with `text-body text-ink-2`." },
    ],
  },
  {
    group: "Motion and light",
    names: [
      { theirs: "AnimatePresence, Collapse, Fade", ours: ["Reveal", "Swap"] },
      { theirs: "motion layout, AutoAnimate, FLIP", ours: ["Rearrange", "glideMoved"] },
      { theirs: "useSpring, react-spring", ours: ["createSpring", "animateSpring"] },
      { theirs: "layoutId, a sliding highlight", ours: ["Glide"] },
      { theirs: "ScrambleText", ours: ["Decode"] },
      { theirs: "Glass, GlassCard", ours: ["Surface"], how: "`material=\"glass\"`." },
      { theirs: "BorderBeam, ShineBorder", ours: ["Beam"] },
      { theirs: "MagicCard, Spotlight card", ours: ["Lit", "LitGroup"] },
      { theirs: "Card3D, Atropos", ours: ["Tilt", "TiltLayer"] },
      { theirs: "Parallax", ours: ["Scene", "SceneLayer"] },
      { theirs: "cn, clsx, twMerge", ours: ["cn"] },
      { theirs: "howler, use-sound", ours: ["sound", "Soundscape"], how: "Nothing to download: sounds are made on the spot." },
      { theirs: "canvas-confetti", ours: ["burst"], how: "`burst(element, { kind: \"confetti\" })`." },
    ],
  },
];
