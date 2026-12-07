# Architecture du plugin `appforge`

Version visée : 0.2.0 (la passation, §8, s'ajoute à la 0.1.0). S'appuie sur `docs/recherche.md` (faits vérifiés) et `docs/DECISIONS.md` (raisons).

## 1. Idée générale

Trois principes tiennent tout le reste :

1. **L'état est dans des fichiers**, jamais seulement dans la conversation. N'importe quelle session neuve peut reprendre.
2. **Un contexte neuf par tranche** (voir D-12) : en pilote automatique, une session `claude -p` par tranche ; en interactif, un sous-agent développeur par tranche.
3. **Une tranche n'est « validée » que par preuve** : tests verts + rapport d'un évaluateur séparé. Le statut ne se change que par un script qui vérifie cette preuve.

## 2. Parcours utilisateur

```mermaid
flowchart TD
    A["/plugin-appforge:creer<br/>Interview"] --> B["BRIEF + PRD + DECISIONS<br/>validés"]
    B --> C["/plugin-appforge:maquette<br/>écran par écran"]
    C -->|retours| C
    C --> D["/plugin-appforge:planifier<br/>jalons, tranches, permissions"]
    D --> E{"Vérification<br/>de cohérence"}
    E -->|manque| D
    E -->|ok| F["Construction autonome<br/>/plugin-appforge:construire ou /plugin-appforge:pilote"]
    F --> G{"Fin de tranche"}
    G -->|tranche suivante| F
    G -->|3 échecs| H["BLOCAGES.md<br/>tranche indépendante ?"]
    H -->|oui| F
    H -->|non| S["Arrêt + message"]
    G -->|limite d'usage| W["Attente puis reprise"]
    W --> F
    G -->|jalon atteint| J["Démonstration<br/>captures, graphe, questions"]
    J -->|retours| M["/plugin-appforge:modifier"]
    M --> F
    J -->|jalon suivant| F
    J -->|terminé| P["/plugin-appforge:publier<br/>optionnel"]
```

Dernière grande question posée à l'utilisateur : la validation du plan. Ensuite Claude ne s'arrête qu'aux jalons, aux blocages réels et aux limites d'usage.

Depuis la version 0.2.0, les étapes s'enchaînent sans commande à taper, et la session change d'elle-même aux moments sûrs : voir §8 « Passation ».

## 3. Composants

### 3.1 Skills (= commandes)

Tous sous `skills/<nom>/SKILL.md`, courts (objectif : moins de 150 lignes), le détail dans `skills/<nom>/references/` ou dans `references/` commun.

| Commande | Rôle | Se déclenche seule ? |
|---|---|---|
| `/plugin-appforge:creer` | Interview de départ, reprise si interrompue. Produit BRIEF, PRD, DECISIONS. | oui (« je veux créer une app ») |
| `/plugin-appforge:maquette` | Maquette HTML cliquable + design tokens, vérifiée par captures, présentée écran par écran. | non |
| `/plugin-appforge:planifier` | Jalons, tranches, `taches.json`, vérification de cohérence, permissions du projet expliquées et acceptées. | non |
| `/plugin-appforge:construire` | Boucle autonome dans la session en cours (jusqu'au prochain jalon). | non |
| `/plugin-appforge:pilote` | `demarrer`, `arreter`, `journal`, `telegram` : pilote automatique en arrière-plan. | non |
| `/plugin-appforge:reprendre` | Lit l'état et repart de la bonne étape, quelle qu'elle soit. | oui (« on reprend ») |
| `/plugin-appforge:modifier` | Changement : voie rapide ou parcours complet selon la taille. | oui |
| `/plugin-appforge:annuler` | Retour au dernier jalon, après avoir expliqué ce qui sera perdu. | non |
| `/plugin-appforge:expliquer` | Répond à une question sur l'app en langage simple. | oui |
| `/plugin-appforge:graphe` | Régénère le graphe et `docs/comprendre/`. | non |
| `/plugin-appforge:statut` | Où en est le projet, en 5 lignes. | oui |
| `/plugin-appforge:verifier-environnement` | Contrôle Node, git, navigateurs, bac à sable, Android… et dit quoi installer. | non |
| `/plugin-appforge:publier` | Mise en ligne guidée (optionnelle). | non |
| `/plugin-appforge:importer` | Analyse un projet existant et crée les fichiers du plugin. | non |
| `/plugin-appforge:aide` | Liste des commandes et prochaine action conseillée. | non |

« Non » = `disable-model-invocation: true` : les commandes qui lancent un long travail ou une action sensible ne partent que sur demande explicite.

### 3.2 Sous-agents (`agents/`)

| Agent | Quand | Droits | Pourquoi séparé |
|---|---|---|---|
| `developpeur` | Une tranche, en mode interactif | lecture, écriture, terminal | contexte neuf par tranche, garde la session principale légère |
| `developpeur-renfort` | Troisième essai d'une tranche | idem, effort élevé, meilleur modèle si autorisé | escalade après échec (D-31) |
| `evaluateur` | Après chaque tranche, toujours | lecture + terminal (navigateur), **pas d'écriture dans le code** | regard indépendant : il n'a pas vu le raisonnement du développeur |
| `redacteur` | À chaque jalon | écriture limitée à `docs/comprendre/` et aux textes du graphe | gros volume de lecture, hors du contexte principal |
| `analyste` | `modifier`, `importer` | lecture seule | analyse d'impact sans encombrer la session |

En pilote automatique, la session `claude -p` joue elle-même le développeur (pas de sous-agent développeur) et appelle l'évaluateur. La procédure de tranche est écrite une seule fois, dans `references/procedure-tranche.md`, lue par les deux.

### 3.3 Hooks (`hooks/hooks.json`)

Tous sortent immédiatement et sans rien faire si le dossier n'est pas un projet appforge (pas de `projet/etat.json`).

| Événement | Script | Effet |
|---|---|---|
| `SessionStart` (startup, resume, clear, compact) | `session-start.mjs` | Injecte un résumé factuel de l'état : étape, tranche en cours, prochaine action, blocages (< 2 000 caractères). Note la session en cours (`projet/journal/session.json`). Si la passation est acceptée : remet en place `./atelier` et la rubrique « Passation » d'`AGENTS.md`. |
| `PreCompact` | `pre-compact.mjs` | Écrit un point de sauvegarde dans `PROGRESSION.md` et demande au résumé de garder la tranche en cours. |
| `Stop` | `stop.mjs` | Si une note de passation écrite par cette session attend et que la session est au repos : pose la marque de relance pour le lanceur, et ne relance rien. Sinon, si une boucle de construction est active pour cette session : relance tant qu'il reste une tranche faisable et qu'il n'y a ni jalon ni blocage. Sinon laisse s'arrêter. |
| `StopFailure` | `stop-failure.mjs` | Note l'erreur (dont limite d'usage) dans le journal. Si une limite d'usage coupe une construction et que la personne a accepté la passation : écrit une note de passation, pour reprendre sans commande. |
| `SessionStart` (startup, clear) | `reveil.mjs` (`asyncRewake`) | Si une note de passation attend : réveille la session neuve avec un texte factuel (code de sortie 2). Jamais dans une session sans écran, une session du pilote ou un sous-agent ; trois réveils au plus par note. |
| `SessionEnd` | `session-end.mjs` | Trace la fin de la session (sert à la preuve : la note est écrite avant). |
| `PreToolUse` (Edit, Write) | `garde-fichiers.mjs` | Refuse l'écriture directe de `projet/taches.json` (plan verrouillé) et de `.env`. |

Protections anti-boucle du hook `Stop` : boucle liée à l'identifiant de session ; compteur d'itérations avec maximum (10 par défaut) ; arrêt si aucune tranche n'a changé de statut depuis 2 relances ; en cas d'anomalie, on laisse s'arrêter. Le plafond intégré de Claude Code (8 relances de suite) reste en dernier filet.

### 3.4 Scripts (`scripts/`, Node sans dépendance + bash)

| Script | Rôle |
|---|---|
| `etat.mjs` | Lit/écrit `projet/etat.json`, produit le résumé de statut. |
| `taches.mjs` | `suivante`, `demarrer`, `valider`, `echec`, `bloquer`, `verrouiller`. `valider` relance la `preuve`, exige le rapport d'évaluation « accepté » et les mutants détectés. Seul moyen de changer un statut. |
| `plan.mjs` | Régénère l'index et le graphe de dépendances de `PLAN.md`, et l'index `DECISIONS.md`. |
| `mutants.mjs` | Applique chaque erreur volontaire, lance la preuve, attend un échec, restaure le code. |
| `design.mjs` | Vérifie que `DESIGN.md`, les tokens et le code concordent. |
| `coherence.mjs` | Chaque exigence indispensable a une tranche ; chaque écran de maquette est couvert ; dépendances sans cycle. |
| `serveur.sh` | Serveur de développement : port libre, démarrage en arrière-plan, test de santé, arrêt. |
| `maquette-serveur.mjs` | Sert la maquette en HTTP local (les outils de navigateur refusent `file://`). |
| `verifier-env.sh` | Contrôles en lecture seule + conseils d'installation. |
| `graphe.mjs` | dependency-cruiser + routes + manifestes de fonctionnalités → `graphe.json` → page HTML autonome. |
| `pilote.sh` | Pilote automatique (voir §5). |
| `limite.mjs` | Analyse la sortie de `claude -p` : limite atteinte ? heure de réinitialisation ? |
| `telegram.sh` | Envoie un message court si un bot est configuré. |
| `passation.mjs` + `lib/passation.mjs` | `point` (déclare un point sûr, mesure la conversation, décide, écrit la note), `reprendre` (contrôle la note, affiche la procédure de l'étape qui suit), `lire`, `mesure`, `accord`, `annuler`. |
| `atelier.mjs` | Le lanceur : ouvre Claude dans le terminal, le ferme et le rouvre quand une passation est prête (voir §8). |

### 3.5 Modèles (`templates/`)

`projet/` (tous les `.md`, `taches.json`, `etat.json`), `AGENTS.md`, `CLAUDE.md`, `settings.json` (permissions + bac à sable), `.env.example`, `.gitignore`, `dependency-cruiser.cjs`, `feature.json`, `maquette/` (squelette, cadre de téléphone, `tokens.css`), `graphe/` (page HTML), `comprendre/` (6 documents), `mcp/` (extraits de configuration), `stacks/` (fiches Next.js + SQLite, Expo).

### 3.6 Voir l'app

- **Web, par défaut : `playwright-cli`** (`npx playwright cli`, fourni par le Playwright du projet). Moins de contexte consommé, et chaque action donne du code de test.
- **Tests enregistrés** : Playwright Test, un fichier par fonctionnalité dans `tests/e2e/`, lancé par `npm run verifier`.
- **Mobile** : aperçu web Expo dans Playwright en format téléphone + Expo Go par QR code ; Maestro sur émulateur Android si détecté ; pas de simulateur iPhone sous Linux (dit clairement).
- **Serveurs MCP** : le plugin n'en démarre aucun d'office. Les serveurs optionnels (Playwright MCP, Chrome DevTools sans statistiques, Maestro, mobile-mcp) sont ajoutés au `.mcp.json` **du projet**, depuis les modèles, après explication et accord (voir D-09).

## 4. Fichiers créés dans chaque projet d'application

```
CLAUDE.md                  court : « @AGENTS.md » + pointeurs
AGENTS.md                  règles du projet (source unique, lisible par d'autres outils)
.claude/settings.json      permissions + bac à sable
.env.example  /  .env      secrets (le .env n'entre jamais dans git, Claude ne le lit pas)
.mcp.json                  seulement si un serveur optionnel est accepté
projet/
  etat.json                étape en cours, avancement de l'interview, boucle active
  BRIEF.md                 le besoin, en une page
  PRD.md                   exigences numérotées E-01… : indispensable / important / plus tard
  DECISIONS.md             index généré des décisions
  decisions/NNN-titre.md   une fiche par décision : date, statut, contexte, alternatives, conséquences, fonctionnalités concernées
  DESIGN.md                le système de design en mots (ambiance, règles, ton des textes)
  PLAN.md                  index des jalons et tranches + graphe de dépendances généré
  phases/jalon-N-nom.md    tranches détaillées du jalon (écrites juste avant), bilan à la fin
  taches.json              statut machine des tranches (modifié par script uniquement)
  PROGRESSION.md           journal session par session + prochaine étape
  QUESTIONS.md             « À valider » et « Renvoyé sans trancher », à revoir au jalon
  BLOCAGES.md              problèmes non résolus
  CONVENTIONS.md           règles de code, pièges rencontrés, grille de revue de l'évaluateur
  maquette/                index.html, tokens.css, tokens.json, captures/
  evaluations/T-NN.md      rapport de l'évaluateur + captures
  evaluations/T-NN.mutants.json   erreurs volontaires rejouées pour vérifier les tests
  journal/pilote.log       journal du pilote automatique
  journal/passations.jsonl trace des passations (notes, relances, réveils, reprises, débuts et fins de session)
  journal/session.json     la session en cours, notée par le hook de démarrage
  journal/relance.json     marque posée quand une passation est prête ; le lanceur l'efface en relançant
atelier                    le lanceur (créé après l'accord, hors git) : « ./atelier » ouvre Claude
docs/comprendre/           comment-marche-mon-app, parcours, lexique, ou-modifier-quoi,
                           faq, lancer-l-app, graphe.html, graphe.json
src/features/<nom>/        code par fonctionnalité + feature.json (nom, écrans, données)
tests/e2e/                 parcours enregistrés
```

Une tranche dans `taches.json` : `id`, `titre`, `type` (`socle` | `fonctionnalite` | `retouche` | `humain`), `preuve` (commande), `depense` (coût hors abonnement, « aucune » par défaut), `jalon`, `exigences[]`, `ecrans[]`, `dependances[]`, `complexite` (1-10, redécoupage au-dessus de 6), `criteres[]`, `statut` (`a_faire` | `en_cours` | `validee` | `bloquee`), `essais`. Après verrouillage, seuls `statut` et `essais` changent.

## 5. Pilote automatique (`pilote.sh`)

```mermaid
flowchart TD
    S[Démarrage] --> V{"Tranche faisable ?"}
    V -->|jalon atteint, blocage, fini| N["Message Telegram + arrêt"]
    V -->|oui| R["claude -p : une tranche<br/>sortie stream-json"]
    R --> L{"limite.mjs"}
    L -->|limite atteinte| A["Attendre l'heure de<br/>réinitialisation + 2 min"]
    A --> V
    L -->|ok| G{"Garde-fous<br/>20 sessions, 3 sans progrès"}
    G -->|dépassé| N
    G -->|ok| T["Message court par tranche"] --> V
```

- Retire `ANTHROPIC_API_KEY` et `ANTHROPIC_AUTH_TOKEN` de son environnement, n'utilise jamais `--bare` : il reste sur l'abonnement. Ne change jamais de compte.
- Détection de limite : événement `rate_limit_event` « rejected » d'abord, texte du message ensuite (« hit your … limit · resets … »), attente prudente de 30 min renouvelable si l'heure est illisible.
- Démarre et arrête lui-même le serveur de développement.
- Permissions passées à chaque lancement (`--permission-mode`, `--settings`), car elles ne sont pas conservées.
- Arrêt propre : `Ctrl+C` ou `/plugin-appforge:pilote arreter` (fichier d'arrêt lu entre deux sessions).
- Telegram : optionnel, clé dans `~/.config/appforge/telegram.env` (lue par le script seul). Messages courts, sans code ni secret.

## 6. Arborescence du plugin

```
.claude-plugin/plugin.json, marketplace.json
skills/<15 skills>/SKILL.md (+ references/)
agents/developpeur.md, evaluateur.md, redacteur.md, analyste.md
hooks/hooks.json
scripts/   templates/   references/   evals/   tests/ (tests des scripts)
docs/      README.md   LICENSE (MIT)   CHANGELOG.md
```

## 7. Portabilité

Linux + CLI : tout. macOS : tout sauf Telegram non testé et bac à sable différent (Seatbelt, géré par Claude Code). Windows : skills, hooks et scripts Node fonctionnent ; `pilote.sh` et `serveur.sh` demandent WSL, signalé par `verifier-environnement`.

## 8. Passation : changer de session aux bons moments (0.2.0)

Une conversation longue coûte cher : à chaque tour, Claude relit tout ce qui précède. Le plugin écrit donc l'état dans les fichiers du projet, puis repart d'une session neuve, sans que la personne tape une commande. Recherche et essais : `docs/recherche.md` §4. Décisions : D-40 à D-52.

```mermaid
flowchart TD
    P["Point sûr déclaré par une étape<br/>appforge passation point"] --> D{"Décision"}
    D -->|"conversation légère"| E["Enchaîner ici"]
    D -->|"accord jamais demandé"| Q["Question d'accord<br/>une fois par projet"]
    D -->|"conversation lourde"| N["Note écrite<br/>etat.json + PROGRESSION.md"]
    N --> R{"Fin du tour :<br/>session au repos ?"}
    R -->|"ouverte par ./atelier"| L["Le lanceur ferme Claude<br/>et en rouvre un"]
    R -->|"ouverte par claude"| C["Une commande affichée : /clear"]
    L --> W["Hook de démarrage :<br/>réveil factuel"]
    C --> W
    W --> V["La session neuve lance<br/>appforge passation reprendre"]
    V --> S["Procédure de l'étape qui suit"]
```

**Les points sûrs.** Sept moments, tous déclarés par les skills : fin de l'interview, fin de la maquette, plan verrouillé (motif `etape`) ; tranche validée (`construction`) ; étape à essayer prête (`jalon`) ; verdict de la personne (`verdict`) ; modification acceptée (`modification`). Jamais au milieu d'une tranche (la commande refuse), ni pendant une question (la note porte la question, et c'est la session neuve qui la pose).

**La décision** (`decider`, fonction pure). Dans l'ordre : session du pilote → rien ; tranche en cours → refus ; accord refusé → proposer la suite comme avant ; accord jamais demandé → le demander ; taille inconnue ou sous le seuil → enchaîner ; six passations dans l'heure → enchaîner ; aucun progrès depuis la dernière note → enchaîner ; construction sans lanceur → continuer (une construction sans surveillance ne s'arrête jamais pour attendre un `/clear`) ; sinon passation.

**Les seuils.** La taille de la conversation se lit dans son enregistrement (dernière réponse principale : jetons relus plus jetons écrits). Seuils de départ : 60 000 au changement d'étape, 150 000 en construction. Sans réglage du projet, le seuil est le plus grand de deux nombres : ce seuil de départ, et le poids de la session à sa première réponse plus une marge (60 000 ou 100 000). Mesuré le 6 décembre 2026 avec Fable 5.2 : 42 000 jetons à la première réponse, donc 102 000 et 150 000. Un réglage du projet (`passation.seuils` dans `etat.json`) prime, tel quel.

**La note.** `etat.json`, clé `passation.note` : statut, motif, étape, ce qui vient d'être fait, prochaine action, question en attente, session d'avant, taille, empreinte de l'avancement. Une ligne lisible dans `projet/PROGRESSION.md`. Une trace dans `projet/journal/passations.jsonl`.

**Le lanceur** (`./atelier`, c'est-à-dire `scripts/atelier.mjs`). Aucun programme ne peut vider la conversation de Claude Code de l'intérieur. Le lanceur fait le tour par l'extérieur : il ouvre `claude`, surveille la marque de relance, ferme la session proprement et en ouvre une neuve. Il retire les clés payantes de l'environnement, plafonne à six relances par heure, ne relance pas quand la personne quitte, et s'arrête si la session neuve plante tout de suite.

**Le réveil.** Un hook de démarrage avec `asyncRewake` sort en code 2 : la session neuve se met au travail sans message de la personne. Son texte est un constat (« une passation est en attente… ce message vient du hook, pas de la personne »), jamais un ordre déguisé en message de la personne. Ce qui autorise la reprise, c'est une règle écrite dans `AGENTS.md` du projet (rubrique « Passation », posée par le plugin après l'accord, retirée si la personne refuse). Après un `/clear`, le texte ajoute un fait : c'est la personne qui vient de vider la conversation, comme la session d'avant le lui avait proposé. Sans ce fait, une session neuve a demandé « voulez-vous que je reprenne ? » (vu à l'essai du 6 décembre 2026). Depuis les essais du 7 décembre, le texte porte aussi : la suite notée et la question en attente, qui a ouvert la session (le lanceur, lancé par la personne), la date de l'accord, et ce que fait la commande de reprise (elle ne construit rien). Avec un modèle léger, la session peut quand même demander une confirmation : elle garde son jugement, et un mot de la personne suffit.

**La reprise.** `appforge passation reprendre` contrôle elle-même que l'accord est donné et que la note décrit encore le projet (sinon elle abandonne la note et ne lance rien), marque la note « reprise », puis affiche la procédure de l'étape qui suit : le texte du skill, pas son lancement. Les commandes lourdes restent donc impossibles à déclencher par une phrase anodine (D-30).

**Avec le reste.**
- Pilote : ses sessions portent `APPFORGE_PILOTE=1`, ne sont jamais réveillées et ne déclarent pas de passation. À son démarrage il abandonne une note en attente ; quand il s'arrête pour attendre la personne, il en laisse une.
- Boucle de construction : après une passation, `appforge etat boucle demarrer` la reprend sans remettre ses compteurs à zéro.
- Limite d'usage : une note est écrite quand elle coupe une construction.
- Plan verrouillé : un plan modifié à la main bloque la passation ; la reprise le signale.
- Retour en arrière (`annuler`) : la note en attente est abandonnée.
- Garde-fichiers et évaluateur : inchangés ; l'évaluateur ne peut pas écrire de note.

**Ce que le plugin ne fait pas à la place de la personne.** La première fois que Claude se rouvre dans un dossier, Claude Code demande s'il peut faire confiance au dossier. Le plugin affiche le geste, mais ne répond pas.

**Preuve.** `node tests/reel/preuve.mjs <dossier du projet>` lit la trace et les enregistrements des sessions, et vérifie chaque passation : note écrite avant la fin de l'ancienne session, session neuve différente, reprise lancée d'elle-même, aucun message de la personne entre les deux, rien d'autre que des lectures avant la reprise.
