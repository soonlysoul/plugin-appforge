#!/usr/bin/env bash
# Fabrique, dans le dossier courant, un petit projet appforge d'essai pour les évaluations.
#   projet.sh <racine-du-plugin> [en-cours]
set -euo pipefail
PLUGIN="$1"; VARIANTE="${2:-}"
AF=(node "$PLUGIN/bin/appforge")
git init -q . 2>/dev/null || true
git config user.email eval@example.com; git config user.name Eval
"${AF[@]}" etat init --nom "Carnet de recettes" >/dev/null
"${AF[@]}" etat ecrire type web >/dev/null
"${AF[@]}" etat ecrire stack nextjs-sqlite >/dev/null
cat > projet/PRD.md <<'PRD'
# Exigences — Carnet de recettes

## Écrans
| Écran | Identifiant | Rôle |
|---|---|---|
| Les recettes | recettes | Voir la liste des recettes et en ajouter une |

## Exigences

### E-01 — Ajouter une recette
- Priorité : indispensable
- Écrans : recettes
- Vérifiable quand : après avoir saisi un titre et cliqué sur « Ajouter », la recette apparaît dans la liste et y reste après rechargement.

### E-02 — Supprimer une recette
- Priorité : importante
- Écrans : recettes
- Vérifiable quand : après avoir cliqué sur « Supprimer » puis confirmé, la recette n'est plus dans la liste.
PRD
cat > projet/taches.json <<'JSON'
{ "version": 1, "verrouille": false, "empreinte": null,
  "jalons": [ { "n": 1, "nom": "Tenir son carnet", "description": "Ajouter et supprimer des recettes." } ],
  "tranches": [
    { "id": "T-01", "titre": "Socle : l'application démarre et affiche le carnet", "type": "socle", "jalon": 1, "exigences": [], "ecrans": ["recettes"], "dependances": [], "complexite": 3, "preuve": "node -e \"process.exit(0)\"", "depense": "aucune", "criteres": ["L'accueil affiche « Carnet de recettes »."] },
    { "id": "T-02", "titre": "Ajouter une recette", "type": "fonctionnalite", "jalon": 1, "exigences": ["E-01"], "ecrans": ["recettes"], "dependances": ["T-01"], "complexite": 4, "preuve": "node -e \"process.exit(0)\"", "depense": "aucune", "criteres": ["Une recette ajoutée apparaît dans la liste."] },
    { "id": "T-03", "titre": "Supprimer une recette", "type": "fonctionnalite", "jalon": 1, "exigences": ["E-02"], "ecrans": ["recettes"], "dependances": ["T-02"], "complexite": 3, "preuve": "node -e \"process.exit(0)\"", "depense": "aucune", "criteres": ["Une recette supprimée disparaît de la liste."] }
  ] }
JSON
"${AF[@]}" taches verrouiller >/dev/null
"${AF[@]}" etat ecrire plan.verrouille true >/dev/null
"${AF[@]}" etat etape construction >/dev/null
mkdir -p src/app src/features/recettes src/data docs/comprendre projet/evaluations
cat > src/app/page.tsx <<'TSX'
import { Recettes } from '@/features/recettes';
export default function Page() { return <Recettes />; }
TSX
cat > src/features/recettes/index.ts <<'TS'
export { Recettes } from './Recettes';
TS
cat > src/features/recettes/Recettes.tsx <<'TSX'
import { lireRecettes } from '@/data/recettes';
export function Recettes() {
  const recettes = lireRecettes();
  return (<main><h1>Carnet de recettes</h1><form><input name="titre" aria-label="Titre" /><button>Ajouter</button></form>
    <ul>{recettes.map((r) => <li key={r.id}>{r.titre}</li>)}</ul></main>);
}
TSX
cat > src/data/recettes.ts <<'TS'
import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync(process.env.DATABASE_FILE ?? './data/app.db');
db.exec('CREATE TABLE IF NOT EXISTS recettes (id INTEGER PRIMARY KEY, titre TEXT NOT NULL)');
export const lireRecettes = () => db.prepare('SELECT id, titre FROM recettes ORDER BY id DESC').all() as { id: number; titre: string }[];
TS
cat > src/features/recettes/feature.json <<'JSON'
{ "id": "recettes", "nom": "Le carnet de recettes", "resume": "Voir ses recettes et en ajouter une.",
  "exigences": ["E-01"], "ecrans": ["recettes"], "donnees": ["les recettes (titre)"],
  "explications": { "simple": "Comme un classeur : chaque recette est une fiche qu'on range dedans.", "detaille": "Les recettes sont rangées dans un fichier de base de données sur l'ordinateur qui fait tourner l'application (data/app.db)." },
  "ouModifier": [ { "quoi": "Le texte du bouton « Ajouter »", "fichier": "src/features/recettes/Recettes.tsx" } ],
  "tests": [], "decisions": [] }
JSON
cat > docs/comprendre/comment-marche-mon-app.md <<'MD'
# Comment marche mon application

## En deux phrases
Le carnet garde les recettes de famille. On les voit en liste et on peut en ajouter.

## Où sont mes données
Les recettes sont enregistrées dans un seul fichier, `data/app.db`, sur l'ordinateur qui fait tourner l'application. Rien n'est envoyé sur internet. Pour les sauvegarder, il suffit de copier ce fichier.
MD
valider() { "${AF[@]}" taches demarrer "$1" >/dev/null; printf '# Évaluation — %s\n\n- Verdict : accepté\n' "$1" > "projet/evaluations/$1.md"; "${AF[@]}" taches valider "$1" >/dev/null; }
valider T-01
if [ "$VARIANTE" = "en-cours" ]; then "${AF[@]}" taches demarrer T-02 >/dev/null; else valider T-02; fi
git add -A; git commit -qm "Projet d'essai"
