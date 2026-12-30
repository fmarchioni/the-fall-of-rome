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
};
