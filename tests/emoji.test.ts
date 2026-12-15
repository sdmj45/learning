import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONS, pieces } from '../src/lib/emoji';

describe('icônes 3D', () => {
  it('a un fichier pour chaque icône déclarée', () => {
    expect([...ICONS].filter((c) => !existsSync(`static/fluent/${c}.webp`))).toEqual([]);
  });
  it('isole les emoji connus et garde le reste', () => {
    expect(pieces('⭐ 3').map((p) => p.icon ?? p.text)).toEqual(['2b50', ' 3']);
    expect(pieces('⚖️').map((p) => p.icon)).toEqual(['2696']);
    expect(pieces('🇬🇧 ok')).toEqual([{ text: '🇬🇧 ok' }]);
  });
});
