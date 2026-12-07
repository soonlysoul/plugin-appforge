#!/usr/bin/env node
// SessionStart, hook « à réveil » (asyncRewake) : quand une note de passation attend, fait repartir
// la session neuve sans que la personne ait rien à taper. Le hook sort avec le code 2 : Claude Code
// montre alors son texte à la session au repos, comme un rappel du système.
// Le texte ne donne que des faits. Il ne se fait jamais passer pour la personne : c'est la règle
// écrite dans AGENTS.md du projet, acceptée par elle, qui dit à la session de reprendre.
import { executer } from './commun.mjs';
import { ecrireEtat, lireEtat } from '../lib/projet.mjs';
import { doitReveiller, texteReveil, tracer } from '../lib/passation.mjs';

executer(async (entree, racine) => {
  const etat = lireEtat(racine);
  const d = doitReveiller({ etat, entree });
  if (!d.reveiller) return;
  const note = etat.passation.note;
  note.reveils = (note.reveils || 0) + 1; // plafond : une note ne réveille pas plus de trois fois
  ecrireEtat(racine, etat);
  tracer(racine, 'reveil', { session: entree.session_id || null, source: entree.source || null, raison: d.raison, numero: note.reveils });
  // Laisse à la session le temps d'être prête avant de la réveiller.
  const delai = Number(process.env.APPFORGE_REVEIL_DELAI_MS ?? 1500);
  await new Promise((ok) => setTimeout(ok, Number.isFinite(delai) && delai >= 0 ? delai : 1500));
  process.stderr.write(texteReveil(note, entree.source, { atelier: process.env.APPFORGE_ATELIER === '1', accordLe: etat.passation.accord_le || null }));
  process.exit(2);
});
