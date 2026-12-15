/** Téléchargement à la demande des paquets de questions (par matière et par classe). */
import { bucketOf, buckets, loaders } from 'virtual:packs';
import { locales } from '../i18n';
import { templates } from './index';
import { PAYLOAD_KEYS } from './payload';

const loaded = new Set<string>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<(ids: string[]) => void>();

/** État visible par l'écran : téléchargement en cours, ou erreur à réessayer. */
export const packStatus = $state({ loading: 0, error: false, failures: 0 });

/** Appelé avec les ids des modèles qui viennent d'arriver (le registre de questions s'y abonne). */
export const onPackLoaded = (fn: (ids: string[]) => void) => void listeners.add(fn);

export const isLoaded = (bucket: string) => loaded.has(bucket);
/** Paquets à télécharger pour ces modèles (ceux qui n'ont rien à télécharger sont ignorés). */
export const bucketsFor = (templateIds: string[]) => [...new Set(templateIds.map((id) => bucketOf[id]).filter(Boolean))];
/** Paquets d'une classe (et ceux sans classe), pour les matières demandées. */
export const bucketsOfGrade = (grade: string, subjects?: string[]) =>
  Object.entries(buckets).filter(([, b]) => (b.grade === grade || b.grade === 'any') && (!subjects || subjects.includes(b.subject))).map(([id]) => id);

async function fetchBucket(id: string) {
  const { default: pack } = await loaders[id]();
  Object.assign(locales.fr, pack.fr);
  Object.assign(locales.en, pack.en);
  for (const full of pack.templates) {
    const stub = templates.find((t) => t.id === full.id) as Record<string, unknown> | undefined;
    if (stub) for (const k of PAYLOAD_KEYS) if (k in full) stub[k] = full[k];
  }
  loaded.add(id);
  for (const fn of listeners) fn(pack.templates.map((t) => String(t.id)));
}

/** Télécharge ces paquets (une seule fois, même demandés ensemble) ; en cas d'échec, l'erreur reste affichée jusqu'au prochain essai. */
export async function ensureBuckets(ids: string[]): Promise<void> {
  const todo = ids.filter((id) => id in loaders && !loaded.has(id));
  if (!todo.length) return;
  packStatus.loading++;
  packStatus.error = false;
  try {
    await Promise.all(
      todo.map((id) => {
        let run = inflight.get(id);
        if (!run) {
          run = fetchBucket(id).finally(() => inflight.delete(id));
          inflight.set(id, run);
        }
        return run;
      })
    );
    packStatus.error = false;
    packStatus.failures = 0;
  } catch (e) {
    packStatus.error = true;
    packStatus.failures++;
    throw e;
  } finally {
    packStatus.loading--;
  }
}

export const ensureTemplates = (templateIds: string[]) => ensureBuckets(bucketsFor(templateIds));
export const ensureGrade = (grade: string, subjects?: string[]) => ensureBuckets(bucketsOfGrade(grade, subjects));
/** Tout le contenu : espace parents (liste des questions), tests. */
export const ensureAll = () => ensureBuckets(Object.keys(loaders));
