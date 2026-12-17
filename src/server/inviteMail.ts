/** Courriel d'invitation au test privé (fr par défaut, en et zh sur demande). Fonction pure : testée, et réutilisée pour l'aperçu et le mailto. */
export type InviteLang = 'fr' | 'en' | 'zh';
export const SITE = 'https://learn.couyaya.com';
export const CONTACT = 'contact@couyaya.com';

export const normLang = (l: unknown): InviteLang => (l === 'en' || l === 'zh' ? l : 'fr');

export const CODE_SITE = 'https://learn.couyaya.com/code';

/** products : produits ouverts par le code (par défaut Couyaya Learn seul, comme avant). Un code « code » seul reçoit un message sur le Code de la route. */
export function inviteMail(code: string, lang: InviteLang, products: string[] = ['learn']): { subject: string; text: string } {
  if (products.length === 1 && products[0] === 'code') return codeMail(code, lang);
  const mail = learnMail(code, lang);
  if (!products.includes('code')) return mail;
  const extra = { fr: `\n\nCe code ouvre aussi l'entraînement au Code de la route : ${CODE_SITE}`, en: `\n\nThis code also opens the Highway Code practice (France): ${CODE_SITE}`, zh: `\n\n此邀请码同时可使用法国交规练习：${CODE_SITE}` }[lang];
  return { ...mail, text: mail.text.replace(`\n${CONTACT}`, `${extra}\n${CONTACT}`) };
}

function codeMail(code: string, lang: InviteLang): { subject: string; text: string } {
  if (lang === 'en')
    return { subject: 'Your invitation code for Couyaya Highway Code practice', text: `Hello,\n\nHere is your invitation code for Couyaya's French Highway Code practice (private testing): ${code}\n\nOpen ${CODE_SITE}, tap "J'ai un code d'invitation" and enter the code. The questions are being reviewed and your feedback is welcome: just reply to this e-mail.\n\nBest regards,\nThe Couyaya team\n${CONTACT}` };
  if (lang === 'zh')
    return { subject: '您的 Couyaya 交规练习邀请码', text: `您好，\n\n这是 Couyaya 法国交规练习（内测）的邀请码：${code}\n\n请打开 ${CODE_SITE}，点击“J'ai un code d'invitation”并输入邀请码。题目仍在审核中，欢迎直接回复此邮件反馈。\n\n此致\nCouyaya 团队\n${CONTACT}` };
  return { subject: "Votre code d'invitation Couyaya pour le Code de la route", text: `Bonjour,\n\nVoici votre code d'invitation pour l'entraînement au Code de la route de Couyaya (test privé) : ${code}\n\nOuvrez ${CODE_SITE}, touchez « J'ai un code d'invitation » et saisissez le code. Les questions sont en cours de relecture : vos retours sont les bienvenus, répondez simplement à ce message.\n\nBien cordialement,\nL'équipe Couyaya\n${CONTACT}` };
}

function learnMail(code: string, lang: InviteLang): { subject: string; text: string } {
  if (lang === 'en')
    return {
      subject: 'Your Couyaya invitation code',
      text: `Hello,

Thank you for your interest in Couyaya, the free app that helps children revise the school curriculum while playing (no ads).

Your invitation code: ${code}

How to start:
1. Open ${SITE}
2. Tap "Se connecter" and enter your e-mail address and the code above (keep it: it is also how you sign back in).
3. Create a profile for each child and let them play.

Couyaya is in private testing: some features may still change, and your feedback is very welcome (use the feedback button in the parents' area, or reply to this e-mail).

The children's progress stays on your own device.

Best regards,
The Couyaya team
${CONTACT}`
    };
  if (lang === 'zh')
    return {
      subject: '您的 Couyaya 邀请码',
      text: `您好，

感谢您关注 Couyaya。这是一款免费、无广告的应用，让孩子边玩边复习学校课程。

您的邀请码：${code}

使用步骤：
1. 打开 ${SITE}
2. 点击“Se connecter”（登录），输入您的邮箱和上面的邀请码（请保存好，以后登录也用它）。
3. 为每个孩子建立档案，就可以开始玩了。

目前处于内测阶段，部分功能可能还会调整，非常欢迎您的反馈（家长区有反馈按钮，也可直接回复此邮件）。

孩子的学习进度只保存在您自己的设备上。

此致
Couyaya 团队
${CONTACT}`
    };
  return {
    subject: "Votre code d'invitation Couyaya",
    text: `Bonjour,

Merci de votre intérêt pour Couyaya, l'application gratuite et sans publicité pour que les enfants révisent le programme de l'école en jouant.

Votre code d'invitation : ${code}

Pour commencer :
1. Ouvrez ${SITE}
2. Touchez « Se connecter » et saisissez votre adresse e-mail et le code ci-dessus (gardez-le : il vous sert aussi à vous reconnecter).
3. Créez un profil par enfant et laissez-les jouer.

Couyaya est en test privé : certaines fonctions peuvent encore évoluer, et vos retours sont les bienvenus (bouton « Avis » dans l'espace parents, ou répondez simplement à ce message).

La progression des enfants reste sur votre appareil.

Bien cordialement,
L'équipe Couyaya
${CONTACT}`
  };
}

export const mailtoLink = (to: string, subject: string, text: string) => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

/** Réponse de refus (pas de place pour le moment), dans la langue choisie. */
export function declineMail(lang: InviteLang): { subject: string; text: string } {
  if (lang === 'en')
    return { subject: 'Your Couyaya invitation request', text: `Hello,\n\nThank you for your interest in Couyaya. Private testing is full for now, so we cannot send you a code yet. We will write to you as soon as places open up.\n\nBest regards,\nThe Couyaya team\n${CONTACT}` };
  if (lang === 'zh')
    return { subject: '关于您的 Couyaya 邀请码申请', text: `您好，\n\n感谢您关注 Couyaya。内测名额目前已满，暂时无法发送邀请码。有名额时我们会第一时间联系您。\n\n此致\nCouyaya 团队\n${CONTACT}` };
  return { subject: "Votre demande de code d'invitation Couyaya", text: `Bonjour,\n\nMerci de votre intérêt pour Couyaya. Le test privé est complet pour le moment, nous ne pouvons pas encore vous envoyer de code. Nous vous écrirons dès que des places se libèrent.\n\nBien cordialement,\nL'équipe Couyaya\n${CONTACT}` };
}
