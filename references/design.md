# Guide de design

Pour la maquette comme pour l'application. Si le skill `frontend-design` est disponible dans cette session, invoque-le pour la direction visuelle, puis applique quand même les sections « Écrans d'application », « Tokens » et « Vérifier » d'ici : elles sont propres à appforge.

## Partir du sujet, pas d'un gabarit

- Qui utilise l'application, où, dans quel état d'esprit ? Une liste de courses se lit debout, d'une main, sous un mauvais éclairage : gros caractères, grandes zones tactiles, peu de choses à l'écran. Un outil de bureau supporte plus de densité.
- Le vocabulaire visuel vient du domaine (ses objets, ses matières, ses mots), pas de la mode du moment.
- Utilise le **vrai contenu** : de vrais noms de produits, de vrais libellés, des quantités plausibles. Jamais de « Lorem ipsum » ni de « Élément 1 ».

## Le « look IA » à reconnaître pour s'en écarter

Ces ensembles sortent tout seuls quand on ne choisit pas. Ils sont permis si le brief les appelle, jamais par défaut :

1. Fond crème, titres à empattements, accent terracotta.
2. Fond presque noir avec un seul accent vert acide ou orange vif.
3. Cartes arrondies toutes identiques, même ombre grise partout, dégradés décoratifs violets ou bleus.
4. Petites étiquettes en capitales espacées au-dessus de chaque titre, flèches « → » ajoutées aux liens, émojis en guise d'icônes.
5. Un gros chiffre avec une petite légende, répété en rangée de « statistiques » dont personne n'a besoin.

Avant d'écrire le code, rédige pour toi (sans le montrer) : une palette de 4 à 6 couleurs avec leur rôle, une ou deux polices, l'idée de mise en page en une phrase. Puis relis-la contre le brief : tout ce que tu aurais produit pour n'importe quelle autre application est à revoir. Dépense ton audace à **un seul endroit** ; le reste est sobre.

## Écrans d'application (pas des pages vitrines)

- Un écran = une intention. **Une seule action principale** par écran, visuellement évidente.
- Dessine les états, pas seulement le cas idéal : **vide** (premier lancement : une invitation à agir, pas un désert), **rempli**, **erreur** (saisie refusée), **chargement** si une attente est visible. Dans la maquette, l'état vide peut être un écran à part (`liste-vide`) ou un exemple sous l'écran principal.
- Téléphone d'abord quand l'application sert en déplacement : colonne unique, action principale accessible au pouce (bas de l'écran), zones tactiles d'au moins 44 px.
- La structure porte de l'information : un séparateur, un numéro, une bordure ne sont là que s'ils disent quelque chose.
- Mouvement : rare, et seulement en réponse à une action.

## Textes de l'interface

- Du point de vue de la personne : « Tes courses », pas « Gestion des articles ».
- Un bouton dit exactement ce qu'il fait (« Ajouter », « Vider le caddie ») et garde le même mot partout.
- Messages d'erreur précis, sans excuses ni jargon : ce qui s'est passé, quoi faire.
- Casse de phrase (pas de Majuscules À Chaque Mot), ton simple, tutoiement ou vouvoiement constant : écris ce choix dans `DESIGN.md`.

## Tokens

Toutes les valeurs de design vivent dans `projet/maquette/tokens.css`, sous la forme `--famille-nom` (familles : `couleur`, `police`, `texte`, `espace`, `rayon`, `ombre`).

- Dans `index.html` et plus tard dans le code : uniquement `var(--…)`. Aucune couleur en dur (`#…`, `rgb(…)`, nom de couleur).
- Nomme par **rôle** (`--couleur-primaire`, `--couleur-danger`), pas par teinte (`--bleu`).
- Peu de tokens : 8 à 12 couleurs, 4 ou 5 tailles de texte, une échelle d'espacement. Un token qui ne sert qu'une fois est suspect.
- Polices du système par défaut (rien à télécharger, pas de dépendance à un service extérieur). Une police particulière se justifie dans `DESIGN.md`.
- Contraste texte sur fond d'au moins 4,5 pour 1 ; le focus clavier est visible.
- Après toute modification de `tokens.css` : `appforge design tokens`. Avant de présenter : `appforge design verifier`.

`projet/DESIGN.md` dit en mots ce que les valeurs ne disent pas : l'ambiance, quand utiliser quelle couleur, à quoi ressemble chaque composant, le ton des textes. Les sessions de construction partent d'une mémoire vide : ce fichier est leur seule source pour rester cohérentes. Cite les tokens entre accents graves (`` `--couleur-primaire` ``) : le contrôle vérifie qu'ils existent.

## Vérifier avec ses yeux

Ne présente jamais une maquette que tu n'as pas regardée.

1. `appforge capture maquette` : capture chaque écran en format ordinateur et mobile, et signale les erreurs de page.
2. Ouvre les images (outil Read sur `projet/maquette/captures/<ecran>-mobile.png`) et cherche : texte coupé ou qui déborde, éléments qui se chevauchent, contraste faible, zones tactiles trop petites, écran qui ressemble à tous les autres, format ordinateur qui n'est qu'un téléphone étiré.
3. Corrige, recapture. Deux passes au plus : ensuite c'est à la personne de réagir.
4. Avant de montrer, retire un élément décoratif.
