// Les paquets de questions sont téléchargés à la demande dans l'application ; les tests les chargent tous avant de commencer.
import { ensureAll } from '../src/lib/content/packs.svelte';

await ensureAll();
