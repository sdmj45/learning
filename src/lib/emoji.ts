/** Icônes 3D Fluent (Microsoft, licence MIT) présentes dans static/fluent/, nommées par code Unicode. */
export const ICONS = new Set(['1f308', '1f30b', '1f30d', '1f319', '1f31e', '1f31f', '1f333', '1f338', '1f349', '1f34e', '1f353', '1f381', '1f386', '1f388', '1f389', '1f3a4', '1f3af', '1f3b5', '1f3b8', '1f3c5', '1f3c6', '1f3f0', '1f419', '1f41d', '1f422', '1f423', '1f427', '1f42c', '1f42f', '1f433', '1f438', '1f43c', '1f43e', '1f440', '1f449', '1f451', '1f464', '1f466', '1f467', '1f48e', '1f496', '1f4a1', '1f4aa', '1f4ac', '1f4d0', '1f4d2', '1f4d6', '1f4f2', '1f501', '1f507', '1f50a', '1f512', '1f52c', '1f5fa', '1f680', '1f6aa', '1f6f8', '1f916', '1f973', '1f981', '1f984', '1f989', '1f98a', '1f98b', '1f996', '1f9ed', '23f0', '23f3', '2601', '2696', '26bd', '2705', '2728', '2b50']);

export interface Piece {
  text: string;
  icon?: string;
}

/** Découpe un texte : les emoji qui ont une icône 3D sont isolés, le reste est rendu tel quel. */
/** Icônes d'argile des exercices de grande section (static/gs) : code Unicode → nom du fichier. */
export const GS: Record<string, string> = {
  '1f431': 'cat',
  '1f436': 'dog',
  '1f430': 'rabbit',
  '1f438': 'frog',
  '1f422': 'turtle',
  '1f418': 'elephant',
  '1f41c': 'ant',
  '1f426': 'bird',
  '1f425': 'chick',
  '1f404': 'cow',
  '1f437': 'pig',
  '1f414': 'hen',
  '1f43b': 'bear',
  '1f992': 'giraffe',
  '1f98b': 'butterfly',
  '1f42c': 'dolphin',
  '1f423': 'hatching-chick',
  '1f34c': 'banana',
  '1f353': 'strawberry',
  '1f34a': 'orange',
  '1f955': 'carrot',
  '1f966': 'broccoli',
  '1f33d': 'corn',
  '1f366': 'ice-cream-cone',
  '1f956': 'baguette',
  '1f373': 'frying-pan',
  '1f534': 'circle-red',
  '1f7e6': 'square-blue',
  '1f7e7': 'square-orange',
  '1f53a': 'triangle-red',
  '1f3b2': 'dice',
  '1f6aa': 'door',
  '1f550': 'clock',
  '1f3a9': 'top-hat',
  '2602': 'umbrella',
  '1f327': 'rain-cloud',
  '2600': 'sun',
  '2744': 'snowflake',
  '1f30a': 'waves',
  '1f324': 'sky',
  '1f331': 'sprout',
  '1f333': 'tree',
  '1f33b': 'sunflower',
  '1f342': 'autumn-leaf',
  '1f441': 'eye',
  '1f442': 'ear',
  '1f443': 'nose',
  '1f445': 'tongue',
  '270b': 'hand',
  '2b06': 'arrow-up',
  '2b07': 'arrow-down',
  '2b05': 'arrow-left',
  '27a1': 'arrow-right',
  '1f692': 'fire-truck',
  '2709': 'letter',
  '1f9b7': 'tooth',
  '1f600': 'face-happy',
  '1f622': 'face-sad',
  '1f620': 'face-angry',
  '1f628': 'face-scared',
  '1f634': 'face-sleepy',
  '1f632': 'face-surprised'
};

export function pieces(value: string): Piece[] {
  const out: Piece[] = [];
  let plain = '';
  for (const part of value.split(/(\p{Extended_Pictographic}️?)/u)) {
    const code = part.codePointAt(0)?.toString(16) ?? '';
    if ((ICONS.has(code) || code in CLAY || code in GS) && part.replace('️', '') === String.fromCodePoint(parseInt(code, 16))) {
      if (plain) out.push({ text: plain });
      plain = '';
      out.push({ text: part, icon: code });
    } else plain += part;
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** Icônes d'argile 3D (static/clay) qui remplacent l'emoji correspondant. */
export const CLAY: Record<string, string> = {
  '2b50': 'icon-star', '1f3c6': 'icon-trophy', '1f381': 'icon-gift', '1f512': 'icon-lock', '1f3c5': 'icon-medal',
  // objets des exercices pour les tout-petits
  '1f34e': 'obj-apple', '1f41f': 'obj-fish', '1f388': 'obj-balloon', '1f697': 'obj-car', '26bd': 'obj-ball', '1f338': 'obj-flower'
};
