/** Verso il gioco: musica e schermo calano insieme (la classe "uscita" fa il nero), poi si cambia pagina; index.html riparte dal nero. */
export function dissolvi(pagina: HTMLElement, musica: HTMLAudioElement, meta: string, durata: number): void {
  pagina.classList.add('uscita');
  const inizio = performance.now(), volume = musica.volume;
  const cala = setInterval(() => {
    const t = Math.min(1, (performance.now() - inizio) / durata);
    musica.volume = volume * (1 - t);
    if (t < 1) return;
    clearInterval(cala);
    musica.pause();
    try { sessionStorage.setItem('da-intro', '1'); } catch { /* senza, il gioco compare subito */ }
    location.href = meta;
  }, 40);
}
