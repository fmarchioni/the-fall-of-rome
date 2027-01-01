// Key moments of the real history (commander mode): told in the panel when that people really
// comes into that province in that turn. Presentation only: they change no rule and no number.

export interface Episode {
  /** Turn: 405 stands for 405-409, and so on; 475 is played as 476. */
  year: number;
  /** The real year, to tell them in order. */
  when: number;
  people: string;
  to: string;
  /** Where the enemies can be met in the open: "Vuoi intercettare gli Unni ai Campi Catalaunici?" */
  place: string;
  /** What happened there. */
  story: string;
}

export const EPISODES: readonly Episode[] = [
  { year: 395, when: 395, people: 'VISIGOTHI', to: 'MACEDONIA', place: 'alle Termopili',
    story: 'Nel 395 Alarico passò le Termopili senza combattere e saccheggiò la Grecia.' },
  { year: 400, when: 402, people: 'VISIGOTHI', to: 'ITALIA', place: 'a Pollenzo',
    story: 'A Pollenzo, il giorno di Pasqua del 402, Stilicone attaccò il campo di Alarico e lo costrinse a ritirarsi.' },
  { year: 405, when: 410, people: 'VISIGOTHI', to: 'ITALIA', place: 'alle porte di Roma',
    story: 'Alarico assediò Roma più volte e nel 410 la saccheggiò per tre giorni. Non accadeva da otto secoli.' },
  { year: 405, when: 406, people: 'OSTRAGOTHI', to: 'ITALIA', place: 'a Fiesole',
    story: 'A Fiesole, nel 406, Stilicone circondò l’orda di Radagaiso e la prese per fame.' },
  { year: 405, when: 406, people: 'VANDALI', to: 'GALLIA', place: 'sul Reno',
    story: 'L’ultimo giorno del 406 Vandali, Alani e Svevi passarono il Reno, forse gelato. Nessuno riuscì più a ricacciarli.' },
  { year: 425, when: 425, people: 'VISIGOTHI', to: 'GALLIA', place: 'sotto le mura di Arles',
    story: 'I Visigoti di Teodorico assediarono Arles, ma un giovane generale, Ezio, li costrinse a ritirarsi.' },
  { year: 430, when: 430, people: 'VANDALI', to: 'AFRICA', place: 'davanti a Ippona',
    story: 'Nel 430 Genserico assediò Ippona. Sant’Agostino, il suo vescovo, morì durante l’assedio.' },
  { year: 450, when: 451, people: 'HUNNI', to: 'GALLIA', place: 'ai Campi Catalaunici',
    story: 'Nel 451 Ezio fermò Attila ai Campi Catalaunici. I Visigoti combatterono al fianco di Roma e il loro re Teodorico morì in battaglia.' },
  { year: 450, when: 452, people: 'HUNNI', to: 'ITALIA', place: 'ad Aquileia',
    story: 'Nel 452 Attila distrusse Aquileia. Papa Leone lo incontrò sul Mincio e gli Unni tornarono indietro.' },
  { year: 455, when: 455, people: 'VANDALI', to: 'ITALIA', place: 'a Porto, alla foce del Tevere',
    story: 'Nel 455 Genserico sbarcò a Porto e i Vandali saccheggiarono Roma per quattordici giorni.' },
  { year: 470, when: 471, people: 'VISIGOTHI', to: 'GALLIA', place: 'sotto le mura di Clermont',
    story: 'Clermont resistette per anni a Eurico, guidata dal vescovo Sidonio Apollinare. Nel 475 l’imperatore la cedette ai Visigoti.' },
  { year: 475, when: 476, people: 'OSTRAGOTHI', to: 'ITALIA', place: 'sotto le mura di Pavia',
    story: 'Nel 476 Odoacre prese Pavia, dove si era rifugiato Oreste, e depose suo figlio Romolo Augustolo, l’ultimo imperatore d’Occidente.' },
];
