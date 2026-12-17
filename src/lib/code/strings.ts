import type { Lang } from './engine';

type S = Record<Lang, string>;
const s = (fr: string, en: string, zh: string): S => ({ fr, en, zh });
export const STR = {
  title: s('Code de la route', 'Highway Code practice', '法国交规（Code de la route）练习'),
  beta: s('Version de test privée : les questions sont encore en cours de relecture.', 'Private test version: questions are still being reviewed.', '内测版本：题目仍在审核中。'),
  gateTitle: s('Accès sur invitation', 'Invitation only', '仅限受邀用户'),
  gateText: s("Cette formation est en test privé. Saisissez votre code d'invitation pour entrer.", 'This course is in private testing. Enter your invitation code to continue.', '本练习正在内测。请输入邀请码进入。'),
  gateGo: s('Entrer', 'Enter', '进入'),
  gateWrong: s("Ce code n'est pas valide.", 'This code is not valid.', '邀请码无效。'),
  gateWrongProduct: s("Ce code ouvre une autre partie de Couyaya, pas le Code de la route.", 'This code opens another part of Couyaya, not the Highway Code.', '此邀请码属于 Couyaya 的其他部分，不能用于交规练习。'),
  noAccess: s("Ce compte n'a pas accès au Code de la route.", 'This account does not have access to Highway Code practice.', '此账号没有交规练习的使用权限。'),
  gateAsk: s("Demander un code d'invitation", 'Request an invitation code', '申请邀请码'),
  code: s("Code d'invitation", 'Invitation code', '邀请码'),
  themes: s('Séries thématiques', 'Topic practice', '分类练习'),
  exam: s('Examen blanc', 'Mock exam', '模拟考试'),
  examText: s('{n} questions, il faut {p} bonnes réponses pour réussir.', '{n} questions, {p} correct answers needed to pass.', '共 {n} 题，答对 {p} 题及格。'),
  startExam: s("Passer l'examen blanc", 'Start the mock exam', '开始模拟考试'),
  soon: s('Bientôt', 'Coming soon', '即将推出'),
  questions: s('{n} questions', '{n} questions', '{n} 道题'),
  progress: s('{r} justes sur {d} vues', '{r} correct out of {d} seen', '已做 {d} 题，答对 {r} 题'),
  start: s('Commencer', 'Start', '开始'),
  history: s('Derniers examens', 'Recent exams', '最近的考试'),
  question: s('Question {i} sur {n}', 'Question {i} of {n}', '第 {i} 题，共 {n} 题'),
  multi: s('Plusieurs réponses possibles : cochez toutes les bonnes.', 'Several answers may be correct: tick every correct one.', '可能有多个正确答案：请选出所有正确的。'),
  listen: s('Écouter la question', 'Listen to the question', '听题（法语）'),
  voiceSettings: s('Lecture à voix haute (en français, comme à l’examen)', 'Read aloud (in French, as in the real exam)', '语音读题（法语，与正式考试一致）'),
  autoExam: s('Lire automatiquement en examen blanc', 'Read automatically in mock exams', '模拟考试自动读题'),
  autoPractice: s("Lire automatiquement à l'entraînement", 'Read automatically in practice', '练习时自动读题'),
  validate: s('Valider', 'Check', '确认'),
  next: s('Suivante', 'Next', '下一题'),
  finish: s("Terminer l'examen", 'Finish the exam', '结束考试'),
  right: s('Bonne réponse !', 'Correct!', '回答正确！'),
  wrong: s('Réponse incorrecte.', 'Incorrect.', '回答错误。'),
  correctWas: s('Bonne(s) réponse(s) :', 'Correct answer(s):', '正确答案：'),
  why: s('Explication', 'Explanation', '讲解'),
  result: s('Résultat', 'Result', '成绩'),
  score: s('{s} / {n}', '{s} / {n}', '{s} / {n}'),
  passed: s('Réussi ! (seuil : {p})', 'Passed! (pass mark: {p})', '通过！（及格线：{p}）'),
  failed: s('Échec (seuil : {p})', 'Not passed (pass mark: {p})', '未通过（及格线：{p}）'),
  review: s('Vos erreurs', 'Your mistakes', '你的错题'),
  yourAnswer: s('Votre réponse :', 'Your answer:', '你的答案：'),
  none: s('(aucune)', '(none)', '（未作答）'),
  home: s('Accueil', 'Home', '返回首页'),
  noImage: s('Image à venir', 'Image to come', '图片待补'),
  disclaimer: s("Couyaya n'est pas un organisme officiel. Questions originales : elles ne reprennent ni l'examen officiel ni une banque commerciale.", 'Couyaya is not an official body. Questions are original: they are not taken from the official exam or any commercial bank.', 'Couyaya 不是官方机构。题目均为原创，不取自官方考试或商业题库。'),
  quit: s('Quitter', 'Quit', '退出'),
  retry: s('Recommencer', 'Try again', '再来一次')
} satisfies Record<string, S>;

export type Key = keyof typeof STR;
export const text = (lang: Lang, key: Key, vars: Record<string, string | number> = {}) =>
  STR[key][lang].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
