import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadParentLang, locales } from '../src/lib/i18n';

const FILES = ['routes/parent/+page.svelte', 'lib/components/ProgressPanel.svelte', 'lib/components/PlanPanel.svelte', 'lib/components/AiDiagnose.svelte', 'lib/components/UploadMask.svelte', 'lib/components/WeeklyReport.svelte', 'lib/components/BetaTools.svelte', 'lib/components/Share.svelte'];

it("l'espace parents est traduit en anglais et en chinois (clés statiques de t())", async () => {
  for (const code of ['en', 'zh']) {
    (globalThis as any).localStorage = { getItem: () => code };
    await loadParentLang();
  }
  const keys = new Set<string>();
  for (const f of FILES) for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(/\bt\('([a-zA-Z0-9_.-]+)'/g)) keys.add(m[1]);
  const known = [...keys].filter((k) => k in locales.fr);
  expect(known.length).toBeGreaterThan(150);
  expect(known.filter((k) => !(k in locales.en))).toEqual([]);
  expect(known.filter((k) => !(k in locales.zh))).toEqual([]);
});

it('les clés beta.* existent dans les trois langues', async () => {
  for (const code of ['en', 'zh']) {
    (globalThis as any).localStorage = { getItem: () => code };
    await loadParentLang();
  }
  const beta = Object.keys(locales.fr).filter((k) => k.startsWith('beta.'));
  expect(beta.length).toBeGreaterThan(30);
  for (const k of beta) expect([k in locales.en, k in locales.zh]).toEqual([true, true]);
});
