# Choisir les outils (la « stack »)

La personne ne choisit pas les outils : elle décrit son besoin, tu en déduis la stack et tu l'annonces en une phrase simple.
Deux stacks seulement en version 0.1. Les fiches détaillées (commandes, structure, pièges, grille de revue) sont dans `templates/stacks/`.

| Besoin | Stack | Valeur dans `etat.json` | Comment l'annoncer |
|---|---|---|---|
| Application utilisée surtout sur ordinateur, ou sur téléphone via le navigateur | Next.js + SQLite | `type: web`, `stack: nextjs-sqlite` | « Une application web : elle s'ouvre dans un navigateur, sur ordinateur comme sur téléphone. Les données sont gardées dans un fichier sur la machine qui fait tourner l'application. » |
| Application installée sur téléphone | Expo | `type: mobile`, `stack: expo` | « Une application mobile, pour iPhone et Android, construite une seule fois pour les deux. » |
| Les deux à la fois | Expo (une seule application qui produit aussi une version web) | `type: web+mobile`, `stack: expo` | « Une seule application qui fonctionne sur téléphone et dans un navigateur : un seul code à entretenir. » |

## Ce que chaque choix implique (à dire si la personne demande)

**Next.js + SQLite**
- Aucun compte à créer pour démarrer : tout tourne sur l'ordinateur.
- La base SQLite est un simple fichier. Parfait pour construire et essayer. Pour une mise en ligne ouverte à d'autres personnes, il faudra un hébergeur et, souvent, une base en ligne : c'est l'objet de `/plugin-appforge:publier`, plus tard.
- Sur téléphone, c'est une page web : pas d'icône dans le magasin d'applications, pas de notifications fiables.

**Expo**
- Essai immédiat sur son propre téléphone avec l'application gratuite « Expo Go » (un code à scanner).
- Publier dans les magasins d'applications demande des comptes payants (Apple : environ 99 $ par an ; Google : 25 $ une fois) : ce sera une étape séparée, jamais faite sans accord.
- Sous Linux et Windows il n'y a pas de simulateur d'iPhone : la vérification automatique se fait dans un navigateur au format téléphone, et sur le vrai téléphone.
- Les données restent sur l'appareil par défaut. Les partager entre plusieurs personnes demande un service en ligne : à décider explicitement, c'est une dépense possible.

## Quand aucune des deux ne convient

Jeu en 3D, logiciel à installer sur ordinateur, extension de navigateur, objet connecté : dis honnêtement que le plugin ne couvre pas ce cas en version 0.1, et propose ce qui s'en approche le plus (souvent une application web) seulement si cela répond vraiment au besoin.
