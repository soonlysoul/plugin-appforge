#!/usr/bin/env bash
# Démarre, surveille et arrête un serveur local (l'application ou la maquette).
#   appforge serveur demarrer [--nom app] [--commande "npm run dev"] [--port N] [--chemin /] [--attente 90]
#   appforge serveur demarrer --maquette        sert projet/maquette
#   appforge serveur etat [--nom app]
#   appforge serveur url [--nom app]
#   appforge serveur arreter [--nom app | --tous]
# La commande reçoit le port dans la variable PORT ; « {PORT} » dans la commande est remplacé.
set -u

ici="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
action="${1:-aide}"; shift || true
nom="app"; commande=""; port=""; chemin="/"; attente=90; maquette=0; tous=0
while [ $# -gt 0 ]; do
  case "$1" in
    --nom) nom="$2"; shift 2 ;;
    --commande) commande="$2"; shift 2 ;;
    --port) port="$2"; shift 2 ;;
    --chemin) chemin="$2"; shift 2 ;;
    --attente) attente="$2"; shift 2 ;;
    --maquette) maquette=1; nom="maquette"; shift ;;
    --tous) tous=1; shift ;;
    *) echo "Option inconnue : $1" >&2; exit 2 ;;
  esac
done
case "$nom" in *[!a-z0-9-]*|"") echo "Nom invalide : $nom" >&2; exit 2 ;; esac

# Racine du projet : on remonte jusqu'à trouver projet/etat.json.
racine="$PWD"
while [ ! -f "$racine/projet/etat.json" ]; do
  [ "$racine" = "/" ] && { echo "Erreur : ce dossier n'est pas un projet appforge." >&2; exit 1; }
  racine="$(dirname "$racine")"
done
journal="$racine/projet/journal"; mkdir -p "$journal"
fpid="$journal/serveur-$nom.pid"; fport="$journal/serveur-$nom.port"; flog="$journal/serveur-$nom.log"

port_libre() { node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'; }
repond() { node -e 'const c=new AbortController();setTimeout(()=>c.abort(),3000);fetch(process.argv[1],{signal:c.signal,redirect:"manual"}).then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))' "$1" 2>/dev/null; }
vivant() { [ -f "$fpid" ] && kill -0 "$(cat "$fpid")" 2>/dev/null; }

arreter_un() {
  local p="$1" n pid
  n="$(basename "$p" .pid)"; n="${n#serveur-}"
  pid="$(cat "$p" 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    # On arrête tout le groupe de processus (npm lance souvent des enfants).
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.3; done
    kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
    echo "Serveur « $n » arrêté."
  else
    echo "Serveur « $n » : déjà arrêté."
  fi
  rm -f "$p" "$journal/serveur-$n.port"
}

case "$action" in
  demarrer)
    if vivant; then
      url="http://127.0.0.1:$(cat "$fport")$chemin"
      echo "Serveur « $nom » déjà démarré : $url"; exit 0
    fi
    rm -f "$fpid" "$fport"
    [ -n "$port" ] || port="$(port_libre)"
    if [ "$maquette" = 1 ]; then
      [ -d "$racine/projet/maquette" ] || { echo "Erreur : pas de dossier projet/maquette." >&2; exit 1; }
      commande="node \"$ici/maquette-serveur.mjs\" --dossier \"$racine/projet/maquette\" --port {PORT}"
    fi
    [ -n "$commande" ] || commande="npm run dev"
    commande="${commande//\{PORT\}/$port}"
    : > "$flog"
    # Lancement détaché dans son propre groupe de processus (portable : pas de « setsid » sur macOS).
    PORT="$port" node -e '
      const { spawn } = require("node:child_process");
      const fs = require("node:fs");
      const [commande, cwd, log, fpid] = process.argv.slice(1);
      const sortie = fs.openSync(log, "a");
      const enfant = spawn(commande, { cwd, shell: true, detached: true, stdio: ["ignore", sortie, sortie] });
      fs.writeFileSync(fpid, String(enfant.pid));
      enfant.unref();
    ' "$commande" "$racine" "$flog" "$fpid"
    echo "$port" > "$fport"
    url="http://127.0.0.1:$port$chemin"
    i=0
    while [ "$i" -lt "$attente" ]; do
      if repond "$url"; then echo "Serveur « $nom » démarré : $url"; echo "Journal : projet/journal/serveur-$nom.log"; exit 0; fi
      if ! vivant; then
        echo "Erreur : le serveur « $nom » s'est arrêté au démarrage. Dernières lignes du journal :" >&2
        tail -n 20 "$flog" >&2; rm -f "$fpid" "$fport"; exit 1
      fi
      sleep 1; i=$((i+1))
    done
    echo "Erreur : le serveur « $nom » ne répond pas après ${attente}s sur $url. Dernières lignes du journal :" >&2
    tail -n 20 "$flog" >&2
    arreter_un "$fpid" >/dev/null; exit 1
    ;;
  etat)
    if vivant; then
      url="http://127.0.0.1:$(cat "$fport")$chemin"
      if repond "$url"; then echo "Serveur « $nom » : démarré et répond sur $url"; else echo "Serveur « $nom » : démarré mais ne répond pas sur $url"; exit 1; fi
    else
      echo "Serveur « $nom » : arrêté."; rm -f "$fpid" "$fport"; exit 3
    fi
    ;;
  url)
    vivant || { echo "Serveur « $nom » arrêté." >&2; exit 3; }
    echo "http://127.0.0.1:$(cat "$fport")$chemin"
    ;;
  arreter)
    if [ "$tous" = 1 ]; then
      trouve=0
      for p in "$journal"/serveur-*.pid; do [ -e "$p" ] || continue; trouve=1; arreter_un "$p"; done
      [ "$trouve" = 1 ] || echo "Aucun serveur à arrêter."
    else
      [ -f "$fpid" ] && arreter_un "$fpid" || echo "Serveur « $nom » : déjà arrêté."
    fi
    ;;
  *)
    sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
    ;;
esac
