# Découper en jalons et en tranches

## Jalons

- 2 à 4. Chacun se termine par quelque chose que la personne peut **utiliser pour de vrai**, pas par une couche technique.
- Jalon 1 = le parcours principal de bout en bout, même dépouillé (« balle traçante ») : il réalise la majorité des exigences indispensables.
- Jalons suivants = exigences importantes, confort, finitions. Les exigences « plus tard » ne sont dans aucun jalon.
- Nom de jalon : ce que l'on peut faire, pas ce que l'on a codé (« Faire les courses à plusieurs », pas « Synchronisation »).

## Tranches

Une tranche est le plus petit morceau qui se vérifie seul dans l'application qui tourne, en une session de travail.

- **Verticale** : elle traverse écran, logique et données pour un comportement visible. Jamais « toute la base de données » puis « tous les écrans ».
- **La première est de type `socle`** : le projet démarre, affiche l'accueil avec le design, ses outils de vérification tournent (voir « Créer le socle » dans la fiche de stack).
- **Complexité** de 1 à 10. Au-dessus de 6, redécoupe : le contrôle refusera. Repères : 2 = un écran statique ; 4 = un formulaire avec enregistrement et validation ; 6 = deux écrans liés avec une règle métier ; plus = trop gros.
- 8 à 15 tranches pour une première application. Beaucoup plus : l'application est trop grosse pour une première version, propose d'en reporter.
- **Dépendances** : seulement celles qui sont réelles (« a besoin que l'article existe »). Moins il y en a, plus il reste de travail faisable quand une tranche est bloquée.
- Chaque écran du PRD et chaque exigence indispensable ou importante est réalisé par au moins une tranche. Les états d'un écran (vide, erreur) vont avec la tranche de cet écran.

## Format de `projet/taches.json`

```json
{
  "version": 1,
  "verrouille": false,
  "empreinte": null,
  "jalons": [
    { "n": 1, "nom": "Faire les courses à plusieurs", "description": "Ajouter, cocher et vider la liste depuis plusieurs téléphones." }
  ],
  "tranches": [
    {
      "id": "T-01",
      "titre": "Socle : l'application démarre et affiche l'accueil",
      "type": "socle",
      "jalon": 1,
      "exigences": [],
      "ecrans": ["entree"],
      "dependances": [],
      "complexite": 4,
      "preuve": "npm run verifier",
      "depense": "aucune",
      "criteres": [
        "npm run verifier passe.",
        "L'accueil affiche le titre de l'application avec les couleurs et polices du design.",
        "tests/e2e/socle.spec.ts ouvre l'accueil et vérifie le titre."
      ]
    }
  ]
}
```

| Champ | Règle |
|---|---|
| `id` | `T-01`, `T-02`… dans l'ordre de construction, sans trou. |
| `type` | `socle` (mise en place), `fonctionnalite` (comportement visible), `retouche` (correction, finition), `humain` (action que seule la personne peut faire). |
| `exigences` | Numéros `E-NN` du PRD que la tranche réalise. |
| `ecrans` | Identifiants d'écran construits ou modifiés. |
| `preuve` | La commande qui prouve que ça marche, relancée par `appforge taches valider`. En général `npm run verifier` (toute la suite : on voit aussi les régressions). Vide pour le type `humain`. |
| `depense` | `aucune`, ou le coût hors abonnement Claude en clair (« compte Apple développeur : 99 $ par an »). Une dépense arrête la construction jusqu'à l'accord. |
| `criteres` | 2 à 5 phrases observables, tirées des lignes « Vérifiable quand » du PRD et de la maquette. Au moins un critère nomme le fichier de test attendu. C'est sur eux que l'évaluateur juge. |

Ne pas écrire `statut` ni `essais` : `appforge taches verrouiller` les ajoute.

## Tranches de type `humain`

Pour ce que Claude ne peut ni ne doit faire : créer un compte, saisir une clé dans `.env`, essayer sur son téléphone, accepter une dépense. Écris des critères qui sont des instructions pas à pas pour la personne. Place-les le plus tard possible, et fais que le reste n'en dépende pas : en attendant la clé, le service est simulé, la construction continue.

## Erreurs fréquentes

- Tranche « mettre en place la base de données » sans rien de visible → à fusionner dans la première fonctionnalité qui s'en sert.
- Critère invérifiable (« l'interface est agréable ») → le remplacer par ce qu'on voit.
- Tout dépend de tout → revoir les dépendances.
- Dernier jalon fourre-tout → s'il n'apporte rien d'essayable, ce n'est pas un jalon.
