// Pré-génère l'audio français des consignes et indices sans variable (macOS : say).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const voice = process.env.VOICE ?? 'Thomas';
const out = new URL('../static/audio/', import.meta.url);
const { strings } = parse(readFileSync(new URL('../content/i18n/fr.yaml', import.meta.url), 'utf8'));
mkdirSync(out, { recursive: true });

const manifest = {};
for (const [key, text] of Object.entries(strings)) {
  if (!/^(q|hint|error)\.|^play\.(correct|done|limit)$/.test(key) || text.includes('{')) continue;
  const file = `${createHash('sha1').update(text).digest('hex').slice(0, 12)}.m4a`;
  execFileSync('say', ['-v', voice, '-o', new URL(file, out).pathname, '--data-format=aac', text]);
  manifest[text] = file;
}
writeFileSync(new URL('manifest.json', out), JSON.stringify(manifest));
console.log(`${Object.keys(manifest).length} fichiers audio`);
