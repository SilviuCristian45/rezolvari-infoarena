#!/usr/bin/env bash
set -euo pipefail
umask 077

phase=${1:?} stage=${2:-} app=${3:?} port=${4:?} domain=${5:-} local_only=${6:-0}
unit=rezolvari-infoarena.service
unit_path=/etc/systemd/system/$unit
conf=/etc/caddy/Caddyfile
role=infoarena_user
database=rezolvari_infoarena
envfile=$app/server/.env
owner_file=$app/.rezolvari-deploy
die() { printf '%s\n' "$*" >&2; exit 1; }

[[ $EUID == 0 && $app =~ ^/var/www/[a-zA-Z0-9][a-zA-Z0-9_-]*$ &&
   $port =~ ^[1-9][0-9]{3,4}$ && $port -le 65535 ]] || die 'Parametri VPS invalizi.'
if [[ $local_only == 0 ]]; then
  [[ $domain =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ && $domain != *..* ]] || die 'Domeniu invalid.'
fi
[[ ! -L $app && ! -L $envfile && ! -L $unit_path ]] || die 'Conflict cu o cale simbolică.'
if [[ -e $app && ! -f $owner_file ]]; then die "Directorul $app există și nu este gestionat de acest deploy."; fi
if [[ -e $unit_path ]] && ! grep -Fxq "WorkingDirectory=$app" "$unit_path"; then die 'Numele serviciului este ocupat.'; fi

env_value() { sed -n "s/^$1=//p" "$envfile"; }
pg() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 "$@"; }
active_services() { systemctl list-units --type=service --state=running --no-legend --plain | awk '{print $1}' | sort; }
listener() { ss -H -ltn "sport = :$1"; }
caddy_config() {
  local pid
  pid=$(systemctl show caddy -p MainPID --value)
  [[ $pid =~ ^[1-9][0-9]*$ ]] || die 'Procesul Caddy nu este disponibil.'
  python3 - "$pid" "$(command -v caddy)" "$@" <<'PY'
import os, sys
with open("/proc/" + sys.argv[1] + "/environ", "rb") as stream:
    env = dict(item.split(b"=", 1) for item in stream.read().split(b"\0") if b"=" in item)
os.execve(sys.argv[2], sys.argv[2:], env)
PY
}

preflight() {
  local required
  for required in /usr/bin/node npm rsync openssl curl python3; do
    command -v "$required" >/dev/null || die "Lipsește comanda $required."
  done
  /usr/bin/node -e 'if (+process.versions.node.split(".")[0] < 18) process.exit(1)'
  pg -d postgres -c 'SELECT version()'
  systemctl is-active --quiet caddy || die 'Caddy nu este activ.'
  if [[ $local_only == 0 ]]; then
    getent ahostsv4 "$domain" >/dev/null || die 'Domeniul nu are IPv4 rezolvabil. Folosește --local-only până la configurarea DNS.'
  fi
  printf 'Node %s · Director %s · Caddy %s\n' "$(/usr/bin/node -v)" "$app" "$(caddy version)"
}

check_health() {
  local url=$1 code tries=${2:-30}
  for ((i=0;i<tries;i++)); do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "$url") || code=000
    if [[ $code == 200 ]]; then
      printf 'HTTP %s %s\n' "$code" "$url"
      return 0
    fi
    sleep 1
  done
  printf 'Health-check eșuat (%s): %s\n' "$code" "$url" >&2
  return 1
}
report() {
  systemctl show "$unit" -p ActiveState -p SubState -p MainPID -p MemoryCurrent -p MemoryMax
  local pid
  pid=$(systemctl show "$unit" -p MainPID --value)
  ps -p "$pid" -o rss=,comm= | awk '{printf "RSS proces: %.1f MiB (%s)\n", $1/1024, $2}'
  systemctl is-active caddy postgresql
  local missing
  missing=$(comm -23 <(printf '%s\n' "$services_before") <(active_services))
  [[ -z $missing ]] || die "Servicii existente fără stare running: $missing"
  printf 'Serviciile existente verificate: %s\n' "$(printf '%s\n' "$services_before" | wc -l)"
}

publish() (
  set -euo pipefail
  local file=/etc/caddy/rezolvari-infoarena.caddy backup timestamp work checksum previous=0 edited=0 reloaded=0
  local glob_path
  glob_path=$(awk '$1 == "import" && ($2 == "/etc/caddy/conf.d/*.caddy" || $2 == "conf.d/*.caddy" ||
    $2 == "/etc/caddy/sites-enabled/*" || $2 == "sites-enabled/*") {print $2; exit}' "$conf")
  if [[ -n $glob_path ]]; then
    [[ $glob_path == /* ]] || glob_path=/etc/caddy/$glob_path
    file=${glob_path%/*}/rezolvari-infoarena.caddy
    [[ -d ${file%/*} ]] || die 'Directorul importat de Caddy lipsește.'
  fi
  [[ ! -L $file && -f $app/deploy/Caddyfile ]] || die 'Fișierul de site nu poate fi instalat în siguranță.'
  if [[ -e $file ]]; then
    grep -Fxq '# Gestionat de rezolvari-infoarena' "$file" || die 'Fișierul Caddy dedicat există deja și are alt proprietar logic.'
    previous=1
  fi
  work=$(mktemp -d /tmp/rezolvari-caddy.XXXXXXXX)
  rollback() {
    local rc=$?
    trap - EXIT
    if (( rc != 0 && edited )); then
      cp -p -- "$backup" "$conf"
      if (( previous )); then cp -p -- "$work/previous" "$file"; else rm -f -- "$file"; fi
      if (( reloaded )); then caddy_config validate --config "$conf" && systemctl reload caddy; fi
      printf 'Configurația Caddy anterioară a fost restaurată.\n' >&2
    fi
    rm -rf -- "$work"
    exit "$rc"
  }
  trap rollback EXIT
  checksum=$(sha256sum "$conf")
  caddy_config adapt --config "$conf" --adapter caddyfile > "$work/baseline.json"
  curl -fsS --max-time 5 http://127.0.0.1:2019/config/ > "$work/live.json"
  python3 - "$work/baseline.json" "$work/live.json" <<'PY'
import json, sys
def routes(path):
    with open(path) as config:
        http = json.load(config).get("apps", {}).get("http", {}).get("servers", {})
        return sorted(json.dumps((server.get("listen"), server.get("routes", [])), sort_keys=True) for server in http.values())
if routes(sys.argv[1]) != routes(sys.argv[2]):
    sys.exit("Rutele Caddy din fișier diferă de configurația activă. Oprire înainte de orice editare.")
PY
  if grep -Fqw "$domain" "$work/baseline.json"; then
    if (( ! previous )) || ! grep -Fxq "$domain {" "$file"; then
      die 'Domeniul figurează deja în configurația Caddy.'
    fi
  fi
  if (( previous )); then
    grep -Fxq "$domain {" "$file" || die 'Site-ul dedicat publică un domeniu diferit.'
    cp -p -- "$file" "$work/previous"
  fi
  [[ $checksum == "$(sha256sum "$conf")" ]] || die 'Caddyfile a fost modificat între timp.'
  timestamp=$(date +%Y%m%d_%H%M%S)
  backup=$conf.bak.$timestamp
  [[ ! -e $backup ]] || die 'Există deja un backup pentru această secundă.'
  cp -p -- "$conf" "$backup"
  {
    printf '# Gestionat de rezolvari-infoarena\n'
    sed -e 's/{$SITE_DOMAIN}/'"$domain"'/g' -e 's|/var/www/rezolvari-infoarena/|'"$app"'/|g' \
        -e 's/127\.0\.0\.1:3001/127.0.0.1:'"$port"'/g' "$app/deploy/Caddyfile"
  } > "$work/site"
  edited=1
  install -m 644 "$work/site" "$file"
  if [[ -z $glob_path ]] && ! grep -Fxq "import $file" "$conf"; then
    printf '\nimport %s\n' "$file" >> "$conf"
  fi
  caddy_config validate --config "$conf"
  reloaded=1
  systemctl reload caddy
  check_health "https://$domain/api/problems" 50
  for asset in css/infoarena-cyan.css js/app.js js/visualizers.js js/visualizer-models.js js/whiteboard.js js/python-runner.js js/pyodide-worker.js; do
    check_health "https://$domain/$asset" 3
  done
  printf 'Backup Caddy: %s\n' "$backup"
)

if [[ $phase == preflight ]]; then preflight; exit; fi
mkdir -p /run/lock
exec 9>/run/lock/rezolvari-infoarena-deploy.lock
flock -n 9 || die 'Rulează deja un deploy al aplicației.'
services_before=$(active_services)
if [[ $phase == publish ]]; then
  [[ -f $envfile ]] || die 'Aplicația trebuie instalată înainte de publicare.'
  port=$(env_value PORT)
  [[ $port =~ ^[1-9][0-9]{3,4}$ && $port -le 65535 ]] || die 'Port invalid în server/.env.'
  check_health "http://127.0.0.1:$port/api/problems" 1
  publish
  report
  exit
fi
[[ $phase == deploy && $stage =~ ^/tmp/rezolvari-infoarena\.[A-Za-z0-9]+$ &&
   -d $stage && ! -L $stage && -f $stage/package.json && -f $stage/server/index.js ]] || die 'Staging invalid.'
admin_password=
if [[ -e $envfile ]]; then
  port=$(env_value PORT)
  [[ $port =~ ^[1-9][0-9]{3,4}$ && $port -le 65535 && $(env_value NODE_ENV) == production &&
     $(env_value HOST) == 127.0.0.1 &&
     $(env_value DATABASE_URL) =~ ^postgresql://infoarena_user:[a-f0-9]{64}@127\.0\.0\.1:5432/rezolvari_infoarena$ ]] ||
    die 'Configurația existentă nu corespunde instalării dedicate. Este păstrată pentru verificare manuală.'
else
  [[ -z $(pg -d postgres -c "SELECT 1 FROM pg_roles WHERE rolname='$role'") &&
     -z $(pg -d postgres -c "SELECT 1 FROM pg_database WHERE datname='$database'") ]] ||
    die 'Rolul sau baza dedicată există deja și nu există o configurație cu datele de conectare.'
  while [[ -n $(listener "$port") ]]; do
    (( port < 65535 )) || die 'Nu există port liber.'
    port=$((port + 1))
  done
fi
if [[ -n $(listener "$port") ]]; then
  pid=$(systemctl show "$unit" -p MainPID --value)
  [[ $pid =~ ^[1-9][0-9]*$ ]] && ss -H -ltnp "sport = :$port" | grep -qw "pid=$pid" ||
    die "Portul $port este folosit de alt proces."
fi

install -d -m 755 "$app" "$app/server"
install -m 600 /dev/null "$owner_file"
rsync -rpt --chmod=D755,F644 --exclude=.env --exclude=.deploy.env --exclude=.git --exclude=.local \
  --exclude=node_modules --exclude=public/images/uploads "$stage/" "$app/"
chmod 755 "$app"/deploy/scripts/*.sh
if [[ ! -f $envfile ]]; then
  db_password=$(openssl rand -hex 32)
  jwt_secret=$(openssl rand -hex 32)
  admin_password=$(openssl rand -hex 24)
  cat > "$envfile" <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=$port
DATABASE_URL=postgresql://infoarena_user:$db_password@127.0.0.1:5432/rezolvari_infoarena
DB_SSL=false
JWT_SECRET=$jwt_secret
ADMIN_USERNAME=admin
ADMIN_PASSWORD=$admin_password
ENABLE_DEMO_ACCOUNTS=false
TRUST_PROXY=true
EOF
fi

db_password=$(env_value DATABASE_URL)
db_password=${db_password#postgresql://infoarena_user:}
db_password=${db_password%@*}
owner=$(pg -d postgres -c "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='$database'")
[[ -z $owner || $owner == "$role" ]] || die 'Baza dedicată are un alt proprietar.'
if [[ -z $(pg -d postgres -c "SELECT 1 FROM pg_roles WHERE rolname='$role'") ]]; then
  printf "CREATE ROLE %s LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE;\n" "$role" "$db_password" | pg -d postgres
fi
if [[ -z $owner ]]; then runuser -u postgres -- createdb --owner="$role" "$database"; fi

install -d -m 755 "$app/public/images/uploads"
chown -R www-data:www-data "$app"
chmod 600 "$envfile"
caddy_user=$(systemctl show caddy -p User --value)
for asset in css/infoarena-cyan.css js/app.js js/visualizers.js js/visualizer-models.js js/whiteboard.js js/python-runner.js js/pyodide-worker.js; do
  runuser -u "${caddy_user:-root}" -- test -r "$app/public/$asset" || die "Caddy nu poate citi $asset."
done
cd "$app/server"
runuser -u www-data -- nice -n 10 npm install --omit=dev --no-audit --no-fund --cache "$app/.npm-cache"
runuser -u www-data -- /usr/bin/node init-db.js

unit_tmp=$(mktemp /tmp/rezolvari-unit.XXXXXXXX)
sed 's|/var/www/rezolvari-infoarena|'"$app"'|g' "$app/deploy/rezolvari-infoarena.service" > "$unit_tmp"
if ! cmp -s "$unit_tmp" "$unit_path"; then
  install -m 644 "$unit_tmp" "$unit_path"
  systemd-analyze verify "$unit_path"
  systemctl daemon-reload
fi
rm -f -- "$unit_tmp"
if ! systemctl is-enabled --quiet "$unit"; then systemctl --no-reload enable "$unit"; fi
systemctl restart "$unit"
check_health "http://127.0.0.1:$port/api/problems"
report
if [[ -n $admin_password ]]; then printf 'Parola administratorului (generată la instalare): %s\n' "$admin_password"; fi
if [[ $local_only == 0 ]]; then publish; report; fi
