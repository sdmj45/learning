import { expect, it } from 'vitest';
import { LOGO_URL, renderEmail } from '../src/server/emailLayout';
import { inviteMail } from '../src/server/inviteMail';

it('gabarit : logo https, échappement HTML, code et bouton mis en évidence, liens cliquables', () => {
  const html = renderEmail('Bonjour <b>&\n\nVotre code : AB12-CD34\nhttps://learn.couyaya.com.\n\nécrivez à contact@couyaya.com', { highlight: 'AB12-CD34', cta: { label: 'Ouvrir', url: 'https://learn.couyaya.com' } });
  expect(html).toContain(`src="${LOGO_URL}"`);
  expect(LOGO_URL.startsWith('https://')).toBe(true);
  expect(html).toContain('Bonjour &lt;b&gt;&amp;');
  expect(html).not.toContain('<b>&');
  expect(html).toMatch(/<span[^>]*>AB12-CD34<\/span>/);
  expect(html).toContain('<a href="https://learn.couyaya.com"');
  expect(html).toContain('href="mailto:contact@couyaya.com"');
  expect(html).toContain('>Ouvrir</a>');
});

it('gabarit : les invitations fr/en/zh se rendent sans balise cassée', () => {
  for (const lang of ['fr', 'en', 'zh'] as const) {
    const m = inviteMail('AB12-CD34', lang, ['learn', 'code']);
    const html = renderEmail(m.text, { highlight: 'AB12-CD34' });
    expect(html).toContain('AB12-CD34');
    expect((html.match(/<table/g) ?? []).length).toBe((html.match(/<\/table>/g) ?? []).length);
  }
});
