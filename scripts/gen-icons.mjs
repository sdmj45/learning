// Génère les icônes PWA (nid stylisé) sans dépendance.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

for (const size of [192, 512]) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size - 0.5;
      const v = y / size - 0.5;
      const egg = (u / 0.16) ** 2 + ((v + 0.06) / 0.2) ** 2 < 1;
      const nest = v > 0.05 && (u / 0.32) ** 2 + ((v - 0.05) / 0.24) ** 2 < 1;
      const color = nest ? [201, 150, 80] : egg ? [251, 248, 242] : [47, 111, 94];
      raw.set(color, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(
    new URL(`../static/icon-${size}.png`, import.meta.url),
    Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
  );
}
