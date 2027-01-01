// La musica del gioco. Per aggiungere un brano: copia il file mp3 in questa cartella e
// scrivine il nome nell'elenco giusto, fra virgolette e con la virgola. Poi ricarica la pagina.
window.MUSICA = {
  // Durante la campagna: uno dopo l'altro, poi si ricomincia.
  campagna: [
    'track1.mp3',
    'track2.mp3',
  ],

  // Dalla prima all'ultima battaglia del turno, mentre combattono i legati e i nemici marciano.
  guerra: [
    'war.mp3',
  ],

  // Nelle battaglie che guidi tu. Poi torna la guerra, o la campagna se era l'ultima.
  battaglia: [
    'Vanguard_of_the_Fallen.mp3',
  ],

  // Secondi iniziali che si sentono prima di combattere, mentre decidi: poi silenzio.
  // Il combattimento parte da quel secondo. Un brano che non è scritto qui parte dall'inizio.
  attesa: {
    'Vanguard_of_the_Fallen.mp3': 38,
  },

  // Volume, da 0 a 1. In battaglia è più basso, per far sentire i suoni.
  volumeCampagna: 0.5,
  volumeGuerra: 0.4,
  volumeBattaglia: 0.35,

  // Secondi di dissolvenza quando si passa da una musica all'altra.
  dissolvenza: 2.5,

  // ESPERIMENTO, solo nella pagina di prova (battaglia.html): un brano mentre si compone l'esercito, che si ripete,
  // e un altro in battaglia. `esce` ed `entra`: i secondi in cui il primo si spegne e il secondo sale.
  prova: {
    preparazione: ['battle_1.mp3'],
    battaglia: ['battle_2.mp3'],
    // Dopo "Alle armi!": i nemici battono le armi sugli scudi per tanti secondi, poi il rumore sfuma e si comincia.
    avvio: ['start.mp3'],
    volumeAvvio: 0.7,
    avvioDura: 6,
    avvioSfuma: 2,
    volumePreparazione: 1, // battle_1 è registrato molto più piano
    volumeBattaglia: 0.35,
    esce: 6,
    entra: 4,
    sfumaPreparazione: 1.8, // secondi in cui battle_1 si spegne, al clic su "Alle armi!"
    // Poco dopo il vostro primo ordine d'attacco (fanti, lancieri o cavalleria), o all'urto se arrivano prima loro, la musica sale poco per volta: battle_2 dal suo picco (1:04,9), in un file a parte perché il salto dentro un mp3 non è esatto.
    //   ffmpeg -i battle_2.mp3 -af "atrim=start=64.9,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,volume=6dB,alimiter=limit=0.97:level=false:attack=1:release=60" -b:a 192k battle_2_picco.mp3
    picco: ['battle_2_picco.mp3'],
    ritardoPicco: 2, // secondi fra l'ordine d'attacco e l'inizio della salita
    primaDelPicco: 61, // se i fanti non partono, il brano di battaglia ricomincia da capo prima di arrivare al picco
    volumePicco: 0.55, // il file è già più forte di battle_2: così resta spazio per la spinta qui sotto
    // Quando la nostra cavalleria urta il nemico, a salita finita: di quante volte sale la musica (fino al massimo di 1), e per quanti secondi.
    spinta: 1.6,
    spintaDura: 5,
    partePicco: 0.3, // parte da questa quota di volumePicco: più o meno il volume che battle_2 aveva già
    crescePicco: 10, // e in tanti secondi arriva al volume pieno
    suoniPicco: 0.7, // i rumori della battaglia scendono a questa quota (le voci del generale no) e ci restano fino alla fine dello scontro
  },
};
