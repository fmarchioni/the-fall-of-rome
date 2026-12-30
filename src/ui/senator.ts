// The senator who advises the player, above the decision panel. He speaks one message at a
// time: the text appears letter by letter in his balloon and his jaw (a separate piece of
// the painting, tools/senatori.ts) follows the letters. Questions carry their answers as buttons.

import { ARTE_H, ARTE_W, SENATORI } from './senatoriArte';

export interface Answer {
  label: string;
  run(): void;
}
/** `atOnce`: the whole text immediately, for a message that only follows a change made by the player. */
export type Say = (text: string, answers?: Answer[], atOnce?: boolean) => void;

/** Milliseconds for each letter. */
const PACE = 32;
/** How far the jaw drops, in pixels of the painting. */
const WIDE = 9;
/** Opening of the mouth for a letter, from 0 (closed) to 1. */
export function opening(letter: string): number {
  if (/[aàoò]/i.test(letter)) return 1;
  if (/[eèéiìuù]/i.test(letter)) return 0.65;
  if (/[bmp]/i.test(letter) || !/\p{L}/u.test(letter)) return 0;
  return 0.35;
}

export function createSenator(host: HTMLElement): Say {
  const art = SENATORI.anicius;
  host.innerHTML = `
    <svg class="senator-face" viewBox="0 0 ${ARTE_W} ${ARTE_H}" preserveAspectRatio="xMidYMin slice" role="img" aria-label="Il senatore Flavio Anicio">
      <image href="${art.volto}" width="${ARTE_W}" height="${ARTE_H}" />
      <path d="${art.bocca}" fill="#2a0f0b" visibility="hidden" />
      <image href="${art.mascella}" width="${ARTE_W}" height="${ARTE_H}" />
    </svg>
    <div class="balloon">
      <p class="sr-only" aria-live="polite"></p>
      <p class="balloon-text" aria-hidden="true"></p>
      <div class="answers" hidden></div>
    </div>`;
  const mouth = host.querySelector('path')!;
  const jaw = host.querySelector<SVGImageElement>('image:last-of-type')!;
  const [spoken, shown] = Array.from(host.querySelectorAll('p'));
  const buttons = host.querySelector<HTMLElement>('.answers')!;
  let said = '';
  let timer: number | undefined;

  const open = (k: number) => {
    jaw.setAttribute('y', String(k * WIDE));
    mouth.setAttribute('visibility', k > 0 ? 'visible' : 'hidden');
  };
  /** The letters still to come keep their place, so the balloon does not grow while he speaks. */
  const write = (n: number) => {
    const rest = document.createElement('span');
    rest.className = 'unsaid';
    rest.textContent = said.slice(n);
    shown.replaceChildren(said.slice(0, n), rest);
  };
  const finish = () => {
    clearInterval(timer);
    timer = undefined;
    write(said.length);
    open(0);
  };
  // A click on the balloon shows the whole message at once.
  shown.addEventListener('click', finish);

  return (text, answers = [], atOnce = false) => {
    buttons.hidden = !answers.length;
    buttons.replaceChildren(...answers.map(({ label, run }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', run);
      return b;
    }));
    if (text === said) return;
    finish();
    said = text;
    spoken.textContent = text;
    if (atOnce || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    let n = 0;
    write(0);
    timer = window.setInterval(() => {
      if (++n > said.length) return finish();
      write(n);
      // The mouth changes every other letter: at every one it would tremble.
      if (n % 2) open(opening(said[n - 1]));
    }, PACE);
  };
}
