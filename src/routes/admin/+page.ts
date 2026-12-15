import { loadParentLang } from '$lib/i18n';

export const load = async () => {
  await loadParentLang();
};
