#!/usr/bin/env bash
# Contrôle de l'ordinateur, en lecture seule : ne modifie et n'installe rien.
#   appforge verifier-env [--mobile]
# Chaque ligne : [OK] / [MANQUE] (indispensable) / [CONSEILLÉ] / [OPTIONNEL] / [ATTENTION] / [INFO]
# Code de sortie : 0 si tout l'indispensable est là, 1 sinon.
set -u
mobile=0; [ "${1:-}" = "--mobile" ] && mobile=1
manque=0
a() { command -v "$1" >/dev/null 2>&1; }
ligne() { printf '%-12s %-22s %s\n' "$1" "$2" "$3"; }

systeme="$(uname -s 2>/dev/null || echo inconnu)"
case "$systeme" in
  Linux) if grep -qi microsoft /proc/version 2>/dev/null; then os="wsl"; else os="linux"; fi ;;
  Darwin) os="macos" ;;
  MINGW*|MSYS*|CYGWIN*) os="windows" ;;
  *) os="autre" ;;
esac
# Commande d'installation adaptée au système (simple conseil, jamais exécutée ici).
installer() {
  case "$os" in
    macos) echo "brew install $2" ;;
    linux|wsl)
      if a apt-get; then echo "sudo apt-get install -y $1"
      elif a dnf; then echo "sudo dnf install -y $1"
      elif a pacman; then echo "sudo pacman -S $1"
      else echo "installer le paquet « $1 » avec le gestionnaire de ton système"; fi ;;
    *) echo "voir la documentation de $1" ;;
  esac
}

echo "== Système =="
ligne "[INFO]" "Système" "$os ($systeme $(uname -m 2>/dev/null))"
if [ "$os" = "windows" ]; then
  ligne "[ATTENTION]" "Windows sans WSL" "le pilote automatique et le serveur d'essai demandent WSL (https://learn.microsoft.com/windows/wsl/install). Le reste fonctionne."
fi

echo "== Indispensable =="
if a node; then
  v="$(node -p 'process.versions.node')"; maj="${v%%.*}"
  if [ "$maj" -ge 22 ]; then ligne "[OK]" "Node.js" "version $v"
  else ligne "[MANQUE]" "Node.js" "version $v trop ancienne : il faut la 22 ou plus (https://nodejs.org)"; manque=1; fi
else ligne "[MANQUE]" "Node.js" "absent : installer la version LTS depuis https://nodejs.org"; manque=1; fi
if a npm; then ligne "[OK]" "npm" "version $(npm --version 2>/dev/null)"; else ligne "[MANQUE]" "npm" "absent : il est fourni avec Node.js"; manque=1; fi
if a git; then
  ligne "[OK]" "git" "$(git --version | sed 's/git version //')"
  if [ -z "$(git config --get user.name 2>/dev/null)" ] || [ -z "$(git config --get user.email 2>/dev/null)" ]; then
    ligne "[ATTENTION]" "git : identité" "nom ou adresse non réglés : git config --global user.name \"Ton nom\" && git config --global user.email \"toi@exemple.com\""
  fi
else ligne "[MANQUE]" "git" "absent : $(installer git git)"; manque=1; fi
if a claude; then ligne "[OK]" "Claude Code" "$(claude --version 2>/dev/null | head -n 1)"; else ligne "[ATTENTION]" "Claude Code" "commande « claude » introuvable dans ce terminal : le pilote automatique en a besoin"; fi

echo "== Sécurité (bac à sable) =="
case "$os" in
  linux|wsl)
    if a bwrap; then ligne "[OK]" "bubblewrap" "présent"; else ligne "[CONSEILLÉ]" "bubblewrap" "absent : $(installer bubblewrap bubblewrap) — sans lui, Claude n'est pas enfermé dans le dossier du projet"; fi
    if a socat; then ligne "[OK]" "socat" "présent"; else ligne "[CONSEILLÉ]" "socat" "absent : $(installer socat socat) — nécessaire au bac à sable"; fi ;;
  macos) ligne "[OK]" "Bac à sable" "intégré à macOS (Seatbelt), rien à installer" ;;
  *) ligne "[ATTENTION]" "Bac à sable" "non disponible sur ce système : Claude demandera plus souvent ta permission" ;;
esac
if [ -n "${ANTHROPIC_API_KEY:-}" ] || [ -n "${ANTHROPIC_AUTH_TOKEN:-}" ]; then
  ligne "[ATTENTION]" "Clé API Anthropic" "une clé est présente dans ce terminal : elle serait facturée à l'usage. Le pilote automatique la retire de lui-même pour rester sur ton abonnement."
else ligne "[OK]" "Clé API Anthropic" "aucune clé dans ce terminal : l'abonnement sera utilisé"; fi

echo "== Voir l'application (web) =="
nav=""
for d in "${PLAYWRIGHT_BROWSERS_PATH:-}" "$HOME/.cache/ms-playwright" "$HOME/Library/Caches/ms-playwright" "/opt/pw-browsers"; do
  [ -n "$d" ] && [ -d "$d" ] && ls "$d" 2>/dev/null | grep -qi chromium && { nav="$d"; break; }
done
if [ -n "$nav" ]; then ligne "[OK]" "Navigateur de test" "Chromium pour Playwright trouvé ($nav)"
else ligne "[CONSEILLÉ]" "Navigateur de test" "absent : il sera installé dans le projet au premier besoin (npx playwright install chromium), avec ton accord"; fi

echo "== Application mobile (optionnel) =="
if [ "$mobile" = 1 ] || a adb || a maestro; then
  if a adb; then ligne "[OK]" "adb (Android)" "présent"; else ligne "[OPTIONNEL]" "adb (Android)" "absent : sans émulateur Android, l'app est vérifiée dans le navigateur et sur ton téléphone avec Expo Go"; fi
  if [ "$os" = "linux" ] || [ "$os" = "wsl" ]; then
    if [ -r /dev/kvm ] && [ -w /dev/kvm ]; then ligne "[OK]" "KVM" "accélération disponible pour l'émulateur"; else ligne "[OPTIONNEL]" "KVM" "indisponible : l'émulateur Android serait trop lent"; fi
  fi
  if a java; then ligne "[OK]" "Java" "$(java -version 2>&1 | grep -i version | head -n 1)"; else ligne "[OPTIONNEL]" "Java 17+" "absent : nécessaire seulement pour Maestro (parcours rejoués sur émulateur)"; fi
  if a maestro; then ligne "[OK]" "Maestro" "présent"; else ligne "[OPTIONNEL]" "Maestro" "absent : https://maestro.dev — seulement utile avec un émulateur Android"; fi
  case "$os" in
    macos) if a xcrun && xcrun simctl help >/dev/null 2>&1; then ligne "[OK]" "Simulateur iPhone" "disponible (Xcode)"; else ligne "[OPTIONNEL]" "Simulateur iPhone" "Xcode absent : essai sur un vrai iPhone avec Expo Go"; fi ;;
    *) ligne "[INFO]" "Simulateur iPhone" "n'existe que sur Mac : essai sur un vrai iPhone avec Expo Go" ;;
  esac
else
  ligne "[INFO]" "Mobile" "non vérifié en détail (relancer avec --mobile pour une application mobile)"
fi

echo "== Pilote automatique (optionnel) =="
if [ -f "$HOME/.config/appforge/telegram.env" ]; then ligne "[OK]" "Telegram" "configuration trouvée (~/.config/appforge/telegram.env)"
else ligne "[OPTIONNEL]" "Telegram" "non configuré : les nouvelles du pilote restent dans le journal (/plugin-appforge:pilote telegram pour le régler)"; fi
if a curl; then ligne "[OK]" "curl" "présent"; else ligne "[OPTIONNEL]" "curl" "absent : nécessaire seulement pour Telegram ($(installer curl curl))"; fi

echo "== Bilan =="
if [ "$manque" = 0 ]; then echo "Tout l'indispensable est là."; else echo "Il manque des éléments indispensables (lignes [MANQUE])."; fi
exit "$manque"
