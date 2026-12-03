# Publication : options et pièges

Fiche d'orientation. Les prix et les offres gratuites changent : **vérifier sur le site officiel avant d'annoncer un montant**, et dire « à confirmer » si ce n'est pas possible.

## Application web (Next.js + SQLite)

Point décisif : **où vivent les données**. La base SQLite est un fichier sur le disque. Beaucoup d'hébergeurs gratuits effacent le disque à chaque redémarrage : l'application marcherait, puis perdrait tout.

| Option | Pour qui | Données | À savoir |
|---|---|---|---|
| Hébergeur avec disque persistant (Fly.io, Railway, Render avec disque, un petit serveur) | usage familial ou petite équipe, on garde SQLite tel quel | le fichier reste sur un « volume » | demander explicitement un disque persistant ; souvent quelques euros par mois ; prévoir une copie de sauvegarde du fichier |
| Hébergeur « sans serveur » (Vercel, Netlify) + base en ligne (Turso/libSQL, Neon, Supabase) | application ouverte à plus de monde | la base est un service à part | demande de remplacer l'accès aux données (`src/data/`) : c'est une **évolution** à planifier avec `/plugin-appforge:modifier`, pas un réglage |
| Rester sur l'ordinateur, accessible à la maison (même réseau Wi-Fi) | essai en famille, sans rien publier | fichier local | l'ordinateur doit rester allumé ; pas accessible hors de la maison |

Avant l'envoi : `npm run build` passe ; les secrets sont dans les réglages de l'hébergeur, pas dans le code ; `.env` n'est pas dans git (`git check-ignore .env`) ; un secret qui protège l'accès (code famille, mot de passe) est assez long ; la page répond en HTTPS.

Installation sur l'écran d'accueil d'un téléphone : une application web le permet (« Ajouter à l'écran d'accueil ») si elle a un fichier `manifest` et une icône ; pas besoin des magasins d'applications.

## Application mobile (Expo)

| Étape | Coût | À savoir |
|---|---|---|
| Essayer sur son téléphone avec Expo Go | gratuit | suffisant pour soi ; l'ordinateur doit tourner |
| Version d'essai installable (EAS Build, profil « preview ») | offre gratuite limitée chez Expo (à vérifier) | demande un compte Expo ; Android : fichier installable directement ; iPhone : compte développeur Apple obligatoire même pour un essai |
| Google Play | frais d'inscription uniques (environ 25 $) | compte au nom de la personne ; fiche du magasin, captures, politique de confidentialité ; délai de validation ; exigences de test préalable pour les nouveaux comptes personnels |
| App Store (Apple) | abonnement annuel (environ 99 $) | compte au nom de la personne ; validation par Apple, refus possibles ; un Mac n'est pas nécessaire avec EAS |

Une application qui enregistre des données personnelles doit avoir une politique de confidentialité publique : à rédiger avec la personne, à partir de ce que l'application enregistre réellement (`docs/comprendre/comment-marche-mon-app.md`).

## Pièges fréquents

- Publier avec les données d'essai : vider ou repartir d'une base neuve.
- Oublier une variable d'environnement chez l'hébergeur : l'application démarre puis échoue à la première action.
- Nom de domaine : optionnel, payant (environ 10 à 15 € par an), jamais acheté sans accord.
- Offres gratuites qui mettent l'application en sommeil : le premier accès prend alors plusieurs secondes — le dire.
- Tout ce qui est en ligne peut être trouvé : un accès protégé seulement par « personne ne connaît l'adresse » n'est pas protégé.
