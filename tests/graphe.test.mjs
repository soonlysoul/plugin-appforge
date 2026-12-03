import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge } from './outils.mjs';
import { boiteDe, construire, routeDe } from '../scripts/graphe.mjs';

import { projetAvecCode } from './exemple-code.mjs';

test('graphe : adresses des écrans (Next.js et Expo)', () => {
  assert.equal(routeDe('src/app/page.tsx', 'nextjs-sqlite'), '/');
  assert.equal(routeDe('src/app/(reglages)/profil/[id]/page.tsx', 'nextjs-sqlite'), '/profil/[id]');
  assert.equal(routeDe('src/app/layout.tsx', 'nextjs-sqlite'), null);
  assert.equal(routeDe('src/app/index.tsx', 'expo'), '/');
  assert.equal(routeDe('src/app/(tabs)/liste.tsx', 'expo'), '/liste');
  assert.equal(routeDe('src/app/_layout.tsx', 'expo'), null);
  assert.equal(routeDe('src/app/+not-found.tsx', 'expo'), null);
  assert.equal(boiteDe('node_modules/react/index.js'), null);
  assert.equal(boiteDe('node_modules/@supabase/supabase-js/dist/x.js').id, 'service:Supabase');
  assert.equal(boiteDe('src/app/api/produits/route.ts', 'nextjs-sqlite').id, 'commun:api');
});

test('graphe : boîtes et flèches viennent du code, textes des fiches', () => {
  const { d, depcruise } = projetAvecCode();
  const g = construire({ depcruise, racine: d, stack: 'nextjs-sqlite', prd: { ecrans: [{ id: 'liste', nom: 'La liste', role: 'Voir et cocher les produits' }] }, nomApp: 'Essai' });
  const ids = g.noeuds.map((n) => n.id);
  assert.deepEqual(ids, ['ecran:/', 'ecran:/liste', 'ecran:/profil/[id]', 'fonctionnalite:entree', 'fonctionnalite:liste', 'donnee:db', 'donnee:produits', 'service:Paiement (Stripe)', 'commun:habillage']);
  const n = (id) => g.noeuds.find((x) => x.id === id);
  assert.equal(n('fonctionnalite:entree').nom, 'Entrer avec le code');
  assert.equal(n('fonctionnalite:entree').aRelire, true); // pas encore d'empreinte
  assert.equal(n('ecran:/liste').nom, 'La liste');
  assert.equal(n('fonctionnalite:liste').aRelire, true); // pas de fiche
  const lien = (de, vers) => g.liens.find((l) => l.de === de && l.vers === vers);
  assert.ok(lien('ecran:/', 'fonctionnalite:entree'));
  assert.ok(lien('fonctionnalite:liste', 'donnee:produits'));
  assert.ok(lien('fonctionnalite:liste', 'service:Paiement (Stripe)'));
  assert.equal(lien('fonctionnalite:entree', 'fonctionnalite:liste').valide, false);
  assert.deepEqual(lien('fonctionnalite:entree', 'fonctionnalite:liste').regles, ['pas-d-interne']);
  // navigation devinée : lien direct d'un écran, et redirection faite par une fonctionnalité affichée par un écran
  assert.equal(lien('ecran:/profil/[id]', 'ecran:/liste').provenance, 'deduit');
  assert.equal(lien('ecran:/', 'ecran:/liste').type, 'navigue');
  assert.ok(!g.liens.some((l) => l.de === l.vers));
});

test('graphe : refuse de produire une carte si rien n\'a été analysé', () => {
  const { d } = projetAvecCode();
  assert.throws(() => construire({ depcruise: { summary: { totalCruised: 0 }, modules: [] }, racine: d }), /Aucun fichier analysé/);
  writeFileSync(join(d, 'vide.json'), JSON.stringify({ summary: { totalCruised: 0 }, modules: [] }));
  const r = appforge(d, ['graphe', '--depuis', 'vide.json']);
  assert.equal(r.code, 2);
  assert.ok(!existsSync(join(d, 'docs', 'comprendre', 'graphe.html')));
});

test('graphe : commande complète, page autonome, fiches « à relire » puis à jour', () => {
  const { d } = projetAvecCode();
  mkdirSync(join(d, 'docs', 'comprendre'), { recursive: true });
  writeFileSync(join(d, 'docs', 'comprendre', 'textes.json'), JSON.stringify({ 'donnee:produits': { nom: 'Les produits', resume: 'Chaque produit de la liste, coché ou non.' } }));
  const r = appforge(d, ['graphe', '--depuis', 'analyse.json']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /3 écran\(s\), 2 fonctionnalité\(s\), 2 donnée\(s\), 1 service\(s\)/);
  assert.match(r.out, /1 lien\(s\) enfreignent/);
  const html = readFileSync(join(d, 'docs', 'comprendre', 'graphe.html'), 'utf8');
  assert.ok(!html.includes('__DONNEES__') && !html.includes('{{NOM}}'));
  assert.ok(!/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!www\.w3\.org)/.test(html), 'la page ne doit dépendre d\'aucune ressource extérieure');
  const g = JSON.parse(readFileSync(join(d, 'docs', 'comprendre', 'graphe.json'), 'utf8'));
  assert.equal(g.noeuds.find((n) => n.id === 'donnee:produits').nom, 'Les produits');
  assert.match(appforge(d, ['graphe', 'a-relire']).out, /entree/);
  appforge(d, ['graphe', 'empreintes']);
  assert.match(appforge(d, ['graphe', 'a-relire']).out, /Toutes les fiches sont à jour|liste/);
  appforge(d, ['graphe', '--depuis', 'analyse.json']);
  const g2 = JSON.parse(readFileSync(join(d, 'docs', 'comprendre', 'graphe.json'), 'utf8'));
  assert.equal(g2.noeuds.find((n) => n.id === 'fonctionnalite:entree').aRelire, false);
  writeFileSync(join(d, 'src/features/entree/Entree.tsx'), 'export const Entree = () => "changé";');
  assert.match(appforge(d, ['graphe', 'a-relire']).out, /entree/);
});
