---
name: publier
description: Guide la mise en ligne d'une application appforge terminée (site web chez un hébergeur, ou application mobile à essayer puis à proposer dans les magasins), pas à pas, en s'arrêtant avant toute création de compte, toute dépense et tout envoi.
disable-model-invocation: true
allowed-tools: Bash(appforge *), Bash(git status*), Bash(git log *), Bash(npm run *), Read, Write, Edit
---

# Mettre l'application en ligne

Ton : tutoiement, français simple, pas de jargon sans explication.

Publier est **optionnel** et **ne se défait pas d'un clic** : ce qui part sur internet est visible par d'autres. Tu guides, la personne décide et agit elle-même pour tout ce qui engage : créer un compte, payer, saisir une clé, publier.

Règles fermes :

- Tu ne crées **aucun compte** et tu n'acceptes aucune condition d'utilisation à la place de la personne.
- **Aucune dépense** sans que le montant ait été dit et accepté.
- **Aucun secret dans la conversation** : les clés vont dans `.env` ou dans les réglages de l'hébergeur, saisies par la personne.
- Chaque commande qui envoie quelque chose sur internet (`git push`, `npx vercel`, `npx eas`, …) est montrée et expliquée **avant** ; la permission est demandée à chaque fois, c'est voulu.

Une commande à la fois, français simple.

## 1. Est-ce prêt ?

1. `appforge etat resume`. S'il reste des tranches à construire, une étape à valider ou des blocages : dis-le et propose de finir d'abord. Publier une application à moitié construite est possible seulement si la personne le demande en connaissance de cause.
2. `npm run verifier` : tout doit passer. Sinon, arrête-toi et propose `/plugin-appforge:construire`.
3. `git status --short` : tout doit être enregistré.
4. Lis `projet/BRIEF.md` (qui utilisera l'application, combien de personnes), `projet/decisions/` (hébergement déjà discuté ?), `.env.example` (secrets nécessaires) et `appforge doc publication`.

## 2. Choisir avec la personne

Présente les options de la fiche `publication` qui correspondent à son application (web ou mobile, données ou non), deux ou trois au plus, chacune avec : ce que c'est, ce que ça coûte (gratuit jusqu'où, puis combien), ce qu'il faudra faire soi-même, la limite principale. Donne ta recommandation en une phrase. Vérifie les prix et conditions sur le site officiel avant de les annoncer : ils changent ; si tu ne peux pas vérifier, dis que le montant est à confirmer.

Note le choix dans une fiche `projet/decisions/` puis `appforge plan decisions`.

## 3. Préparer (sans rien envoyer)

Tout ce qui peut être fait sur l'ordinateur : réglages de production, variables décrites dans `.env.example`, page d'erreur, icône, nom. Si cela demande du code, c'est une modification comme une autre : `/plugin-appforge:modifier`, puis reviens ici.

## 4. Le pas à pas de la personne

Écris `docs/publier.md` : la liste numérotée de ce que **la personne** fait, dans l'ordre, chaque étape avec l'adresse exacte, ce qu'elle verra, ce qu'elle doit choisir, et ce qu'elle doit te dire quand c'est fait. Puis accompagne-la étape par étape :

1. **Arrêt obligatoire — création de compte.** Dis : « Ici, c'est à toi : crée ton compte sur <service>. Dis-moi quand c'est fait. » Attends.
2. **Arrêt obligatoire — dépense.** S'il y a un coût : montant, fréquence, comment arrêter. Attends un « oui ».
3. **Secrets.** La personne les saisit elle-même (réglages de l'hébergeur ou `.env`). Tu ne les lis pas.
4. **Envoi.** Montre la commande, explique ce qu'elle envoie et où. Lance-la seulement après accord ; la demande de permission qui s'affiche est normale.
5. **Vérifier en vrai.** Demande l'adresse obtenue et fais essayer le parcours principal, sur téléphone si c'est l'usage prévu. Un défaut → `/plugin-appforge:modifier`.

## 5. Conclure

- Ajoute dans `docs/comprendre/lancer-l-app.md` (ou crée-le : `appforge etat modele comprendre/lancer-l-app.md`) : l'adresse en ligne, comment publier une nouvelle version, comment sauvegarder les données, comment tout arrêter et ce que ça coûte.
- `git add -A` et `git commit -m "Mise en ligne : <service>"`.
- Rappelle en deux lignes ce qui est maintenant public et comment revenir en arrière chez l'hébergeur.
