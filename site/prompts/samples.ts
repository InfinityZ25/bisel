/*
 * What each sample is, said to someone who can't see it. The theme and the
 * parts it's made of are read from the sample itself. One that isn't here yet
 * still has a prompt, from what the list of samples says of it.
 */
export type SampleNote = {
  goal: string;
  /** What's on the screen, from the top. */
  shape: string[];
  /** The two or three things that make it more than its parts. */
  good: string[];
  check?: string[];
};

export const sampleNotes: Record<string, SampleNote> = {
  workshop: {
    goal: "Build the app a small workshop runs on: its jobs, its calendar and its clients. Quiet, dense enough to work in all day.",
    shape: [
      "An `AppShell`: a `Sidebar` with Today, Jobs, Calendar and Clients, a `TopBar` with a search that opens the `CommandPalette`, and a `MobileNav` for phones.",
      "Today: four `Stat`s in a `StatGrid`, a `BarChart` of hours beside what’s due this week, and what happened lately in `Activity`.",
      "Jobs: a `Segmented` that changes between a `Board` with one column for each stage and a `Table`, under one `FilterBar`.",
      "Pressing a job opens it in a `Panel` beside the list, with `Facts`, its state, comments, and a menu with what’s rarely done.",
      "New job is a `Dialog` with a `Form` in it.",
    ],
    good: [
      "The board and the table are the same jobs: move a card and the table, the figures and the panel all know.",
      "Every state is a `Stage`, so it can be told apart without its colour.",
      "What’s deleted or moved says so in a `toast` with a way back.",
    ],
    check: ["A card can be moved from the keyboard, and from its menu on a phone."],
  },
  studio: {
    goal: "Build a drum machine that can be played: sixteen steps, eight sounds, and a mixing desk under them.",
    shape: [
      "One surface that fills the window, like an instrument, with nothing to scroll.",
      "A strip on top: Play as the only primary button, the tempo in a `NumberStepper`, swing on a `Dial`, and four patterns in a `Segmented`.",
      "A grid of eight rows by sixteen pads. Press one, or drag across to paint. Each fourth is a little darker, so the beat can be counted.",
      "The desk below: a `Fader`, a `Level` and a pan `Dial` for each sound, and the master at the end.",
    ],
    good: [
      "The sound is made with Web Audio on the audio clock and scheduled a little ahead; the lights follow it, never the other way round.",
      "A pad’s fill is how loud it is: drag up and down on it to change that.",
      "Keys 1 to 8 play the sounds, and Space starts and stops.",
    ],
    check: ["The beat doesn’t waver while the desk is being used.", "On a phone the desk is behind a tab, and the pads are still 40 pixels."],
  },
  shop: {
    goal: "Build a shop with one thing in it that’s made to order: a lamp people put together and light before they buy it.",
    shape: [
      "The lamp stands in a room that fills the window, drawn large in SVG, with its height marked beside it.",
      "A `Card` floats at the side with the choices: `Segmented` for the shade, `ColorSwatches` for colours, picture cards for the wood, `Slider` for the height, the brightness and the warmth.",
      "The price and Add to basket stay at the foot of that card, and the figure rolls (`Ticker`) as choices change.",
      "Below: a `Carousel` of ones already made, how it’s made in steps, and questions in an `Accordion`.",
      "The basket is a `Panel`. Paying is a `Form` in three `Steps`.",
    ],
    good: [
      "The light is real: turn it down and the wall, the table and the card behind it all go dark with it.",
      "The cord can be pulled with the hand.",
      "What’s added flies to the basket.",
    ],
    check: ["Each choice says what it adds to the price, before it’s chosen."],
  },
  home: {
    goal: "Build a home someone can see into: a flat from above, with its lamps, blinds and heating.",
    shape: [
      "The plan takes most of the window: rooms drawn from above, each with its name and temperature, each lamp a button where it stands.",
      "At the side: scenes as small pictures of the same plan, who’s in, and today’s electricity in a `BarChart`.",
      "Pressing a room opens its controls in a `Panel`: a `Dial` as a ring for the heating, `Slider`s for lamps and blinds.",
      "The sun’s way across the day on top, to drag.",
      "Something at the door, or music, in one bar at the bottom.",
    ],
    good: [
      "Everything is seen on the plan first: light falls from the lamps and through the windows, and moves with the sun.",
      "A scene is a change to the whole flat that glides, and one press takes it back.",
    ],
    check: ["Each lamp can be reached with Tab, and says its room and whether it’s on."],
  },
  money: {
    goal: "Build a bank for one person: the balance, what’s been paid, a card, and money put aside.",
    shape: [
      "`TabLinks` for the accounts. The balance in very large figures, with how it has changed below it and one primary button, Send money.",
      "A `LineChart` of the balance that’s read by dragging, and a `Segmented` for how long.",
      "Payments by day, with a `SearchInput` and a `FilterSelect` over them. Today and what’s coming are first.",
      "At the side: the card, drawn as a card, which `Flip`s to show its number and can be frozen, and the pots, each a ring that fills.",
    ],
    good: [
      "Dragging along the line changes the big figure itself, so there’s one place to look.",
      "Sending takes a hold (`HoldButton`), and says who and how much on the button.",
      "Every amount has `tabular-nums` and sits at the end of its row.",
    ],
    check: ["Amounts are written as the reader’s country does, through `formatAmount` or `BiselProvider`."],
  },
  trains: {
    goal: "Build the page where someone buys a train ticket: where from, which train, which seat, whose names, and the ticket.",
    shape: [
      "A map of the line across the top, with the journey drawn on it. The search lies over its lower edge: from, to, a button that turns them round, the day, who’s going.",
      "Then one page that grows downwards: days with their lowest price, trains in a list, a carriage seen from above to choose seats on, names, and paying.",
      "The total follows in a `FloatingBar`.",
      "At the end the ticket, and a list of them under a second tab.",
    ],
    good: [
      "What’s been chosen folds into one line that can be opened again, so nobody goes back a page.",
      "The map answers: changing a station moves the line on it.",
    ],
    check: ["A seat can be chosen with the arrows, and says its number and whether there’s a table."],
  },
  inbox: {
    goal: "Build an inbox that three people share, for someone who lives in it: every action has a key, and everything can be undone.",
    shape: [
      "Three panes in a `Splitter`: folders, people and labels; the list; the conversation.",
      "Each line of the list has who, what about, the start of it, its labels as `Tag`s and whose it is as an `Avatar`.",
      "The conversation has its actions as icons on top, and Reply and Note at the bottom.",
      "⌘K does anything, `?` shows the keys. On a phone it’s one pane at a time, and rows are swiped (`SwipeRow`).",
    ],
    good: [
      "Nothing asks “are you sure”. It’s done, and a `toast` with Undo puts it back where it was, with the same row chosen.",
      "J and K go down and up, E archives, R answers, and the next one opens by itself.",
      "What’s unread is told by weight and a dot, not by a background.",
    ],
    check: ["A whole morning’s mail can be gone through without the mouse."],
  },
  consola: {
    goal: "Build the home screen of a games console, where the games are cartridges on a shelf.",
    shape: [
      "It starts: the name lights up a letter at a time, with a sound, and can be skipped.",
      "Who’s playing, as three or four large faces.",
      "A shelf of cartridges in the round (`CoverFlow`), each with its own label. The one in the middle says what it is and when it was last played.",
      "Settings, sounds and a store as places along the bottom.",
    ],
    good: [
      "Pushing a cartridge in is one movement with weight: it slides, clicks, the screen shakes a little and the light in the room takes its colour.",
      "It works with a gamepad, with arrows and with a thumb, always shows which is chosen, and calls each button what’s printed on the one they’re holding.",
      "Whoever connects a second controller sits down by pressing a button on it, and a game for two divides the screen.",
    ],
    check: ["The sound is off until someone turns it on, and the start makes sense without it."],
  },
  volta: {
    goal: "Build the screen of an electric car, and the same car on a phone.",
    shape: [
      "Wide: the road ahead fills the screen, the speed stands on it in very large figures (`Readout`), and a `Dock` of what the car can do lies along the bottom.",
      "How far it goes, the climate, the music and the way there are cards at the side, one at a time.",
      "Charging has a screen to itself: how full it is as the one big thing, and when it’ll be done.",
      "On a phone: the car, how far it goes, and lock, warm and charge as large buttons.",
    ],
    good: [
      "The pedal is held, and everything follows the speed: the road, the figure, the sound.",
      "By day and by night are two designs, and nothing glows at noon.",
    ],
    check: ["What a driver needs can be read in one glance from an arm’s length away."],
  },
  forge: {
    goal: "Build an app for training with weights that’s used with one hand between two sets.",
    shape: [
      "The exercise and the weight on the bar in very large figures, and the bar itself drawn below with its plates on.",
      "A tray of plates to throw at the bar, a `WheelPicker` for how many times, and a `Slider` for how hard it was.",
      "One wide button at the bottom that says exactly what it’ll write down: “Done: 3 at 112.5”.",
      "The rest between sets counts down in the same place. The day’s plan is beside it, and the history, the calendar and the body are places in a `Rail` or a `TabBar`.",
    ],
    good: [
      "Plates have weight: they swing, land and sound as heavy as they are.",
      "A record makes the iron glow, once. Nothing else on that screen does.",
      "The plan gives way: a hard set makes the next one lighter, and says so.",
    ],
    check: ["Everything needed between two sets is within reach of a thumb."],
  },
  cumulus: {
    goal: "Build a weather app that’s a window: what it’s like outside, and what it will be.",
    shape: [
      "A window fills most of the screen with the sky as it is now, drawn on a canvas: clouds, rain, snow, the hour’s light.",
      "A slip on the glass says it in words: the temperature, what it’s doing, what to wear.",
      "Below, the next two days as one strip to pull. The window follows the hand through them.",
      "Under it the wind, the rain, the air and the sun, each as an instrument of its own.",
    ],
    good: [
      "Pulling the strip is the whole app: light, shadows and rain all come from the hour under the thumb.",
      "The page takes its colours from the sky, and every word can still be read.",
    ],
    check: ["The strip answers to the arrows, and says the hour and the weather there."],
  },
  gavel: {
    goal: "Build an auction house where one person bids against the room, live.",
    shape: [
      "The next sale: its name in large letters, a paper invitation (`Surface` in paper), and its six lots standing on a shelf.",
      "Before it starts: what they promise themselves to spend, and who else is coming.",
      "The room: the lot, the price as the one big figure, a paddle to hold up with the thumb, and the hammer.",
      "What was won on a shelf, and what it cost in a ledger.",
    ],
    good: [
      "The tension is in the time: going once, going twice, each a little slower, with a knock.",
      "Passing your own limit isn’t forbidden, it’s made heavier to do.",
    ],
    check: ["Someone who can’t hear it sees every bid, and who made it."],
  },
  nocturne: {
    goal: "Build a small cinema for films at night: tonight’s one, a shelf, and somewhere to watch.",
    shape: [
      "Tonight’s film across the top, on black: its title very large, one line about it, and one primary button that says how much is left.",
      "Shelves below that scroll sideways, as posters, with what was begun first.",
      "Watching fills the window, with controls that go when nobody moves, and an `Aura` that throws the film’s light on the wall.",
      "Places to go in a rail at the side, or along the bottom of a phone (`Places`).",
    ],
    good: [
      "The lights go down when a film starts, and come up when it stops.",
      "A poster grows into the film’s page, and goes back to its place on the shelf.",
    ],
    check: ["Space, the arrows, M and F do what they do in any player."],
  },
  apogee: {
    goal: "Build a launch control: three minutes from a rocket on its pad to the sky.",
    shape: [
      "The pad fills the upper half, with the count in enormous figures standing in the landscape.",
      "The desk is the lower half: the `Readout` with the count, tanks that fill (`Vessel`), dials (`Gauge`), and keys under covers (`GuardedSwitch`).",
      "A list of who has to say yes, and a log of what was said.",
      "Launch is one round button with hazard stripes round it, locked until everyone has.",
      "What comes after orbit is played: aboard, outside on a line, and on the Moon, with a stick under one thumb and one round button (`PowerButton`) under the other that says what it does from here.",
      "And it goes on: each world knows the way to the next, crystals found there pay for the engine that gets there, and a chart shows all of them in a row. They’re made from a number, so there’s always one more.",
      "Out there one stick runs and the other one points and shoots, or the mouse does. Whoever’s there pops, and leaves crystals. What’s been picked up is a number with an icon over the picture, and it’s spent on jets, hearts and other kinds of shot.",
      "It’s saved as it goes, in three places, and a menu that stops everything shows what’s in each.",
    ],
    good: [
      "Everything on the desk is one machine: filling a tank moves its dial, cools it and lights its lamp.",
      "The launch is the one loud thing: light from below, a long shake, and then silence.",
    ],
    check: ["It can be stopped at any second, and says why it stopped.", "With less motion asked for, the launch is light and sound and nothing shakes.", "Nothing up there can be lost: whoever’s stuck is shown, and a landing that goes wrong is caught.", "A game controller does all of it, from the first switch to the last landing, and the buttons say which of its keys they are."],
  },
  embers: {
    goal: "Build a card game for one: a coal to keep lit for nine nights, and a hand of cards to do it with.",
    shape: [
      "The room is lit by the coal and by nothing else: its warmth is the player’s life, and when it burns low the whole screen gets darker.",
      "A night is a fight: who’s there and what they’re about to do above, the hand fanned out below, the draw and the discard at its sides.",
      "Between nights, a way with a choice of where to go next: a fight, a shelter, a find.",
      "At the end, how it went, and one press to set out again.",
    ],
    good: [
      "What’s about to happen is always said before it does, in figures, so that losing is a decision.",
      "Every card does what it says in one sentence, and says what it’ll do to whom while it’s held.",
      "Playing a card is felt: the light jumps, the figure falls, and the coal answers.",
    ],
    check: ["A whole night can be played from the keyboard: a number for each card, Enter to end the turn.", "It can be left at any moment and is the same when it’s come back to."],
  },
  contango: {
    goal: "Build a desk for one day of trading: a chart that’s read closely, a book of orders that never stops, and somewhere to say yes.",
    shape: [
      "The chart (`PriceChart`) has the middle and most of the room, with the ladder of what’s bid and asked beside it and the ticket under that.",
      "Around it, in panels that can be widened: the names being watched, a map of the market (`Treemap`), the tape, the news, and what’s held.",
      "On a phone the chart comes first, buying and selling are two large buttons at its foot, and the rest is a tab each.",
      "The day can be gone back to, quickened and stopped, and at the end there’s an evening: what was made, and where.",
    ],
    good: [
      "Everything is one market: the same trade moves the chart, the ladder, the tape and what’s held, in the same frame.",
      "The market moves many times a second and React doesn’t: figures and canvases are written where they stand, and only what’s changed is.",
      "An order is on the chart as a line that can be taken hold of, so changing its price is moving it.",
      "Colour says up and down and nothing else, and a sign or an arrow says it as well.",
    ],
    check: [
      "An order can be written, sent, moved and taken back from the keyboard alone.",
      "What it would cost at worst is said before it’s sent.",
      "It still answers at once with everything open and the market at its quickest.",
    ],
  },
  detent: {
    goal: "Build a bench with three working machines on it, a watch’s escapement, a strain wave gear and a ball on six legs, to be taken hold of and understood.",
    shape: [
      "The machine has the whole screen, drawn in 3D on one canvas, with the page’s own sun on it and its own shadow under it.",
      "A `Segmented` changes the machine, and each has an address. In a corner, `IconButton`s turn the bench and look at it from above, beside a `SoundToggle`.",
      "Floating at the side, one panel: what it is in two sentences, three figures that are never still, one primary `Button`, and a `Slider` or two.",
      "Under those, a `Disclosure` for each part. Opening one goes nearer to it and has the rest step back.",
      "On a phone the bench is the upper half, and the panel the lower.",
    ],
    good: [
      "Nothing is played back. Each is worked out from how it works, so it can be stopped, turned the wrong way, slowed down or let go of anywhere.",
      "The accent is only on what matters: the rubies, the painted tooth, the mark on the ball, and what can be pressed. Metals are the colour metals are.",
      "It gives in the hand as it should: the crank follows the finger, the balance swings back when it’s let go, the ball is late.",
    ],
    check: [
      "Everything the hand does the arrow keys do, and what came of it is said to a screen reader.",
      "Held, it draws nothing at all. With less motion it’s still until somebody starts it.",
      "Without a graphics card it’s coarser, and the page still answers.",
    ],
  },
  miasma: {
    goal: "Build the desk of a health officer on the night of an outbreak: 2,000 people who are ill, a dozen places it could be, and one closure order to sign.",
    shape: [
      "On one side the town: an `Atlas` of cases for every thousand who live there, and under it a `TimeChart` of who fell ill on each day and who still will.",
      "On the other the question that’s being asked, in one line and two sentences, with a way to the next one.",
      "Under it one chart at a time behind a `Segmented`: a `Heatmap` of wards by days, `Overlaps` of the symptoms, `Spans` from when people were somewhere until they fell ill beside a `Distribution` of how long that took, a `Scatter` of every place, and a `Web` of who supplies whom.",
      "At the foot the order: a `Combobox` for who’s suspected, how many of the ill and of the well had been there, and a `HoldButton` to sign.",
      "On a phone the three are a tab each, and signing is on the same page as the map.",
    ],
    good: [
      "All of it is the same people, in one `useCrossfilter`. Pick a ward, a day or a symptom anywhere, and every other chart is of those.",
      "Everybody who’s ill is compared with people who aren’t. Without them the wrong answer looks like the right one.",
      "While the button is held the map fills with what’s coming, and once it’s signed the colour drains from it, outwards from the place that was closed.",
      "The figures say whether it was right. Signing the wrong order is allowed, and nothing happens.",
    ],
    check: [
      "With a wrong suspect the page says that it isn’t one, in words.",
      "Every filter has its name at the top, and each can be taken off by itself.",
      "Signing works from the keyboard, and what came of it is said to a screen reader.",
    ],
  },
};
