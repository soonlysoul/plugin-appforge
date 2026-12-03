// Petit projet d'essai avec du code et son analyse au format dependency-cruiser (partagé par plusieurs tests).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { projet } from './outils.mjs';

const ecrire = (d, f, contenu) => {
  mkdirSync(dirname(join(d, f)), { recursive: true });
  writeFileSync(join(d, f), contenu);
};
const dep = (resolved, extra = {}) => ({ module: '@/' + resolved, resolved, valid: true, ...extra });

/** Petit projet d'essai + analyse au format dependency-cruiser. */
export function projetAvecCode() {
  const d = projet();
  ecrire(d, 'src/app/page.tsx', 'import { Entree } from "@/features/entree";\nexport default () => <Entree />;');
  ecrire(d, 'src/app/layout.tsx', 'export default ({children}) => children;');
  ecrire(d, 'src/app/liste/page.tsx', 'import { Liste } from "@/features/liste";\nexport default () => <Liste />;');
  ecrire(d, 'src/app/(reglages)/profil/[id]/page.tsx', 'export default () => <a href="/liste">Retour</a>;');
  ecrire(d, 'src/features/entree/index.ts', 'export * from "./Entree";');
  ecrire(d, 'src/features/entree/Entree.tsx', 'import { redirect } from "next/navigation";\nexport const Entree = () => { redirect("/liste"); };');
  ecrire(d, 'src/features/entree/feature.json', JSON.stringify({ id: 'entree', nom: 'Entrer avec le code', resume: 'On tape le code famille pour ouvrir la liste.', explications: { simple: 'Comme la clé de la maison.', detaille: 'Le code est comparé côté serveur.' }, ouModifier: [{ quoi: 'Le message d\'erreur', fichier: 'src/features/entree/Entree.tsx' }], tests: [], exigences: ['E-01'] }));
  ecrire(d, 'src/features/liste/index.ts', 'export * from "./Liste";');
  ecrire(d, 'src/features/liste/Liste.tsx', 'export const Liste = () => null;');
  ecrire(d, 'src/data/produits.ts', 'export const lire = () => [];');
  ecrire(d, 'src/data/db.ts', 'export const db = {};');
  const depcruise = {
    summary: { totalCruised: 9, violations: [] },
    modules: [
      { source: 'src/app/page.tsx', dependencies: [dep('src/features/entree/index.ts')] },
      { source: 'src/app/layout.tsx', dependencies: [] },
      { source: 'src/app/liste/page.tsx', dependencies: [dep('src/features/liste/index.ts')] },
      { source: 'src/app/(reglages)/profil/[id]/page.tsx', dependencies: [] },
      { source: 'src/features/entree/index.ts', dependencies: [dep('src/features/entree/Entree.tsx')] },
      { source: 'src/features/entree/Entree.tsx', dependencies: [dep('src/features/liste/Liste.tsx', { valid: false, rules: [{ name: 'pas-d-interne', severity: 'error' }] })] },
      { source: 'src/features/liste/index.ts', dependencies: [dep('src/features/liste/Liste.tsx')] },
      { source: 'src/features/liste/Liste.tsx', dependencies: [dep('src/data/produits.ts'), { module: 'stripe', resolved: 'node_modules/stripe/esm/index.js', valid: true }, { module: 'react', resolved: 'node_modules/react/index.js', valid: true }] },
      { source: 'src/data/produits.ts', dependencies: [dep('src/data/db.ts')] },
    ],
  };
  writeFileSync(join(d, 'analyse.json'), JSON.stringify(depcruise));
  return { d, depcruise };
}
