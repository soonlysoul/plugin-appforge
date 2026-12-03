#!/usr/bin/env bash
# Le terminal de l'environnement d'évaluation ne peut pas écrire : le dossier projet/ est donc créé d'avance.
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "$ICI/../../bin/appforge" etat init >/dev/null
