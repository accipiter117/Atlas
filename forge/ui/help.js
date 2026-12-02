// The help panel: how the sprites are built, in plain words, plus tips for drawing
// and for asking Claude for sprites.

import { h, dialog } from './dom.js';
import { tokenSteps } from './exporter.js';

const SECTIONS = [
  ['Quick start: Build', [
    'Build is the easy way in. Pick a part for each piece of kit (face, hair, helmet, armour, legs, cape, shield, weapon) from pictures of your soldier wearing it, then the army colours and skin. The preview on the right animates as you go: idle, walk, attack and hurt come ready made.',
    'Surprise me rolls a random soldier; Add a soldier copies this one so you can make a variant (an officer with a cape, a spearman instead of a swordsman). Every soldier in the set shares the army colours. Export when you are happy.',
    'Draw and Animate are for fine-tuning by hand. If you change a part afterwards, that soldier is redrawn from its parts, so do your hand drawing last (or undo).',
  ]],
  ['The idea in one line', [
    'You draw a few flat layers once, then bring them to life with pose recipes: move a layer a pixel, swing a weapon to an angle, blink. Animation matters more than detail every time.',
  ]],
  ['The grid', [
    'Each unit\'s body is a small grid (20 by 24 art pixels by default), facing right. In Woodland and Atlas one art pixel is 8 map units, the same scale as the trees, which is why troops and woods look like one art set.',
    'Frames are drawn on a bigger canvas than the body (the dashed box) so attacks can reach outside it. The left and top margins (OX and OY) tell the game where the body stands. If a frame loses pixels past the edge, the Forge warns you: widen the margins in Set settings.',
  ]],
  ['Palette letters', [
    'Every colour has one letter. K is the outline ink, s the soft ground shadow. A dot is empty. E is an eye: it is drawn in the unit\'s eye colour and swaps to its lid colour when the pose blinks.',
    'Flat colours skip shading (ink, steel shine and effects such as the white swoosh w and spark colours y and q). Colours marked "keeps its colour" stay put when the hurt flash turns everything else near white.',
    'Palette swap copies a unit with new colours and gives each changed colour a new letter, so you can make faction variants without touching the original.',
  ]],
  ['Layers', [
    'A unit is a stack of layers: shadow, back (a backpack), tail, legs (three versions: standing, stride and passing), body, shield and weapon. They are stamped in order, so the ones higher in the list sit on top.',
    'Draw each part on its own layer. Then a pose can move the weapon without smudging the body, or swish the tail while the body breathes.',
  ]],
  ['Poses and timelines', [
    'Each animation (idle, walk, attack, hurt) is a timeline of frames, and each frame is a short recipe: which legs, bob up a pixel, lean the body, shift the weapon or shield, the tail\'s swish, ear up, blink, or the hurt flash.',
    'Strike swaps the drawn weapon for one drawn from an angle (0 is pointing right, minus 90 is straight up) from the hand. Smear draws a faint arc where the blade just travelled, speed lines trail a jab, and spark bursts at the tip.',
    'Idle is long (16 frames) with the tail swish, a couple of breaths, a weapon shift, an ear twitch and a blink all at different points, so it never looks like a loop. Walk is contact, up, contact, up. Hurt is flash, flinch, flash, recover.',
    'Several units can share a timeline (the cat and raccoon share the sword swing). Make a copy just for one unit when you want it to move differently.',
  ]],
  ['Templates, palette roles and packs', [
    'New set starts from a body template (small beast, human infantry, heavy, quadruped, monster, rider, vehicle or boat). Each brings its size, its anchor points (head, eye, hand, off hand, hip, back, legs, feet) and ready-made animations. Turn on Template anchors to see the points over your drawing.',
    'Palette roles are five-step colour ramps for skin, two cloths, metal, leather and an accent, with shadows a little cooler and highlights a little warmer, as pixel artists do by hand. Draw with the role letters and one click on a faction palette (red, blue, ash and so on) recolours the whole set.',
    'A Lospec palette (lospec.com/palette-list) snaps every role onto that palette\'s colours. If the browser cannot reach Lospec, paste the hex codes instead.',
    'Packs are libraries of parts for one template, with units built from them. Woodland is the first: its four units are put back together from 25 parts.',
  ]],
  ['Shading for free', [
    'With automatic shading on, light comes from the top left: a pixel with open space above gets lighter, one with an edge to its right gets darker, and one with open space below a little darker. So draw flat colours and the depth appears on its own.',
  ]],
  ['Making attacks read at map size', [
    'Exaggerate. A big body lunge (2 to 3 pixels), a hold on the wind-up (repeat the frame), then the swing with a smear and a spark. Small, careful moves vanish when the unit is the size of a thumbnail.',
    'Check the game-size preview, not the zoomed one. If you cannot tell what happened at 1x, push it further.',
  ]],
  ['Drawing tips', [
    'Outline the silhouette in K first, then fill with flat colours. One shade darker on the far side is enough; the automatic light does the rest.',
    'Keep eyes to single E pixels so blinking works.',
    'Use Dim other layers to see just the part you are drawing, and Onion skin in Animate mode to see the last frame behind this one.',
  ]],
  ['Asking Claude for sprites', [
    'Name the unit, its faction colours and its weapon, and ask for it "in the Sprite Forge format": layers of palette-letter rows (20 wide), a palette, and pose recipes for idle, walk, attack and hurt. Ask for the project JSON so you can open it here.',
    'Describe motion more than detail: "a heavy two-handed overhead chop with a two-frame hold and a 3 pixel lunge" helps more than "a detailed axe".',
    'Ask for original characters only, and say which existing unit to match in size (for example the Woodland cat).',
  ]],
  ['Keys', [
    'B pencil, E eraser, G fill, I eyedropper, L line, V move. Ctrl+Z undo, Ctrl+Y or Ctrl+Shift+Z redo. Arrow keys nudge the selected layer (in Animate mode, in this frame only). Comma and full stop step through frames; Space plays. Everything also works by tapping.',
  ]],
];

export function openHelp() {
  const d = dialog('How Sprite Forge works', { wide: true });
  for (const [title, paras] of SECTIONS) d.body.append(h('h4', {}, title), ...paras.map((t) => h('p', {}, t)));
  d.body.append(h('h4', {}, 'Making a GitHub token for Export to repo'), tokenSteps());
}
