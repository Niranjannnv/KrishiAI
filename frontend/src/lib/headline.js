const LETTER_GAP = 30;
const WORD_GAP = 45;

/** Letters 30 ms apart inside a word. Words overlap, so the whole headline is in after about 1 second. */
export function headlineTiming(text) {
  return text.split(" ").map((word, w) =>
    [...word].map((letter, i) => ({ letter, delay: w * WORD_GAP + i * LETTER_GAP }))
  );
}
