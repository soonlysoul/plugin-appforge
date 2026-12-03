# plugin-appforge

AppForge, un plugin pour [Claude Code](https://code.claude.com) : créer une application web ou mobile **sans être développeur**. Claude pose les questions, montre les écrans avant de construire, découpe le travail, construit par petits morceaux vérifiés un par un, et explique le résultat en langage simple. Tout se passe en français.

## Ce que fait le plugin

1. **Comprendre le besoin** — `/plugin-appforge:creer` mène une interview (une question à la fois) et écrit le cahier des charges.
2. **Montrer avant de construire** — `/plugin-appforge:maquette` produit des écrans cliquables à corriger ensemble.
3. **Planifier** — `/plugin-appforge:planifier` découpe en étapes à essayer et en « tranches » vérifiables, règle les autorisations, et fait valider le plan. C'est la dernière grande décision demandée.
4. **Construire** — `/plugin-appforge:construire` (dans la conversation) ou `/plugin-appforge:pilote demarrer` (en arrière-plan, même en ton absence). Chaque tranche est écrite par un agent développeur, puis jugée par un agent évaluateur qui essaie réellement l'application. Une tranche n'est « faite » que si c'est prouvé.
5. **Essayer** — à chaque étape, tu essaies l'application et tu donnes ton verdict.
6. **Comprendre et changer** — `/plugin-appforge:graphe` (carte de l'application), `/plugin-appforge:expliquer`, `/plugin-appforge:modifier`, `/plugin-appforge:annuler`.

## Installation

Le plugin est distribué par la marketplace `soon`. Dans un terminal :

```bash
claude plugin marketplace add soonlysoul/claude-plugins
claude plugin install plugin-appforge@soon --scope user
```

Ou, dans une session Claude Code :

```
/plugin marketplace add soonlysoul/claude-plugins
/plugin install plugin-appforge@soon
```

Sans clé SSH GitHub sur l'ordinateur, exporte d'abord `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.

Pour essayer depuis une copie du dépôt, sans installer :

```bash
claude --plugin-dir /chemin/vers/plugin-appforge
```

Puis, dans un dossier vide : `/plugin-appforge:verifier-environnement`, et `/plugin-appforge:creer`.

### Ce qu'il faut sur l'ordinateur

- Claude Code avec un abonnement Claude (Pro ou Max). Le plugin n'utilise jamais de clé API ni de crédits payants à ton insu.
- Node.js 22 ou plus récent, et git.
- Conseillé sous Linux : `bubblewrap` et `socat` (le « bac à sable » qui enferme les commandes dans le dossier du projet). Sous macOS, il est intégré.
- Pour une application mobile : l'application Expo Go sur le téléphone.

`/plugin-appforge:verifier-environnement` contrôle tout cela et dit quoi installer. Il n'installe rien lui-même.

## Les commandes

| Commande | À quoi elle sert |
|---|---|
| `/plugin-appforge:creer` | Démarrer : l'interview qui précise l'application voulue. |
| `/plugin-appforge:maquette` | Voir et corriger les écrans avant de construire. |
| `/plugin-appforge:planifier` | Découper le travail, régler les autorisations, valider le plan. |
| `/plugin-appforge:construire` | Construire dans la conversation jusqu'à la prochaine étape à essayer. |
| `/plugin-appforge:pilote` | Construire en arrière-plan (`demarrer`, `arreter`, `journal`, `telegram`). |
| `/plugin-appforge:reprendre` | Reprendre après une interruption. |
| `/plugin-appforge:statut` | Savoir où en est le projet. |
| `/plugin-appforge:modifier` | Demander un changement ou une nouveauté. |
| `/plugin-appforge:annuler` | Revenir à la dernière étape validée. |
| `/plugin-appforge:expliquer` | Poser une question sur le fonctionnement de l'application. |
| `/plugin-appforge:graphe` | Mettre à jour la carte et les documents d'explication. |
| `/plugin-appforge:verifier-environnement` | Vérifier l'ordinateur. |
| `/plugin-appforge:publier` | Mettre en ligne (optionnel, guidé). |
| `/plugin-appforge:importer` | Adopter un projet existant. |
| `/plugin-appforge:aide` | Afficher l'aide. |

## Ce qui rend la construction fiable

- **Tout l'état est dans des fichiers** (`projet/` dans le dossier de l'application) : rien ne dépend de la mémoire d'une conversation. Après une coupure, une limite d'usage ou un changement de conversation, `/plugin-appforge:reprendre` retrouve tout.
- **Un plan verrouillé** : une fois validé, il ne peut plus être modifié en douce ; un changement passe par `/plugin-appforge:modifier`.
- **Celui qui construit ne se note pas lui-même** : un évaluateur séparé essaie l'application, compare à la maquette, et vérifie que les tests vérifient vraiment quelque chose (il introduit de petites erreurs volontaires : si les tests ne les voient pas, la tranche est refusée).
- **Trois essais, puis on bloque** : une tranche qui résiste n'est jamais « presque » validée ; elle est mise de côté, expliquée, et le reste continue.
- **Des garde-fous automatiques** : la liste des tranches, les rapports d'évaluation et le fichier de secrets ne peuvent pas être modifiés directement ; publier, payer ou créer un compte reste toujours une décision de la personne.
- **Des arrêts choisis** : la construction ne s'interrompt qu'aux étapes à essayer, aux vrais blocages et aux limites d'usage. Les petits choix sont faits, notés dans `projet/QUESTIONS.md`, et présentés à l'étape suivante.

## Le pilote automatique

`/plugin-appforge:pilote demarrer` construit en arrière-plan, une session neuve par tranche. Il s'arrête à la prochaine étape à essayer, à un blocage ou à la fin. Si la limite d'usage de l'abonnement est atteinte, il attend l'heure de retour et reprend seul. Il s'arrête plutôt que de consommer des crédits payants. L'ordinateur doit rester allumé.

Notifications sur téléphone (optionnel) : `/plugin-appforge:pilote telegram` explique comment brancher un bot Telegram. La clé reste dans un fichier de ton ordinateur (`~/.config/appforge/telegram.env`) ; elle n'est jamais demandée dans la conversation.

## Consommation : le bon modèle au bon moment

Chaque session reçoit un modèle et un niveau de réflexion adaptés : léger pour un petit morceau, fort pour un gros morceau, pour le contrôle et après un échec. Trois profils, choisis au moment du plan et modifiables ensuite : `appforge routeur profil econome`, `equilibre` (par défaut) ou `qualite`. `appforge routeur` affiche la table en vigueur.

## Limites connues

- Deux familles d'applications sont prises en charge de bout en bout : web (Next.js + SQLite) et mobile (Expo). `/plugin-appforge:importer` accepte d'autres technologies en mode « accompagné », sans les contrôles d'architecture et de design.
- `npm run verifier`, dans un projet créé par appforge, appelle la commande `appforge` : elle n'existe que dans Claude Code. Lancé à la main dans un terminal ordinaire, ce contrôle échoue sur les étapes « architecture » et « design » ; `npm run dev`, `npm run e2e` et `npm run test` fonctionnent partout.
- Sous Windows, le pilote et le serveur de maquette sont prévus pour WSL.
- La détection des limites d'usage repose sur des messages de Claude Code qui peuvent changer ; en cas de doute, le pilote attend 30 minutes et réessaie.
- La publication dans les magasins d'applications demande des comptes payants au nom de la personne : le plugin guide, il ne le fait pas à sa place.

## Ce qui reste à confirmer en vrai

Ces parties sont couvertes par des tests automatiques ou par simulation, mais pas encore par un essai réel :

- **La construction d'une application mobile (Expo).** L'interview, la maquette et le plan ont été essayés en vrai ; la construction elle-même, pas encore.
- **Une étape complète construite d'une traite par le pilote.** Quatre tranches d'une application web ont été construites et validées en vrai, pas une étape entière.
- **L'attente et la reprise après une vraie limite d'usage.** Elles ont été simulées.
- **Les notifications Telegram avec un vrai bot.** Elles ont été testées avec un faux serveur.
- **`/plugin-appforge:annuler` et `/plugin-appforge:publier`.** Tests automatiques seulement.

Si l'un de ces points se passe mal chez toi, c'est une information précieuse : ouvre un ticket sur le dépôt.

## Pour les curieux et les contributeurs

- `docs/ARCHITECTURE.md` et `docs/DECISIONS.md` : comment le plugin est construit et pourquoi.
- `skills/` (les 15 commandes), `agents/` (analyste, développeur, développeur-renfort, évaluateur, rédacteur), `hooks/`, `scripts/` (outils en Node, sans dépendance), `templates/` (fichiers copiés dans les projets), `references/` (fiches lues à la demande).
- Tests des scripts : `npm test`. Validation du plugin : `claude plugin validate . --strict`. Évaluations : `claude plugin eval .`.

## Licence

MIT — voir `LICENSE`.
