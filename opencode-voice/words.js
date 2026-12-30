// What counts as a command, and how words are joined into a sentence.
export const join = words => words.map((w, i) => (i && !w.join ? " " : "") + w.text).join("").trim();
export const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// "Stop" is short and easily misheard, so near-misses count while the agent is working.
export const isStop = text => /^(st|stop|stopp|stop it|stop now|stop stop|stop that|please stop|cancel|cancel that|cancel it|wait|abort)$/.test(plain(text));
// Acted on while it's still being said, so stopping feels instant.
export const isEarlyStop = text => /^stop\b/.test(plain(text)) && isStop(text);
export const isNoise = text => /^(|u+h+|u+m+|h+m+|m+|ah|oh)$/.test(plain(text));
