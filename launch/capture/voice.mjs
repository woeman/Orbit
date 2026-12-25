// The hunter's own recorded lines, for speaking over a cut.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../prototypes/auto-chess');
const { clipKey } = await import(pathToFileURL(game + '/src/voice/lines.js').href);
const index = JSON.parse(fs.readFileSync(game + '/src/voice/index.json')), bin = fs.readFileSync(game + '/art/voice/voices.bin');
export function hunterLine(text) {
  const at = index[clipKey('hunter', text)];
  if (!at) throw new Error(`the hunter has no recording of "${text}"`);
  return { mp3: bin.subarray(at[0], at[0] + at[1]).toString('base64'), secs: at[2] / 950 }; // the game plays it at 0.95
}
