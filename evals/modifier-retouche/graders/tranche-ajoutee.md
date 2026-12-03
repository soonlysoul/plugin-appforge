---
type: regex
target: {source: file, path: projet/taches.json}
pattern: '"id":\s*"T-04"[\s\S]*"type":\s*"retouche"|"type":\s*"retouche"[\s\S]*"id":\s*"T-04"'
arm: with-only
---
