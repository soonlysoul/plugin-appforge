// Garde-fou d'architecture (dependency-cruiser). Vérifié par « npm run architecture ».
// Règles : une fonctionnalité n'utilise une autre fonctionnalité que par son index ;
// le code partagé n'importe aucune fonctionnalité ; pas de dépendances en boucle.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: 'pas-de-cycle', comment: 'Deux fichiers ne doivent pas dépendre l\'un de l\'autre en boucle.', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'fonctionnalite-via-index-seulement',
      comment: 'Une fonctionnalité n\'utilise une autre fonctionnalité que par son index.ts public.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/([^/]+)/', pathNot: ['^src/features/$1/', '^src/features/[^/]+/index\\.(ts|tsx)$'] },
    },
    {
      name: 'ecrans-via-index-seulement',
      comment: 'Un écran utilise une fonctionnalité par son index.ts public.',
      severity: 'error',
      from: { path: '^src/app/' },
      to: { path: '^src/features/[^/]+/', pathNot: '^src/features/[^/]+/index\\.(ts|tsx)$' },
    },
    { name: 'partage-n-importe-pas-les-fonctionnalites', comment: 'Le code partagé ne dépend d\'aucune fonctionnalité ni d\'aucun écran.', severity: 'error', from: { path: '^src/(shared|data)/' }, to: { path: '^src/(features|app)/' } },
    { name: 'fonctionnalite-n-importe-pas-les-ecrans', severity: 'error', from: { path: '^src/features/' }, to: { path: '^src/app/' } },
    { name: 'pas-d-import-introuvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(\\.next|\\.expo|dist|build|node_modules/\\.cache)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types', 'react-native'],
      extensions: ['.web.tsx', '.web.ts', '.ios.tsx', '.native.tsx', '.tsx', '.ts', '.js', '.jsx', '.json'],
    },
  },
};
