# {{NOM}}

{{Une phrase : ce que fait l'application et pour qui.}}

Ce projet est construit avec le plugin **appforge** pour une personne qui n'est pas développeuse.
Parle-lui en {{langue}} simple, sans jargon ; explique un mot technique la première fois.

## Où est l'état du projet

Tout ce qu'il faut pour reprendre est dans `projet/` : rien d'important ne vit seulement dans la conversation.

| Fichier | Contenu |
|---|---|
| `projet/BRIEF.md`, `projet/PRD.md` | le besoin, les exigences numérotées (E-01…) |
| `projet/PLAN.md`, `projet/phases/` | les jalons, les tranches et leur détail |
| `projet/taches.json` | le statut des tranches — **modifié uniquement par `appforge taches`** |
| `projet/DESIGN.md`, `projet/maquette/` | le design : règles, tokens, maquette validée |
| `projet/decisions/`, `projet/CONVENTIONS.md` | les décisions prises, les règles de code, les pièges déjà rencontrés |
| `projet/PROGRESSION.md`, `QUESTIONS.md`, `BLOCAGES.md` | journal, questions en attente, problèmes non résolus |

Commencer par `appforge etat resume`. La procédure complète d'une tranche : `appforge doc procedure-tranche`.

## Commandes

```bash
{{COMMANDES — recopiées depuis la fiche de la stack}}
```

## Règles

- **Une tranche à la fois**, dans l'ordre donné par `appforge taches suivante`. Ne rien construire qui ne soit pas dans la tranche en cours.
- Une tranche n'est finie que lorsque `appforge taches valider T-NN` réussit : preuve verte + rapport de l'évaluateur. Ne jamais écrire soi-même dans `projet/taches.json` ni dans `projet/evaluations/`.
- **Un test enregistré ne se modifie ni ne se supprime pour « faire passer »**. Si un comportement garanti doit changer, le dire en clair à l'utilisateur d'abord.
- Code rangé par fonctionnalité dans `src/features/<nom>/` ; une fonctionnalité n'en importe une autre que par son `index.ts` ; `src/shared/` n'importe aucune fonctionnalité. Vérifié par `npm run architecture`.
- Design : uniquement les tokens de `projet/maquette/tokens.css`, aucune couleur en dur. Vérifié par `appforge design verifier`.
- Secrets : uniquement dans `.env`, rempli par l'utilisateur. Ne jamais lire `.env`, ne jamais écrire une clé dans le code, dans git ou dans la conversation. Tant qu'une clé manque, le service est simulé.
- Rien n'est installé hors de ce dossier ; aucune dépense, aucun compte créé, aucune publication (`git push`, mise en ligne) sans accord explicite.
- Décision prise seul sur un point non critique : la noter dans `projet/QUESTIONS.md` (« À valider ») et continuer.
