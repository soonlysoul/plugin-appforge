# Questions et choix pris pendant la construction

Choix non critiques que j'ai faits seul pour ne pas t'interrompre. Tu peux les revoir quand tu veux.

## À valider (choix pris, à confirmer)

- **Q-01 — Nom d'auteur dans le plugin.** J'ai mis « appforge » comme auteur dans `plugin.json` et `marketplace.json`, faute de connaître le nom que tu veux afficher. À remplacer par ton nom ou ton pseudo GitHub au moment de la publication (T14).
  - Réponse de l'utilisateur (2026-12-03) : le nom d'auteur affiché est « appforge ».
- **Q-02 — Lanceur `appforge`.** Les scripts du plugin s'appellent par une seule commande, `appforge <script>` (dossier `bin/`), plutôt que par leur chemin complet. Raison : le chemin d'installation du plugin change à chaque mise à jour.
- **Q-03 — Version.** `version: 0.1.0` est écrite dès maintenant dans `plugin.json` (sinon la validation stricte signale un avertissement). Conséquence : les utilisateurs ne reçoivent une mise à jour que lorsque ce numéro change.
- **Q-04 — Preuve qu'une tranche est finie.** `appforge taches valider` exige trois choses : la commande de preuve réussit, un rapport d'évaluation « accepté » écrit pendant l'essai en cours, et tous les mutants détectés s'il y en a. Un plan verrouillé est protégé par une empreinte : une modification à la main est détectée et refusée.
- **Q-05 — Travail abandonné.** Quand une tranche est bloquée, son code inachevé est mis de côté avec `git stash` (récupérable) plutôt qu'effacé.
- **Q-06 — Autorisation de la commande `appforge`.** Les skills pré-autorisent la commande `appforge …` (essai réel : sans cela, Claude demande une permission pour lire l'état).
- **Q-07 — Lecture des fiches du plugin.** Essai réel : Claude se voit refuser la lecture directe des fiches de référence (elles sont hors du dossier du projet). Elles se lisent donc par une commande, `appforge doc <nom>`.
- **Q-08 — Autorisations dès le départ.** `appforge etat init` crée un `.claude/settings.json` minimal dans le projet (commande `appforge` et écriture dans `projet/` autorisées), sinon l'interview demanderait une permission à chaque réponse enregistrée. Le réglage complet reste fait à la planification.
- **Q-09 — Agent `analyste` créé dès T3** (prévu en T9) : l'interview s'en sert pour repérer les points où un constructeur devrait deviner.
- **Q-10 — Gabarit de maquette dans `templates/projet/maquette/`** (l'architecture disait `templates/maquette/`) : il se copie ainsi directement dans `projet/maquette/`.
- **Q-11 — Captures sans rien installer.** `appforge capture` utilise le Playwright du projet s'il existe, sinon celui de la machine ; s'il n'y en a aucun, la commande `maquette` demande l'accord avant d'installer (dans le dossier du projet, environ 150 Mo).
- **Q-12 — Maquette en un seul fichier.** `appforge design page` produit `maquette-autonome.html`, ouvrable par double-clic : utile quand on travaille à distance, où une adresse locale ne s'ouvre pas.
- **Q-13 — Node 22 minimum** (au lieu de 20) : la base SQLite intégrée à Node, utilisée par la fiche Next.js, le demande.
- **Q-14 — Un plan tout neuf sans « statut ».** À l'essai réel, le plan écrit n'indiquait pas l'état de chaque morceau ; l'outil considère maintenant qu'un morceau sans état est « à faire », plutôt que d'exiger une écriture parfaite.
- **Q-15 — Garde-fous sur les fichiers.** Un contrôle automatique refuse toute modification directe de la liste des tranches, du fichier de secrets et des rapports d'évaluation (réservés à l'évaluateur). C'est ce qui empêche celui qui construit de se noter lui-même.
- **Q-16 — Relance automatique limitée.** En construction dans la conversation, Claude est relancé tout seul tant qu'il reste un morceau faisable, 10 fois au plus, et jamais si rien n'a avancé depuis 2 relances : pas de boucle sans fin qui consomme le quota.
- **Q-17 — Pilote écrit en Node plutôt qu'en script shell.** Même comportement que prévu, mais testable automatiquement et utilisable aussi sous Windows sans installation supplémentaire.
- **Q-18 — Le pilote s'arrête si des crédits payants seraient utilisés.** S'il détecte que la suite consommerait des crédits en plus de l'abonnement, il s'arrête et prévient, plutôt que de dépenser sans accord.
- **Q-19 — Clé Telegram jamais dans la conversation.** Pour les notifications, la personne écrit elle-même sa clé dans un fichier ; le plugin ne la demande jamais dans le chat.
- **Q-20 — `npm run verifier` hors de Claude Code.** Deux contrôles (architecture, design) passent par la commande `appforge`, disponible seulement dans Claude Code. Lancée à la main dans un terminal ordinaire, la vérification complète échouerait sur ces deux points. À documenter dans le README ; `npm run dev` n'est pas concerné.
- **Q-21 — Tutoiement partout.** À l'essai, une commande vouvoyait et les autres tutoyaient : toutes tutoient maintenant.
- **Q-22 — Une icône simple** a été dessinée pour le plugin (un téléphone avec une coche), demandée par le contrôle du catalogue de plugins.
- **Q-24 — Routeur de modèle et d'effort.** Suite à ta question (2026-12-03) : une table de règles fixe choisit le modèle et l'effort de chaque session selon le rôle, la taille du morceau et le numéro d'essai. Trois profils, choisis au moment du plan : économe, équilibré (par défaut), qualité maximale. L'évaluateur reste toujours sur un modèle fort ; après un échec les moyens montent quel que soit le profil. Voir la table : `appforge routeur`.
- **Q-25 — Nom du plugin : `plugin-appforge`.** Décision de l'utilisateur (2026-12-03) : le plugin est publié sur la marketplace `soon` sous le nom `plugin-appforge`. La règle de cette marketplace veut le même nom dans le dépôt, dans `plugin.json` et dans le catalogue. Conséquence : les commandes s'écrivent `/plugin-appforge:creer`, `/plugin-appforge:statut`, etc. La commande interne `appforge` (dossier `bin/`), le dossier `~/.config/appforge/` et le nom affiché « AppForge » ne changent pas. Les entrées plus anciennes de ce fichier et du journal gardent l'ancienne écriture `/appforge:…`.

## Renvoyé sans trancher (à toi de décider)

- **Q-23 — Bac à sable sur la machine de travail : réglé.** Tu as autorisé l'installation (« tu es autorisé à installer ce que tu veux », 2026-12-03). `bubblewrap` et `socat` sont installés ; les six évaluations tournent et réussissent.

## Chantier « passation automatique » (décembre 2026)

### Décidé par l'utilisateur

- **Q-26 — Le lanceur.** Question posée le 5 décembre 2026 : construire ou non un lanceur. Réponse, mot pour mot : « Avec le lanceur ».
- **Q-27 — L'avertissement sur `bin/`.** La validation stricte échoue depuis Claude Code 2.1.337 sur un seul avertissement, qui concerne le catalogue de claude.ai. Réponse du 5 décembre 2026, mot pour mot : « 1 » (option 1) : on ne déplace pas le dossier, aucun test enregistré n'est modifié, et le critère devient « la validation stricte ne signale rien d'autre que cet avertissement connu », contrôlé par `npm run valider`.

### À valider (choix pris, à confirmer avec l'accord sur le plan)

- **Q-28 — Où vit le lanceur.** Un fichier `atelier` dans le dossier de chaque application ; on l'ouvre par `./atelier` depuis ce dossier. Raison : rien n'est installé hors du projet. J'avais annoncé « un raccourci à installer une fois » : ce n'est plus nécessaire.
- **Q-29 — Comment la session neuve reprend.** Par un réveil factuel (un hook de démarrage) et une règle écrite dans `AGENTS.md` du projet. Le réveil ne donne jamais d'ordre et ne se fait jamais passer pour la personne. Raison : à l'essai, Claude a refusé un texte en forme d'ordre et a repris 5 fois sur 5 avec des faits et une règle de projet. Coût si faux : la session attend un mot (« continue »).
- **Q-30 — Accord une fois par projet.** Le plugin explique en deux phrases qu'il changera de session seul, et écrit la règle dans le projet seulement après un « oui ». En cas de refus, il se comporte comme avant.
- **Q-31 — L'étape suivante démarre seule après un accord explicite.** Après « oui » à l'interview, à la maquette, au plan, à un verdict ou à une modification, la suite s'enchaîne sans commande à taper ; le message de validation le dit avant. Les commandes lourdes restent impossibles à déclencher par une phrase anodine (D-30) : la reprise passe par une commande du plugin qui vérifie qu'une note de passation existe.
- **Q-32 — Seuils.** Passation à partir de 60 000 jetons au changement d'étape, 150 000 en construction. Réglables par projet, à remesurer pendant l'essai réel.
- **Q-33 — Sans lanceur et sans personne devant l'écran**, la construction ne s'arrête jamais pour demander `/clear` : elle continue, et propose `/clear` au prochain arrêt naturel.
- **Q-34 — Reprise au démarrage.** Toujours par le lanceur ou après `/clear`. Par `claude` ordinaire : seulement si la note a moins de 15 minutes, ou si la suite est une question. Raison : ne pas lancer des heures de construction parce que quelqu'un a ouvert Claude pour autre chose.
- **Q-35 — `claude --bg` non retenu.** Il marche (essai 2), mais c'est un aperçu de recherche et il n'apporte rien de plus que le pilote.
- **Q-36 — Branche `passation`** dans cette copie, un commit local par tranche, aucun envoi.
- **Q-37 — Essai réel.** Seuils abaissés pour forcer une passation en pleine construction sur un petit projet ; je joue la personne pour répondre aux questions, jamais pour un geste de passation.
- **Q-38 — Où se prend la décision.** Le plan disait « par le hook de fin de tour ». Finalement, c'est la commande `appforge passation point`, lancée par le skill au point sûr, qui décide et répond tout de suite à la session (continuer, enchaîner, ou passer la main). Le hook de fin de tour confirme seulement que la session est au repos avant que le lanceur la ferme. Raison : la session fait davantage confiance à la réponse d'une commande qu'elle vient de lancer qu'à un message de hook, et on évite un aller-retour. Le comportement promis ne change pas.
- **Q-39 — « Trois passations sans progrès ».** Mis en œuvre ainsi : une passation n'est jamais refaite tant que rien n'a avancé depuis la précédente (étape, tranches, jalons) ; une note en attente ne réveille pas une session neuve plus de 3 fois ; le lanceur ne relance pas plus de 6 fois par heure.
- **Q-40 — La session neuve reçoit le texte de la procédure, elle ne lance pas le skill.** `appforge passation reprendre` affiche le corps du skill de l'étape, et seulement si une note de passation ou un point « à enchaîner » existe. Raison : les commandes lourdes restent impossibles à déclencher par une phrase anodine (D-30 inchangée).
- **Q-41 — Autorisations ajoutées au moment de l'accord.** Quand la personne accepte le changement de session automatique, le plugin ajoute aux autorisations du projet les commandes dont les étapes suivantes ont besoin : enregistrer l'historique (`git add`, `git commit`, `git status`), installer l'outil de captures d'écran, écrire les fichiers du projet. La question d'accord le dit. Raison : une session neuve ne bénéficie pas des autorisations qu'un skill donne quand la personne tape sa commande ; sans cela, elle demanderait une permission à chaque pas. Ces règles ne dépassent jamais le réglage complet appliqué au moment du plan (vérifié par un test).
- **Q-42 — Où est écrite la règle de reprise.** Dans `AGENTS.md`, rubrique « Passation », entre deux marques tenues par le plugin. Avant le plan, le projet n'a pas encore ce fichier : le plugin en crée un provisoire, que le plan remplace par le modèle complet.
- **Q-43 — Après le plan, la personne peut préférer l'arrière-plan.** La question de validation du plan le propose ; dans ce cas la construction n'est pas enchaînée, et la commande du pilote est proposée comme avant.
