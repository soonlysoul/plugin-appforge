# Le terrain à couvrir

Un territoire à explorer, pas une liste à lire. L'ordre s'adapte à la conversation ; seul le premier sujet est fixe.
Chaque sujet a une **clé** : c'est sous cette clé que la réponse est enregistrée (`appforge etat ecrire interview.reponses.<clé> "…"`).
Un sujet est « couvert » quand sa clé existe dans `reponses` (elle l'a dit) ou dans `propositions` (tu l'as décidé).

| Clé | Ce qu'il faut comprendre | Indispensable ? | Pourquoi ça change ce qu'on construit |
|---|---|---|---|
| `pourquoi` | Le problème d'aujourd'hui : qu'est-ce qui gêne, qu'est-ce que la personne fait à la place, pourquoi maintenant. **Toujours la première question**, ouverte, sans exemples. | oui | Décide de ce qui est au centre de l'application. |
| `pour_qui` | Qui s'en sert, dans quelle situation (debout dans un magasin, au bureau…), seul ou à plusieurs, combien de personnes. | oui | Décide web ou mobile, connexion ou pas, partage ou pas. |
| `essentiel` | Les 3 à 6 choses que l'application doit permettre, la plus importante d'abord. | oui | Devient la liste des exigences indispensables. |
| `parcours` | Une utilisation typique racontée du début à la fin : « j'ouvre l'application, et ensuite ? ». | oui | Devient la liste des écrans. |
| `donnees` | Ce que l'application doit retenir ; qui voit quoi ; faut-il un compte personnel ; d'où viennent les informations de départ. | oui | Comptes, droits, sauvegarde : le plus cher à changer après coup. |
| `limites` | Ce qu'elle ne doit **pas** faire ; ce qui en ferait un échec même si tout fonctionne (trop compliquée, trop lente, trop de clics…). | oui | Évite de construire trop, fixe les priorités de design. |
| `inspirations` | Ce que la personne a vu ailleurs : aimé, détesté. Ambiance souhaitée en ses mots. | non | Nourrit la maquette. Une question, pas plus. |
| `cadre` | Appareil (ordinateur, téléphone, les deux), langue de l'application, services extérieurs déjà utilisés (paiement, agenda, courriels…), budget hors abonnement Claude. | oui | Décide des outils et des tranches qui demandent un compte ou une dépense. |
| `reussite` | À quoi elle saura, dans un mois, que l'application lui sert. | non | Donne le parcours de démonstration du premier jalon. |
| `nom` | Le nom de l'application (provisoire accepté). | non | Propose-en un si elle n'en a pas. |

## Ce qui ne se demande jamais

- Les outils techniques, la base de données, l'hébergement : tu décides (fiche `appforge doc stacks`), tu annonces.
- L'organisation des fichiers, les tests, la méthode de travail.
- Les détails d'un écran : c'est le rôle de la maquette, où il est plus facile de réagir à quelque chose qu'on voit.
- Ce qui n'est pas pour la première version : note-le en « plus tard » sans creuser.

## Décisions que tu prends et annonces

- **Web ou mobile.** Utilisation surtout assise devant un ordinateur, ou les deux sans besoin du téléphone hors connexion → application **web** (elle s'ouvre aussi sur téléphone dans le navigateur). Utilisation en déplacement, appareil photo, notifications, hors connexion → application **mobile**. Besoin réel des deux → une seule application qui fait les deux. C'est la seule décision d'outil que tu fais confirmer, en la décrivant par ses effets, pas par les noms d'outils.
- **Connexion.** Une seule personne sur un seul appareil → pas de compte au début. Plusieurs personnes ou plusieurs appareils → comptes nécessaires : dis-le, car cela ajoute du travail.
- **Langue des textes de l'application** : celle de la conversation, sauf indication contraire.

## Quand s'arrêter

Quand toutes les clés « indispensable » sont couvertes, ou quand la personne montre qu'elle veut avancer (« je te fais confiance », réponses très courtes) : décide le reste, note-le dans `propositions`, et passe aux documents.
