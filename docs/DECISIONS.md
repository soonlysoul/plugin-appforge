# Décisions de conception du plugin

Format : le choix, puis sa raison. « (toi) » = décidé pendant l'interview du 2 décembre 2026.

| N° | Choix | Raison |
|---|---|---|
| D-01 | Nom `appforge`, commandes en français sans accents (toi) | Nom trouvable à l'international ; commandes claires pour un francophone, faciles à taper. |
| D-02 | Licence MIT (toi) | Simple, la plus répandue pour les plugins. |
| D-03 | Web par défaut : Next.js + SQLite locale (toi) | Outil le mieux maîtrisé par Claude ; aucun compte à créer pour démarrer. Base en ligne seulement à la mise en ligne. |
| D-04 | Mobile et web+mobile : une seule app Expo (toi) | Un seul code à maintenir, moins d'usage consommé. |
| D-05 | Jalons = 2 à 4 étapes réellement utilisables, validées avec le plan (toi) | On s'arrête quand il y a quelque chose à essayer, pas au milieu d'une fonctionnalité. |
| D-06 | Autonomie complète dans le projet, en bac à sable (toi) | Les listes de commandes interdites sont contournables (doc officielle) ; le bac à sable est la vraie barrière. Les interdits restent en plus, comme deuxième filet. |
| D-07 | Tests : parcours enregistré + logique + évaluateur (toi) | Équilibre solidité / usage. |
| D-08 | Échec : 3 essais, annulation propre, BLOCAGES.md, tranche indépendante sinon arrêt (toi) | Ne pas brûler l'usage sur une impasse, ne pas bloquer le reste. |
| D-09 | Aucun serveur MCP démarré d'office par le plugin ; les optionnels vont dans le `.mcp.json` du projet | **Écart par rapport au cahier des charges.** Un serveur déclaré dans le plugin démarre dans *toutes* les sessions Claude de l'utilisateur, même sans rapport avec une app. Et l'outil par défaut (`playwright-cli`) n'est pas un serveur MCP. |
| D-10 | Web vu par `playwright-cli`, Playwright MCP en secours | Recommandation actuelle de Playwright pour les agents : moins de contexte, code de test produit à chaque action. |
| D-11 | Secrets : `.env` rempli par l'utilisateur, illisible par Claude ; services simulés en attendant (toi) | Les clés ne passent jamais dans la conversation ni dans git. |
| D-12 | Contexte neuf par tranche : session neuve en pilote automatique, sous-agent `developpeur` en interactif ; évaluateur toujours séparé | Voir l'analyse ci-dessous. |
| D-13 | Le hook Stop ne porte que la boucle interactive ; la longue durée passe par `pilote.sh` | Claude Code plafonne à 8 relances consécutives ; une session neuve par tranche est plus robuste aux limites d'usage. |
| D-14 | `taches.json` modifiable uniquement par `taches.mjs`, protégé par un hook | « Validée » doit vouloir dire « prouvé ». Une consigne écrite ne suffit pas, un verrou si. |
| D-15 | Pas de « contrat » négocié à chaque lot ; les critères d'acceptation de la tranche en tiennent lieu | Anthropic a abandonné cette négociation, jugée trop coûteuse avec les modèles récents. |
| D-16 | Documents : BRIEF + PRD à exigences numérotées + PLAN court + `phases/jalon-N.md` détaillé juste avant (toi) | La numérotation permet la vérification automatique de cohérence ; le détail tardif évite de réécrire les jalons lointains après les retours. |
| D-17 | `AGENTS.md` source unique, `CLAUDE.md` = `@AGENTS.md` | Claude Code ne lit AGENTS.md seul que s'il n'y a pas de CLAUDE.md ; pas de lien symbolique (casse sous Windows). |
| D-18 | DECISIONS.md du projet : un seul fichier, MADR simplifié en français | Lisible par un non-développeur ; suffisant sous une quinzaine de décisions. |
| D-19 | Garde-fou d'architecture : dependency-cruiser, TypeScript fixé en version 6 | Sert aussi de source au graphe. Avec TypeScript 7.0 il analyse 0 fichier sans le dire : version fixée + échec si 0 fichier. |
| D-20 | Graphe : carte en colonnes + vue liste, SVG maison, sans bibliothèque (toi pour la forme) | Disposition stable, hors ligne, accessible. La structure vient du code, Claude n'écrit que les textes. |
| D-21 | `docs/comprendre/` : 6 documents courts, mis à jour à chaque jalon (toi) | À jour quand l'utilisateur regarde, sans coût à chaque tranche. |
| D-22 | Documents en français, langue de l'app demandée à l'interview (toi) | — |
| D-23 | Pilote : jusqu'au prochain jalon, réinitialisation + 2 min, 20 sessions max, arrêt après 3 sessions sans progrès (toi) | Garde-fous contre l'emballement. |
| D-24 | Notifications : Telegram uniquement, optionnel, clé dans `~/.config/appforge/` (toi) | Joignable loin de l'ordinateur. Sans bot, tout est dans le journal. Pas de `notify-send`. |
| D-25 | Détection de limite : flux `stream-json`, puis texte, puis attente prudente ; jamais le code de sortie | Code de sortie non fiable (ticket #79500). Vraie limite non observable ici : testée par simulation. |
| D-26 | Le pilote retire les clés API de son environnement et refuse `--bare` | En `-p`, une clé présente est utilisée d'office, donc facturée. |
| D-27 | Scripts en Node sans dépendance (bash pour le pilote et le serveur) | Node est déjà obligatoire pour les apps ; évite `jq`, `perl`, Python. |
| D-28 | Design : guide propre au plugin, et utilisation du skill `frontend-design` s'il est installé | Ne pas dépendre d'un autre plugin, mais en profiter s'il est là. |
| D-29 | Artifact : tenté seulement en session interactive, sinon chemin du fichier local | L'outil est désactivé en `-p` et aucun test automatique fiable n'existe. |
| D-30 | Commandes à effet lourd non déclenchables par le modèle seul | Éviter qu'une phrase anodine lance une construction ou une annulation. |

## Analyse : un sous-agent par tranche ? (D-12)

Un sous-agent est un « second Claude » lancé par le premier, avec une mémoire de travail vide, qui fait une tâche et renvoie un résumé.

**Avantages**
- **Mémoire propre** : chaque tranche démarre sans les essais et erreurs des précédentes. Moins de confusion, qualité plus stable sur un long projet.
- **Session principale légère** : elle ne garde que les résumés, donc elle peut enchaîner plus de tranches avant d'être saturée.
- **Rôle net** : le développeur développe, l'évaluateur juge. On ne se note pas soi-même.

**Inconvénients**
- **Coût de démarrage** : chaque sous-agent relit les règles du projet, le plan et le code utile. Sur un abonnement Pro, c'est une part réelle de l'usage.
- **Perte d'information dans les deux sens** : le sous-agent ne sait que ce qu'on lui écrit, et on ne reçoit que son résumé — rédigé avec la même assurance, qu'il ait réussi ou non.
- **Moins visible** : on ne le regarde pas travailler ; s'il part de travers, on le découvre à la fin.
- **Doublon en pilote automatique** : chaque tranche y est déjà une session neuve. Ajouter un sous-agent développeur ferait payer deux démarrages pour le même bénéfice.

**Choix retenu**
- Ce qui compte est le *contexte neuf par tranche*, pas le sous-agent en soi.
- **Pilote automatique** : la session neuve est le développeur. Pas de sous-agent développeur.
- **Mode interactif** (`/appforge:construire`) : un sous-agent développeur par tranche, pour que la conversation reste légère.
- **Évaluateur : toujours un sous-agent séparé**, dans les deux modes. C'est là que la séparation rapporte le plus, et elle répond au défaut « résumé trop confiant » : ce n'est pas le développeur qui déclare la tranche finie.
- La perte d'information est limitée par les fichiers : la tranche, ses critères et la maquette sont sur disque, pas dans un message.
