# Plan de construction du plugin `appforge`

Une tranche à la fois, un commit par tranche, `docs/PROGRESSION.md` mis à jour à chaque fois.
Pour toutes les tranches : `claude plugin validate . --strict` sans erreur, et chargement avec `claude --plugin-dir .` sans erreur de plugin.

| N° | Tranche | Fini quand… (vérifiable) |
|---|---|---|
| T0 | **Socle** : `plugin.json`, `marketplace.json`, arborescence, skill `aide` | validate passe ; `/plugin-appforge:aide` répond en `claude -p --plugin-dir .` |
| T1 | **État et modèles** : `templates/projet/*`, `etat.mjs`, `taches.mjs`, skill `statut`, hooks `SessionStart` et `PreCompact` | tests des scripts verts (`node --test`) ; dans un projet d'essai, une session neuve reçoit le résumé d'état ; hors projet, les hooks ne produisent rien |
| T2 | **Environnement** : `verifier-env.sh`, `serveur.sh`, `maquette-serveur.mjs`, skill `verifier-environnement` | le contrôle liste ce qui est présent/absent sur cette machine ; un serveur d'essai démarre sur un port libre, répond, s'arrête |
| T3 | **Interview** : skill `creer`, références (questions par profil, stacks), modèles BRIEF/PRD/DECISIONS | une interview jouée produit les 3 fichiers avec exigences numérotées ; interrompue puis relancée, elle reprend à la bonne question |
| T4 | **Maquette** : skill `maquette`, guide de design, squelette + cadre téléphone + tokens | maquette d'essai servie en HTTP, captures ordinateur et mobile enregistrées, `tokens.css`, `tokens.json` et `DESIGN.md` présents ; `design.mjs` détecte un token inconnu et une couleur en dur (tests) |
| T5 | **Plan** : skill `planifier`, `coherence.mjs`, modèle `settings.json` (bac à sable), `AGENTS.md`/`CLAUDE.md` | `coherence.mjs` détecte une exigence sans tranche et un écran non couvert (tests) ; `taches.json` verrouillé avec `type`, `preuve`, `depense` ; graphe de dépendances de `PLAN.md` et index des décisions générés par `plan.mjs` ; `settings.json` généré et valide |
| T6 | **Construction** : skill `construire`, agents `developpeur` et `evaluateur`, hook `Stop`, hook `garde-fichiers`, `procedure-tranche.md` | sur un projet d'essai : une tranche passe à « validée » seulement avec rapport d'évaluation ; écriture directe de `taches.json` refusée ; `mutants.mjs` signale un mutant non détecté (tests) ; l'escalade suit les paliers D-31 et un échec d'environnement bloque sans réessai (tests) ; le hook relance puis s'arrête au jalon, au blocage et au maximum d'itérations (tests) |
| T7 | **Pilote et reprise** : `pilote.sh`, `limite.mjs`, `telegram.sh`, skills `pilote` et `reprendre`, hook `StopFailure` | `limite.mjs` reconnaît les messages et événements de limite connus (tests sur exemples) ; avec un faux `claude` qui simule une limite, le pilote attend puis reprend ; il s'arrête au jalon ; clés API retirées (test) ; Telegram testé avec un faux serveur |
| T8 | **Comprendre** : `graphe.mjs`, page du graphe, agent `redacteur`, skills `graphe` et `expliquer`, 6 modèles de documents | graphe généré depuis un projet d'essai, ouvert dans le navigateur sans erreur console, clic → explication ; échec si 0 fichier analysé |
| T9 | **Modifier et annuler** : skills `modifier`, `annuler`, agent `analyste`, étiquettes git aux jalons | voie rapide et parcours complet distingués sur deux demandes d'essai ; `annuler` liste ce qui sera perdu puis revient au tag |
| T10 | **Publier et importer** : skills `publier`, `importer`, `.env.example` | `importer` crée les fichiers du plugin sur un petit projet existant ; `publier` s'arrête avant toute création de compte |
| T11 | **Test grandeur nature, web** : liste de tâches Next.js créée avec le plugin, de l'interview au premier jalon | l'app tourne, ses tests passent, les tranches sont validées par évaluation ; défauts du plugin corrigés |
| T12 | **Test grandeur nature, suite** : version Expo, `modifier` sur l'app, reprise après limite simulée | les trois scénarios aboutissent ; défauts corrigés |
| T13 | **Evals** : `evals/` pour `creer`, `statut`, `reprendre`, `modifier`, `expliquer` | `claude plugin eval .` s'exécute (ou, si la commande est indisponible, c'est noté dans QUESTIONS.md avec la preuve) |
| T14 | **Publication** : README, LICENSE MIT, CHANGELOG, version 0.1.0 | validate `--strict` passe ; **confirmation demandée avant de créer le dépôt et avant chaque push** |

## Règles pendant la construction

- Décision non critique : je choisis, je note dans `docs/QUESTIONS.md`, je continue.
- Rien n'est installé hors du dossier de travail sans accord.
- Limites connues de cet environnement (conteneur cloud) : pas d'abonnement Pro/Max pour observer une vraie limite, pas d'émulateur Android, pas de Telegram réel. Ces parties sont testées par simulation et listées comme « à confirmer sur ta machine » dans le README.
