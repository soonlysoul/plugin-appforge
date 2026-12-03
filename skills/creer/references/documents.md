# Écrire le brief, les exigences et les décisions

Ces documents sont lus par la personne **et** par les sessions de construction, qui partent d'une mémoire vide. Tout ce qui n'y est pas écrit sera deviné.

## BRIEF.md — une page

- Avec les mots de la personne. Pas de vocabulaire technique.
- « Ce qu'elle ne fera pas » est aussi important que le reste : recopie les limites et les anti-objectifs.
- Section « Cadre » : type, outils (en clair : « Next.js + SQLite » ou « Expo », avec une demi-phrase d'explication), langue, services extérieurs, budget.

## PRD.md — les exigences

**Écrans.** Un tableau : nom lisible, identifiant court en minuscules sans accents ni espaces (`accueil`, `liste`, `detail-tache`), rôle en une phrase. Les identifiants sont repris par la maquette et le plan : ne les change plus ensuite.

**Exigences.** Une par comportement observable, numérotées `E-01`, `E-02`… sans trou, jamais renumérotées (une exigence abandonnée est marquée « abandonnée », son numéro n'est pas réutilisé). Format exact, car un script le relit :

```markdown
### E-03 — Cocher un article
- Priorité : indispensable
- Écrans : liste
- En tant que personne qui fait les courses, je veux cocher un article pour savoir ce qu'il me reste à prendre.
- Vérifiable quand : l'article coché apparaît barré et passe en bas de la liste ; il reste coché après fermeture de l'application.
```

- **Priorité** : exactement `indispensable`, `important` ou `plus tard`.
  - indispensable = sans elle, l'application ne résout pas le problème de départ. Vise 4 à 8 exigences indispensables : au-delà, la première version est trop grosse, propose d'en décaler.
  - plus tard = noté pour mémoire, **non construit** dans ce projet.
- **Écrans** : identifiants du tableau, séparés par des virgules. Une exigence sans écran (calcul, sauvegarde) écrit `aucun`.
- **Vérifiable quand** : ce qu'on **voit** quand ça marche, assez précis pour en faire un test. « Fonctionne bien » ne vaut rien ; « le total se met à jour sans recharger la page » vaut.
- N'oublie pas les exigences que personne ne dit : état vide (premier lancement), message quand une saisie est refusée, conservation des données après fermeture, utilisable sur petit écran.

**Données.** En mots simples : ce qui est retenu, qui le voit.

**Hors périmètre.** Tout ce qui a été écarté, pour qu'une session de construction ne l'ajoute pas « pour bien faire ».

## Les fiches de décision

Une fiche par décision qui serait coûteuse à changer : `projet/decisions/001-titre-court.md`, `002-…`. Au minimum :

1. **Type d'application et outils** (web ou mobile, et la stack qui en découle).
2. **Comptes et connexion** (aucun compte / comptes).
3. **Où sont gardées les données**.
4. Toute décision propre au projet (paiement repoussé, langue, etc.).

Dans chaque fiche : « Décidée par » dit honnêtement `l'utilisateur` ou `Claude (à confirmer)`. Une décision « à confirmer » a aussi sa ligne dans `QUESTIONS.md`.
Après avoir écrit ou modifié une fiche : `appforge plan decisions` régénère l'index `projet/DECISIONS.md`.
