# Progression de la construction du plugin

> Ce fichier permet à n'importe quelle nouvelle session de reprendre le travail sans rien perdre.

## État actuel
- **Phase en cours : 2 — Architecture écrite, EN ATTENTE DE L'ACCORD de l'utilisateur (dernier grand point de contrôle)**
- Prochaine étape : après accord, Phase 3 = docs/PLAN.md tranche T0.

## Journal
### 2026-12-02 — session 1
- Dossier de travail créé : `/home/user/plugin` (nom provisoire, le nom du plugin sera choisi à l'interview).
- Environnement : Claude Code 2.1.334, Node 22, git, gh, tmux, jq présents ; `notify-send` absent (conteneur cloud).
- 5 recherches lancées en parallèle, notes brutes dans `docs/notes/01..05-*.md`.
- Phase 0 terminée : synthèse dans `docs/recherche.md`.
- Interview série 1 : nom du plugin = `appforge` ; commandes en français sans accents ; web = Next.js + SQLite locale ; mobile (et web+mobile) = Expo, une seule app.
- Interview série 2 : jalons = par étape utilisable (2 à 4, validés avec le plan) ; permissions = tout dans le projet, en bac à sable (bubblewrap + socat) ; tests = parcours enregistré + logique + évaluateur ; échecs = 3 essais puis contournement (BLOCAGES.md), arrêt si aucune tranche indépendante.
- Interview série 3 : secrets = .env rempli par l'utilisateur, illisible par Claude, services simulés en attendant ; graphe = carte en colonnes + vue liste ; langue = documents en français, langue de l'app demandée ; documents = l'utilisateur demande d'AJOUTER un PRD, un fichier par phase et le plan, et de chercher la meilleure combinaison (à proposer).
- Reste à demander (série 4) : pilote automatique (rythme, notifications, arrêt), licence, validation de la combinaison de documents ; puis récapitulatif.
- Interview série 4 : documents = BRIEF + PRD (exigences numérotées) + PLAN court + phases/jalon-N.md détaillé juste avant construction ; pilote = jusqu'au prochain jalon, attente réinitialisation + 2 min, 20 sessions max, arrêt si 3 sessions sans progrès (réglable) ; notifications = l'utilisateur veut des journaux par Telegram ; licence = Apache 2.0.
- Reste : préciser Telegram, récapitulatif à valider.
- Interview série 5 : Telegram = message court par tranche + message détaillé aux événements (jalon, blocage, limite, reprise, fin) ; Telegram seulement (pas de notify-send), sans bot tout reste dans le journal ; clé du bot dans ~/.config/appforge/telegram.env (hors projet, lue par le script seul) ; docs/comprendre = 6 documents courts, mis à jour à chaque jalon.
- Reste : validation du récapitulatif, puis Phase 2.
- Récapitulatif validé avec une correction : licence MIT (et non Apache 2.0). Analyse « sous-agent par tranche » demandée → D-12 dans docs/DECISIONS.md.
- Phase 2 écrite : docs/ARCHITECTURE.md, docs/PLAN.md, docs/DECISIONS.md. Écart signalé : D-09 (pas de serveur MCP démarré d'office par le plugin).
- 2026-12-03 : analyses demandées (escalade effort/modèle, fichiers .md supplémentaires) → D-31 à D-39 ; ARCHITECTURE et PLAN mis à jour. Toujours en attente de l'accord.
