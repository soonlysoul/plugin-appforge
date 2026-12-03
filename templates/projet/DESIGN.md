# Design — {{NOM}}

> Le système de design en mots. Les valeurs exactes sont dans `maquette/tokens.css` et `maquette/tokens.json`.
> Chaque tranche part d'une mémoire vide : c'est ce fichier qui garde l'application cohérente.

## Ambiance
{{Trois adjectifs et une phrase : ce que l'on doit ressentir.}}

## Couleurs
| Rôle | Token | Usage |
|---|---|---|
| Fond | `--couleur-fond` | {{…}} |
| Texte | `--couleur-texte` | {{…}} |
| Action principale | `--couleur-primaire` | {{un seul bouton principal par écran}} |

Règle : aucune couleur écrite en dur dans le code, toujours un token.

## Typographie
{{Polices, tailles (tokens `--texte-*`), quand utiliser quoi.}}

## Espacements et formes
{{Échelle d'espacement (tokens `--espace-*`), arrondis, ombres.}}

## Composants
{{Bouton, champ, carte, liste, message d'erreur, état vide : à quoi ils ressemblent et comment ils se comportent.}}

## Ton des textes
{{Tutoiement ou vouvoiement, longueur, exemples de messages d'erreur et d'états vides.}}

## Accessibilité
- Contraste texte/fond d'au moins 4,5 pour 1.
- Zones cliquables d'au moins 44 px sur mobile.
- Tout se fait au clavier sur ordinateur ; le focus est visible.
