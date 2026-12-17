/** Gabarit HTML des courriels Couyaya : tableaux + styles en ligne (Gmail, Outlook, mobile). Le texte brut reste fourni en alternative.
 *  Le logo est le fichier du site (static/couyaya-logo.png), servi en https : ne pas le remplacer. */
export const LOGO_URL = 'https://learn.couyaya.com/couyaya-logo.png';
const NAVY = '#17306b';
const YELLOW = '#ffc21a';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface EmailOptions {
  /** Texte à mettre en évidence (code d'invitation, code de connexion). */
  highlight?: string;
  /** Bouton d'action. */
  cta?: { label: string; url: string };
}

/** Une ligne de texte brut → HTML : liens et adresses cliquables, code mis en évidence. */
function inline(line: string, highlight?: string): string {
  let out = esc(line).replace(/(https?:\/\/[^\s<]+?)([.,;:!?)]*)(?=\s|$)/g, (_m, url: string, tail: string) => `<a href="${url}" style="color:${NAVY};text-decoration:underline">${url}</a>${tail}`);
  out = out.replace(/(^|[\s(])([\w.+-]+@[\w-]+\.[\w.-]+[\w-])/g, (_m, pre: string, mail: string) => `${pre}<a href="mailto:${mail}" style="color:${NAVY};text-decoration:underline">${mail}</a>`);
  if (highlight) {
    const h = esc(highlight);
    out = out.split(h).join(`<span style="display:inline-block;background:#fff6d6;border:2px dashed ${YELLOW};border-radius:8px;padding:4px 12px;font:700 20px/1.3 'SFMono-Regular',Consolas,Menlo,monospace;letter-spacing:2px;color:${NAVY}">${h}</span>`);
  }
  return out;
}

export function renderEmail(text: string, opts: EmailOptions = {}): string {
  const paragraphs = text.trim().split(/\n{2,}/);
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;font:16px/1.6 ${FONT};color:#2b3550">${p.split('\n').map((l) => inline(l, opts.highlight)).join('<br>')}</p>`)
    .join('');
  const button = opts.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr><td align="center" bgcolor="${NAVY}" style="border-radius:999px"><a href="${esc(opts.cta.url)}" style="display:inline-block;padding:14px 30px;font:700 16px/1 ${FONT};color:#ffffff;text-decoration:none;border-radius:999px">${esc(opts.cta.label)}</a></td></tr></table>`
    : '';
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Couyaya</title></head>
<body style="margin:0;padding:0;background:#eef3fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef3fa"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#fdfdfd;border-radius:20px;overflow:hidden;box-shadow:0 2px 12px rgba(23,48,107,.10)">
<tr><td align="center" bgcolor="#fdfdfd" style="padding:28px 24px 18px;background:#fdfdfd"><a href="https://learn.couyaya.com" style="text-decoration:none"><img src="${LOGO_URL}" width="150" height="100" alt="Couyaya" style="display:block;border:0;width:150px;height:auto"></a></td></tr>
<tr><td height="6" bgcolor="${YELLOW}" style="height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:28px 32px 12px">${body}${button}</td></tr>
<tr><td style="padding:0 32px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e3e9f3;padding-top:16px;font:12px/1.6 ${FONT};color:#7a869f;text-align:center">Couyaya · apprendre en jouant<br><a href="https://learn.couyaya.com" style="color:#7a869f">learn.couyaya.com</a> · <a href="mailto:contact@couyaya.com" style="color:#7a869f">contact@couyaya.com</a></td></tr></table></td></tr>
</table>
</td></tr></table>
</body></html>`;
}
