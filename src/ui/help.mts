type Topic = [title: string, lines: string[]];
const topics: Topic[] = [
  [
    'Draw',
    [
      'Choose Wall, then tap two points or drag. Ends join by themselves.',
      'Tap a wall with Door or Window to add an opening.',
      'Measurements run between the inner faces of the walls.',
    ],
  ],
  [
    'Change something',
    [
      'Tap it once to select it, then drag to move it.',
      'The panel shows its exact size and position.',
      'Undo is always at the top of the screen.',
    ],
  ],
  [
    'Furnish',
    [
      'Open 3D and choose Objects to add furniture.',
      'Tap a floor, a wall or an object to change its material and color.',
      'Move and turn furniture in 2D or in 3D.',
    ],
  ],
  [
    'Look around',
    [
      'Pinch or scroll to zoom. Use Pan to move the plan.',
      'Choose Walk in 3D to walk through your home.',
    ],
  ],
  [
    'Keep your work',
    [
      'Plans are saved in this browser as you work.',
      'Export a JSON file to keep a backup or move to another device.',
    ],
  ],
];
const keys: [string[], string][] = [
  [['2', '3'], 'Switch between the plan and 3D'],
  [['V', 'W', 'D', 'N'], 'Select, wall, door, window'],
  [['C', 'L', 'M', 'H'], 'Column, label, measure, pan'],
  [['Page Up', 'Page Down'], 'Select the previous or next element'],
  [['↑', '↓', '←', '→'], 'Move the selected element'],
  [['Shift'], 'Straight walls; move without magnets'],
  [['Space'], 'Hold and drag to pan'],
  [['F'], 'Fit the plan to the screen'],
  [['Delete'], 'Delete the selected element'],
  [['Ctrl', 'Z'], 'Undo'],
  [['W', 'A', 'S', 'D'], 'Walk in the walkthrough'],
];

/** Short answers first; shortcuts stay folded until someone asks for them. */
export function helpBody(escape: (value: unknown) => string) {
  const say = (value: string) => escape(value);
  return (
    topics
      .map(
        ([title, lines]) =>
          '<section class="help-topic"><h3 class="section-title">' +
          say(title) +
          '</h3><ul>' +
          lines.map((line) => '<li>' + say(line) + '</li>').join('') +
          '</ul></section>',
      )
      .join('') +
    '<details class="help-keys disclosure"><summary>' +
    say('Keyboard shortcuts') +
    '</summary><dl>' +
    keys
      .map(
        ([names, action]) =>
          '<div><dt>' +
          names.map((name) => '<kbd>' + escape(name) + '</kbd>').join(' ') +
          '</dt><dd>' +
          say(action) +
          '</dd></div>',
      )
      .join('') +
    '</dl></details><p>' +
    say(
      'Planning aid only. Verify site measurements and structural decisions with qualified professionals.',
    ) +
    '</p>'
  );
}
