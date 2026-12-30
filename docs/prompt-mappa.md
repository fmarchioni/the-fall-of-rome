# Prompt per la mappa moderna (Gemini)

Allegare due immagini: **1** la mappa moderna già ottenuta (stile), **2** `assets/mappa/riferimento.png` (province e confini del gioco, ricavati da `src/data/mapGrid.ts`).

Nomi, colori delle province, rotte e pedine li disegna il gioco: nell'immagine non devono esserci.

## 1. La mappa

```
Create the board of a strategy game set in the late Roman Empire (395 AD), using the two attached images.
IMAGE 1 is the STYLE: painted antique atlas, deep blue sea, fine coastlines, soft relief.
IMAGE 2 is the LAYOUT: 26 provinces, one flat colour each. Its colours and names are only there to identify the provinces: do not copy them.

LAYOUT: landscape 16:9, highest resolution available. The map fills the whole image, edge to edge, seen straight from above, no perspective. Keep every province of image 2 in the same position, with about the same size and the same neighbours. Redraw the stair-stepped edges as natural, realistic coastlines and borders. Do not add, merge, split or leave out any province. PHAZANIA, at the bottom centre south of AFRICA, must be fully visible. The grey area at the top, between GERMANIA and SARMATIA, is not a province: paint it as darker empty land.

LAND: all 26 provinces have the SAME neutral colour, a light warm grey-beige parchment, with a very soft and low-contrast relief of hills and mountains. No province may be red, green or any other colour: the game will tint them itself.

BORDERS: every province is completely enclosed by a thin, continuous, dark brown line, without gaps. Coastlines have the same dark line. No other dark lines on the land: no rivers, no roads, no lakes, no inner subdivisions.

SEA: deep blue, calm, slightly lighter along the coasts, with a few very faint navigation lines. A small compass rose in the empty sea west of HISPANIA, far from every coast.

DO NOT INCLUDE: any text, letters, names or numbers; title, cartouche, frame or ornaments; dashed routes or arrows; soldiers, ships, cities, flags or icons.
```

## 2. La maschera (stessa chat, subito dopo)

```
Now make a colour mask of the map you have just created. Same size, same framing: every coastline and border must stay in exactly the same position, pixel for pixel. Fill each province with one single flat colour, the one it has in IMAGE 2. Fill the whole sea with flat black and the empty land at the top with flat grey. No borders, no texture, no shading, no text, no compass rose.
```

Salvare in `assets/mappa/` come `mappa.png` e `maschera.png`.
