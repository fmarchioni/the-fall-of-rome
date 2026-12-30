// La musica del gioco. Per aggiungere un brano: copia il file mp3 in questa cartella e
// scrivine il nome nell'elenco giusto, fra virgolette e con la virgola. Poi ricarica la pagina.
window.MUSICA = {
  // Durante la campagna: uno dopo l'altro, poi si ricomincia.
  campagna: [
    'track1.mp3',
    'track2.mp3',
  ],

  // Durante le battaglie sul campo: come sopra.
  battaglia: [
    'Vanguard_of_the_Fallen.mp3',
  ],

  // Durante le battaglie guidate dai legati, viste dalla mappa.
  legati: [
    'battle1.mp3',
  ],

  // Secondi iniziali che si sentono prima di combattere, durante le trattative: poi silenzio.
  // Se si combatte, il brano prosegue da lì. Un brano che non è scritto qui parte dall'inizio.
  attesa: {
    'Vanguard_of_the_Fallen.mp3': 38,
  },

  // Volume, da 0 a 1. In battaglia è più basso, per far sentire i suoni.
  volumeCampagna: 0.5,
  volumeBattaglia: 0.35,

  // Secondi di dissolvenza quando si passa da una musica all'altra.
  dissolvenza: 2.5,
};
