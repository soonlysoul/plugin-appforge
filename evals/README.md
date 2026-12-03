# Évaluations du plugin

Six cas qui vérifient le comportement des commandes sur un petit projet d'essai (`commun/projet.sh`).

```bash
claude plugin eval . --scaffold --trust-plugin --allow-tools "Bash(appforge *)" "Bash(git status*)" "Bash(git log *)" "Bash(git init*)" "Bash(ls *)" Write Edit
```

- `--scaffold` est nécessaire : chaque cas fabrique son projet d'essai avant de commencer.
- Les cas qui utilisent le terminal demandent le bac à sable (sous Linux : `bubblewrap` et `socat`). Sans lui, seul `expliquer-donnees` peut tourner.
- Un seul cas : ajouter `--case expliquer-donnees`. Une seule passe : `--runs 1`.

Limite de l'outil d'évaluation : son terminal ne peut pas écrire dans le dossier de travail. Les cas vérifient donc les décisions et les fichiers écrits par l'outil d'écriture ; l'inscription d'une tranche au plan (`appforge taches ajouter`) est couverte par les tests des scripts (`npm test`) et par les essais réels.
