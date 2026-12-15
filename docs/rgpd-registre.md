# Registre des traitements (RGPD art. 30) — brouillon

> Brouillon technique à faire relire. Avant toute activité payante : identité réelle de l'éditeur, adresse, SIRET (voir `docs/publication.md`).

Responsable : Couyaya — contact@couyaya.com (éditeur non professionnel pendant l'accès sur invitation).

| # | Traitement | Finalité | Données | Base légale | Durée | Destinataires / lieu |
|---|---|---|---|---|---|---|
| 1 | Compte parent | Accès sur invitation, connexion | e-mail, date de création, code d'invitation utilisé, drapeaux IA/désactivé | Intérêt légitime (sécuriser l'accès) / exécution du service | Jusqu'à suppression du compte | Cloudflare (D1, Pages) |
| 2 | Sessions et codes de connexion | Authentification | hachage du jeton, hachage du code, tentatives | Idem | Session 30 jours ; codes 10 min (purgés à la suppression du compte) | Cloudflare |
| 3 | Usage de l'IA | Limite quotidienne par compte | identifiant interne, jour, compteur | Intérêt légitime (maîtrise des coûts) | Jusqu'à suppression du compte | Cloudflare |
| 4 | Diagnostic IA d'un devoir | Proposer des notions à travailler | image recadrée et masquée (aucun nom/identifiant/historique) | **Consentement** du parent (case à cocher avant chaque usage possible) | Non conservée par Couyaya ; transmise à Google Gemini le temps de l'analyse | Google (Gemini API) via le serveur Couyaya |
| 5 | Données des enfants (profils, progrès, erreurs) | Fonctionnement de l'application | prénom/pseudo, avatar, progrès | Exécution du service ; consentement du parent pour l'enfant | Sur l'appareil ; ne quittent l'appareil que via les traitements 8 et 9, activés volontairement | Aucun par défaut |
| 6 | Messages de contact | Répondre | e-mail, message | Intérêt légitime | Le temps nécessaire | Messagerie de l'éditeur (Resend pour l'envoi) |
| 7 | Avis des testeurs | Améliorer l'application | note, message, capture réduite facultative, e-mail du compte si connecté | Consentement (envoi volontaire) | Jusqu'à suppression par l'administrateur ; dissocié du compte à sa suppression | Cloudflare (D1) |
| 8 | Sauvegarde en ligne | Restaurer sur un autre appareil | blob chiffré côté appareil (illisible par l'éditeur) | Consentement (activation volontaire) | Jusqu'à suppression par le parent ou du compte | Cloudflare (D1) |
| 9 | Rapport hebdomadaire | E-mail de suivi aux parents | prénoms saisis, totaux de la semaine, matières fortes/faibles, e-mail | Consentement (case à cocher, désabonnement en un clic) | Résumé effacé au désabonnement ; supprimé avec le compte | Cloudflare (D1), Resend |
| 10 | Mesure d'audience | Compter les visites des pages publiques | pages vues, pays, navigateur (agrégés, sans cookie) | Intérêt légitime (mesure sans traçage) | Selon Cloudflare | Cloudflare Web Analytics |

## Droits et exercice
- Accès / effacement : suppression en libre-service (page Parent → « Supprimer mon compte » ; efface compte, sessions, codes, compteurs IA). Les administrateurs sont retirés manuellement (`ADMIN_EMAILS`).
- Données enfants : effaçables depuis l'appareil (vider les données du site).
- Rectification, opposition, portabilité : par e-mail à contact@couyaya.com.
- Réclamation : CNIL.

## Points à valider
- Mention d'information AI/Gemini côté Google (conditions de l'offre gratuite vs payante : données possiblement utilisées pour l'amélioration en offre gratuite → passer en offre payante avant ouverture publique).
- Journaux techniques de Cloudflare (durée côté hébergeur).
- Mineurs : le compte est celui du parent, jamais de l'enfant.
