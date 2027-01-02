# Design system

Every control and surface in Home Planner is drawn by one set of styles. Three files, three jobs:

| File                               | Owns                                                               | Never contains                                                |
| ---------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| `src/design-system/tokens.css`     | Colours, type, space, radii, control sizes, shadows, motion, glass | Selectors for controls                                        |
| `src/design-system/components.css` | How each control and surface looks, in every state                 | Raw colours, sizes outside the scale, positions on the screen |
| `src/layout.css`                   | Where things sit in the desktop, phone and sideways-phone shells   | Any colour, font, radius, shadow or control height            |

The files use cascade layers in the order `base, layout, components`. Components win over layout
whatever the selector, so a screen cannot restyle a button by accident, and `!important` is used only
to hide something for good. `tests/design-system.test.mts` checks all of this on every push.

## Tokens

- **Type:** caption 12, label 13, body 15, input 16, title 17, display 22. Three weights. Nothing is
  smaller than 12 px; text fields are 16 px because iOS zooms into smaller ones.
- **Space:** a 2 px grid, `--space-1` (2) to `--space-9` (24).
- **Shape:** `s` 8, `m` 14, `l` 20, `xl` 32, `full`. Panels are `xl`; anything you press is `full`,
  except tiles and tools, which are `l`.
- **Controls:** 44 px. `--control-dense` (36 px) is for desktop toolbars and for segments inside a
  44 px track.
- **Colour:** neutral surfaces, one sage accent, one red. Each has a light and a dark value under the
  same name. `--fill` is the quiet background of a control inside a panel; `--fill-selected` is the
  raised one.
- **Motion:** 160, 280 and 500 ms, all zero when the system asks for reduced motion.

## Components

| Component      | Markup                                                                          | Use                                         |
| -------------- | ------------------------------------------------------------------------------- | ------------------------------------------- |
| Surface        | `.panel`, `.toast`, `.floor-tag`, `.zoom-controls`                              | Glass that floats over the plan or scene    |
| Button         | `.button` with `.primary` or `.danger`                                          | A named action                              |
| Icon button    | `.icon-btn`, `.icon-square`; `.window-primary` / `-secondary` in window headers | A 44 px circle with an accessible name      |
| Tool           | `.tool`, `.action-tool`                                                         | Icon over a label, in the rail or dock      |
| Segments       | `.segmented`, `.editor-tabs`                                                    | One choice out of a few                     |
| Menu tile, row | `.studio-menu-item`, `.menu-option`                                             | Commands in a menu or dialog                |
| Field          | `.field` with an `input` or `select`; `.dimension-field` for measurements       | Exact values                                |
| Slider, switch | `input[type=range]`, `.toggle`, `.switch-row`, `input[type=checkbox]`           | Quick values, on and off                    |
| Swatch, card   | `.material-swatch`, `.color-swatch`, `.catalog-item`, `.stat`                   | Picking a finish or product, read-only data |
| Window header  | `.window-header` holding `.window-title`                                        | Close on the left, confirm on the right     |
| Disclosure     | `details.disclosure`                                                            | Detail that few people need                 |

## Panels

There is one kind of panel. Everything that opens over the plan or scene uses it: an element's
properties, a tool's, Settings, More tools, Project, Objects, Rooms and View options.

- **Place.** The layout decides, never the panel. `src/layout.css` holds the only rules, under "Where
  panels open". Phone: above the dock and as wide as the dock. Phone on its side: between the rail
  and the zoom buttons. Desktop: lists and tools beside the rail, properties on the right, and the
  plan or scene moves over.
- **Navigation stays.** A panel never covers or hides the dock or the rail. Only the keyboard, the
  walkthrough and the immersive view do.
- **Header.** `.window-header`: close on the left, name in the middle. If the panel has a larger
  view, a chevron on the right opens it: up for more, down for less.
- **Size.** An element starts small, one property at a time. A list, such as Settings, starts large.
- **One at a time.** Opening a panel closes the previous one on a phone. On desktop, one per side.
- **No Done button.** Changes apply as you make them and Undo reverts them, so closing is enough.

Dialogs (`dialog`) are only for moments that need an answer before anything else.

## Rules for new interface

1. Start from a component. If none fits, add one to `components.css`; do not style an ID.
2. Use tokens for every value. A missing value is a reason to discuss the scale, not to write a number.
3. One command appears once per screen. A window has one way to close it, plus a confirm button only
   when confirming does something else.
4. Every control has a visible label or an accessible name, a focus ring, and works from the keyboard.
5. Add each new text to `src/i18n/translations.mts` and check that it fits at 320 px in Spanish and
   Portuguese. The browser suite fails when a button label is cut off.
