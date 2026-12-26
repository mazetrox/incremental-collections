// Nicknames for the leaderboards. The browser and the score server use the same rules.
export const LONGEST = 16;
// at most 16 letters, one line, and nothing that could be code or hide other letters
export const clean = (name) =>
  [
    ...String(name ?? '')
      .normalize('NFKC')
      .replace(/[<>&\p{C}\p{Zl}\p{Zp}]/gu, '')
      .replace(/\p{M}{3,}/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, LONGEST)
    .join('')
    .trim();
// The start or the whole of the worst words, in English and Finnish. Not perfect: we can also delete a name, see counter/README.md
const RUDE =
  /fuck|bitch|cunt|nigg|fagg|whore|hitler|porn|vittu|vitun|perkele|saatana|huora|kyrp|neeker|homot|(?<![a-z])(shit|dick|cock|nazi|rape|slut|penis|pillu|kulli|mulkku|paska|homo)/;
export function rude(name) {
  const plain = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(
      /[013457@$!]/g,
      (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c],
    );
  return RUDE.test(plain) || RUDE.test(plain.replace(/[^a-z]/g, ''));
}
