/* Written by scripts/data.ts. Change what it's made from and run it again, never this. */
import type { Layer, Look, Named, TypeRow } from "./types.ts";

/* What they're called is apart from what they're drawn with: only the styles themselves need that. */
export const depths: Named[] = [
  {"name":"Well","key":"well","says":"A recess that holds cards. Its edge is a stroke of well-edge, inside."},
  {"name":"Card","key":"card","says":"One subject lying on the page. Not pressed by itself."},
  {"name":"Raised","key":"raised","says":"You press this, or it's the chosen one of several. Pointed at and pressed it's the same: the face changes, the edge doesn't."},
  {"name":"Raised, focus","key":"raised-focus","says":"The same with the keyboard on it: two pixels, two away."},
  {"name":"Raised in colour","key":"fill","says":"The main button, and whatever's raised in the main colour."},
  {"name":"Raised in colour, focus","key":"fill-focus","says":"The same with the keyboard on it."},
  {"name":"Raised in red","key":"grave","says":"The button that confirms something destructive, in a dialog and nowhere else."},
  {"name":"Raised in red, focus","key":"grave-focus","says":"The same with the keyboard on it."},
  {"name":"Held down","key":"on","says":"A toggle that's on, and stays down while it is."},
  {"name":"Held down, focus","key":"on-focus","says":"The same with the keyboard on it."},
  {"name":"Grip","key":"grip","says":"What a hand takes hold of: the thumb of a switch or a slider."},
  {"name":"Floating","key":"floating","says":"Temporary, and over everything: menus, popovers, dialogs."},
  {"name":"Field, focus","key":"field-focus","says":"The soft halo of a field that's being typed in. Its stroke turns to the accent as well."},
  {"name":"Field, wrong","key":"field-wrong","says":"The same on one that's wrong."},
];
export const layers: Record<string, Layer[]> = {
  "well": [
    {
      "inset": true,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "well-shade"
    }
  ],
  "card": [
    {
      "inset": true,
      "x": 0,
      "y": 1,
      "blur": 0,
      "spread": 0,
      "colour": "bevel-inner"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "card-line"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "card-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 3,
      "blur": 6,
      "spread": -3,
      "colour": "card-fall"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "card-rim"
    }
  ],
  "raised": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "bevel-ring"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "bevel-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -2,
      "blur": 0,
      "spread": 0,
      "colour": "bevel-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "bevel-inner"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "raised-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 3,
      "spread": -1,
      "colour": "raised-fall"
    }
  ],
  "raised-focus": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "bevel-ring"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "bevel-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -2,
      "blur": 0,
      "spread": 0,
      "colour": "bevel-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "bevel-inner"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "raised-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 3,
      "spread": -1,
      "colour": "raised-fall"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "canvas"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 4,
      "colour": "focus"
    }
  ],
  "fill": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "accent-edge"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "fill-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -4,
      "blur": 8,
      "spread": 0,
      "colour": "fill-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "fill-rim"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "fill-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 6,
      "spread": -2,
      "colour": "fill-fall"
    }
  ],
  "fill-focus": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "accent-edge"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "fill-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -4,
      "blur": 8,
      "spread": 0,
      "colour": "fill-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "fill-rim"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "fill-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 6,
      "spread": -2,
      "colour": "fill-fall"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "canvas"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 4,
      "colour": "focus"
    }
  ],
  "grave": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "grave-edge"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "fill-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -4,
      "blur": 8,
      "spread": 0,
      "colour": "fill-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "fill-rim"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "fill-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 6,
      "spread": -2,
      "colour": "grave-fall"
    }
  ],
  "grave-focus": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "grave-edge"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 0,
      "spread": 0,
      "colour": "fill-light"
    },
    {
      "inset": true,
      "x": 0,
      "y": -4,
      "blur": 8,
      "spread": 0,
      "colour": "fill-shade"
    },
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "fill-rim"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 2,
      "spread": 0,
      "colour": "fill-drop"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 6,
      "spread": -2,
      "colour": "grave-fall"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "canvas"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 4,
      "colour": "focus"
    }
  ],
  "on": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "accent"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 2,
      "spread": 0,
      "colour": "on-shade"
    }
  ],
  "on-focus": [
    {
      "inset": true,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "accent"
    },
    {
      "inset": true,
      "x": 0,
      "y": 2,
      "blur": 2,
      "spread": 0,
      "colour": "on-shade"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 2,
      "colour": "canvas"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 4,
      "colour": "focus"
    }
  ],
  "grip": [
    {
      "inset": true,
      "x": 0,
      "y": 1,
      "blur": 0,
      "spread": 0,
      "colour": "grip-shine"
    },
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 0.5,
      "colour": "grip-line"
    },
    {
      "inset": false,
      "x": 0,
      "y": 1,
      "blur": 3,
      "spread": 0,
      "colour": "grip-drop"
    }
  ],
  "floating": [
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 1,
      "colour": "float-line"
    },
    {
      "inset": false,
      "x": 0,
      "y": 12,
      "blur": 32,
      "spread": -8,
      "colour": "float-fall"
    },
    {
      "inset": false,
      "x": 0,
      "y": 2,
      "blur": 6,
      "spread": 0,
      "colour": "float-drop"
    },
    {
      "inset": true,
      "x": 0,
      "y": 1,
      "blur": 0,
      "spread": 0,
      "colour": "float-light"
    }
  ],
  "field-focus": [
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 3,
      "colour": "focus-halo"
    }
  ],
  "field-wrong": [
    {
      "inset": false,
      "x": 0,
      "y": 0,
      "blur": 0,
      "spread": 3,
      "colour": "bad-halo"
    }
  ]
};
export const faces: Named[] = [
  {"name":"Raised","key":"raised","says":"A raised button at rest."},
  {"name":"Raised, hover","key":"raised-hover","says":"Under the pointer."},
  {"name":"Raised, pressed","key":"raised-pressed","says":"Pressed."},
  {"name":"Raised, danger","key":"danger-hover","says":"A raised button with red words, pointed at or pressed."},
  {"name":"In colour","key":"fill","says":"The main button at rest."},
  {"name":"In colour, hover","key":"fill-hover","says":"Pointed at or pressed."},
  {"name":"In red","key":"grave","says":"The solid red that confirms, in a dialog."},
  {"name":"Grip","key":"grip","says":"What a hand takes: the thumb of a switch or a slider."},
];
export const looks: Record<string, Look> = {
  "raised": {
    "colour": "control",
    "stops": [
      {
        "at": 0
      },
      {
        "at": 1,
        "colour": "bevel-shade"
      }
    ]
  },
  "raised-hover": {
    "colour": "control-hover",
    "stops": [
      {
        "at": 0
      },
      {
        "at": 1,
        "colour": "bevel-shade"
      }
    ]
  },
  "raised-pressed": {
    "colour": "surface-3",
    "stops": [
      {
        "at": 0
      },
      {
        "at": 1,
        "colour": "bevel-shade"
      }
    ]
  },
  "danger-hover": {
    "colour": "bad-soft",
    "stops": [
      {
        "at": 0
      },
      {
        "at": 1,
        "colour": "bevel-shade"
      }
    ]
  },
  "fill": {
    "colour": "accent",
    "stops": [
      {
        "at": 0,
        "colour": "fill-rim"
      },
      {
        "at": 1
      }
    ]
  },
  "fill-hover": {
    "colour": "accent-hover",
    "stops": [
      {
        "at": 0,
        "colour": "fill-rim"
      },
      {
        "at": 1
      }
    ]
  },
  "grave": {
    "colour": "bad-fill",
    "stops": [
      {
        "at": 0,
        "colour": "fill-rim"
      },
      {
        "at": 1
      }
    ]
  },
  "grip": {
    "stops": [
      {
        "at": 0,
        "colour": "grip-high"
      },
      {
        "at": 1,
        "colour": "grip-low"
      }
    ]
  }
};
export const type: TypeRow[] = [
  {"name":"display","size":28,"line":34,"weight":600,"spacing":-2.2,"says":"The page's title."},
  {"name":"heading","size":20,"line":28,"weight":600,"spacing":-1.4,"says":"A figure, a panel's title."},
  {"name":"title","size":16,"line":24,"weight":600,"spacing":-0.6,"says":"A card's or dialog's title."},
  {"name":"body","size":14,"line":22,"weight":400,"spacing":0,"says":"Everything by default."},
  {"name":"small","size":13,"line":20,"weight":400,"spacing":0,"says":"Labels, hints, second lines."},
  {"name":"caption","size":12,"line":18,"weight":400,"spacing":0,"says":"Table headings, dates, badges."},
  {"name":"micro","size":11,"line":16,"weight":500,"spacing":0,"says":"Under an icon in the mobile bar, on a chart's axis."},
];
export const weights = {"text":400,"control":500,"title":600};
