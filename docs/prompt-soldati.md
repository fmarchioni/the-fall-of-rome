# Prompt per i soldati della mappa (Gemini)

Quattro pedine in stile Commodore 64: due legionari mobili (A, B) e due ausiliari (C, D), per sceglierne una di ogni coppia.
I fogli generati vanno in `assets/pedine/` (`foglio-1.jpeg` i fanti, `foglio-2.jpeg` i cavalieri); `npm run pedine` li ritaglia in `src/ui/pedine.ts` (serve ImageMagick).
Quale disegno usare per ogni unità si sceglie in `DRAWN`, in `src/ui/mapSoldiers.ts`. Ora: legionario con la cresta, arciere, cavallo bianco.

```
Create one sprite sheet with exactly 4 late Roman soldiers (about 400 AD), to be used as playing pieces on the map of a strategy board game that looks like a Commodore 64 game from 1984.

LAYOUT: landscape 16:9 image, one single row of 4 soldiers, one centred in each of 4 equal columns. All four have the same height and their feet on the same horizontal line. Leave a wide empty gap between the soldiers and around the edges: no weapon, shield or crest may touch or enter the next column or the border.
BACKGROUND: one flat, uniform, pure magenta colour (#FF00FF) everywhere outside the soldiers, also in the gaps between arms, legs and weapons. No gradient, no texture, no ground, no shadow, no glow.
STYLE: authentic 8-bit pixel art. Each soldier is about 24 pixels wide and 32 pixels high, enlarged so that every pixel is a big, perfectly square block aligned to one regular grid. Flat colours only, hard edges. No anti-aliasing, no blur, no gradients, no smooth curves, no 3D rendering, no painterly shading.
PALETTE: only these Commodore 64 colours: black #000000, white #FFFFFF, red #883932, light red #B86962, brown #574200, orange #8B5429, yellow #BFCE72, dark grey #505050, mid grey #787878, light grey #9F9F9F, light blue #7869C4, cyan #67B6BD. At most 6 colours per soldier.
READABILITY: they will be shown only 45 pixels high, on dark red and green land. Chunky toy-like proportions with a slightly large head, helmet and shield, a bold simple silhouette, and a continuous black outline one pixel thick around the whole figure. Mostly light colours (white, light grey, yellow); red only for small details, because the land is red.
POSE: full body, standing still and proud like a board game piece, three-quarter view facing right. Feet slightly apart. No base or pedestal.
FORBIDDEN: magenta, pink or purple inside the soldiers, text, letters, numbers, labels, captions, watermarks, extra figures, frames, grid lines.

The 4 soldiers, in this exact order, left to right:
1. MOBILE LEGIONARY A: heavy infantryman, light grey helmet with a tall red crest, light grey mail, white tunic, large oval yellow shield with a simple black round boss, short upright spear.
2. MOBILE LEGIONARY B: heavy infantryman, light grey helmet with a yellow ridge and no crest, light grey mail, short red cloak, large round white shield with a simple red ring, drawn sword held upright.
3. AUXILIARY A: archer, no armour, pointed light grey helmet, white tunic with a brown belt, large curved bow held in front, quiver of arrows on the back, no shield.
4. AUXILIARY B: light skirmisher, bare head with brown hair, light blue tunic, small round yellow shield, two short javelins.

The two legionaries must look heavy and armoured, the two auxiliaries light and slim: the two groups must be told apart at a glance from the silhouette alone.
```

Se le figure escono sfumate o "finte pixel", rispondere a Gemini nella stessa chat:

```
Redo the same sheet with the same 4 soldiers, but as true low-resolution pixel art: 32 blocks high per soldier, every block perfectly square and of one flat colour, no anti-aliasing.
```

## Cavalleria (dopo la scelta, nella stessa chat)

```
Now create a second image with exactly the same style, palette, outline, pixel size and flat #FF00FF background: 2 Roman cavalrymen on horseback, side by side in 2 equal columns with a wide gap, facing right, horse standing still.
1. White horse, rider with light grey helmet and red crest, long spear.
2. Brown horse, rider with light grey helmet, round yellow shield, long sword.
```
