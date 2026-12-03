# Questions et choix pris pendant la construction

Choix non critiques que j'ai faits seul pour ne pas t'interrompre. Tu peux les revoir quand tu veux.

## À valider (choix pris, à confirmer)

- **Q-01 — Nom d'auteur dans le plugin.** J'ai mis « appforge » comme auteur dans `plugin.json` et `marketplace.json`, faute de connaître le nom que tu veux afficher. À remplacer par ton nom ou ton pseudo GitHub au moment de la publication (T14).
- **Q-02 — Lanceur `appforge`.** Les scripts du plugin s'appellent par une seule commande, `appforge <script>` (dossier `bin/`), plutôt que par leur chemin complet. Raison : le chemin d'installation du plugin change à chaque mise à jour.
- **Q-03 — Version.** `version: 0.1.0` est écrite dès maintenant dans `plugin.json` (sinon la validation stricte signale un avertissement). Conséquence : les utilisateurs ne reçoivent une mise à jour que lorsque ce numéro change.

## Renvoyé sans trancher (à toi de décider)

*(rien pour l'instant)*
