import type { Child } from './db';

/** Images au choix : l'enfant (ou un parent) en prend une, sans mot de passe ni lecture. */
export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐬', '🦖', '🚀', '⚽', '🌈'];

export const avatarOf = (child: Pick<Child, 'avatar' | 'gender'>) => child.avatar ?? (child.gender === 'girl' ? '👧' : '👦');
