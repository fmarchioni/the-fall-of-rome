# Prompt per gli stemmi delle province (Gemini)

Quattro fogli: i primi due coprono le 13 province romane all'inizio, gli altri quelle che si possono conquistare.
Gli emblemi si ispirano a simboli antichi dei luoghi, ma sono un'interpretazione: le province non avevano uno stemma.
I fogli generati vanno in `assets/stemmi/` (`foglio-1.jpeg` ... `foglio-4.jpeg`); `npm run stemmi` li ritaglia in `public/stemmi/<provincia>.png` (serve ImageMagick).

## Testo comune (all'inizio di ogni foglio)

```
Create one sprite sheet with exactly 8 heraldic emblems of ancient Roman provinces, for a strategy video game set in 395-450 AD.

LAYOUT: landscape 16:9 image, a strict grid of 4 columns x 2 rows, one emblem centred in each cell, all the same size and the same shape. Leave a wide empty gap between emblems and around the edges: emblems must never touch each other or the border.
BACKGROUND: one flat, uniform, pure magenta colour (#FF00FF) everywhere outside the emblems. No gradient, no texture, no shadow, no glow and no reflection on the background. Hard, clean outer edges.
SHAPE: every emblem is a late Roman oval shield seen perfectly from the front, slightly taller than wide, with a thick gold rim with small rivets and a thin dark outline.
STYLE: hand-painted 2D game icon, like the civilization emblems of classic real-time strategy games. Embossed gold and ivory symbol on a flat enamel field, light from the top left, bold simple silhouette, high contrast: it must stay readable at 90 pixels high.
COLOURS: never use magenta, pink, fuchsia or purple inside the emblems.
FORBIDDEN: text, letters, numbers, labels, captions, watermarks, modern flags, medieval heraldry, crosses, people around the shields.

The 8 emblems, in this exact order, left to right, top row first:
```

## Foglio 1

```
1. ITALIA: the she-wolf nursing the twins, gold on deep crimson red.
2. GALLIA: a proud rooster, gold on dark blue.
3. BRITANNIA: a trident crossed over sea waves, ivory and gold on sea green.
4. HISPANIA: a running rabbit under an olive branch, gold on terracotta orange.
5. ILLYRIA: a mountain goat standing on a rock, ivory on forest green.
6. AFRICA: an elephant head with raised trunk, front view, gold on dark ochre brown.
7. PONTUS: a crescent moon with an eight-pointed star above it, gold on midnight blue.
8. ASIA: a Greek temple front with four columns, ivory on turquoise.
```

## Foglio 2

```
1. THRACIA: a galloping horseman with a spear, gold on dark red.
2. MACEDONIA: a sixteen-ray sun, gold on royal blue.
3. DACIA: a wolf-headed dragon standard with a windsock tail, silver on dark green.
4. ORIENTIS: a cedar tree, gold on brick red.
5. AEGYPTUS: a crocodile under a palm tree, gold on emerald green.
6. HIBERNIA: a harp, gold on bright green.
7. CALEDONIA: a wild boar in profile, ivory on slate blue-grey.
8. PHAZANIA: a dromedary camel over a sand dune, dark brown on sand yellow.
```

## Foglio 3

```
1. FRISIA: a longship with a square sail, ivory on steel blue.
2. HELVETIA: a standing bear before snowy mountain peaks, dark brown and ivory on ice blue.
3. GERMANIA: a great oak tree with visible roots, gold on dark green.
4. MORAVIA: an eagle with spread wings, silver on dark red.
5. MOESIA: a bull head, front view, gold on brown.
6. BOSPORUS: a griffin in profile, gold on teal.
7. SARMATIA: a leaping stag with large antlers, gold on dark orange.
8. ARABIA: an incense burner with a curl of smoke between two palm branches, gold on deep green.
```

## Foglio 4

Nel testo comune sostituire "exactly 8" con "exactly 2", la griglia con "2 columns x 1 row" e "The 8 emblems" con "The 2 emblems".

```
1. ARMENIA: a twin-peaked snowy mountain with an eagle above it, ivory and gold on dark red.
2. PERSIA: a winged lion in profile, gold on dark blue.
```
