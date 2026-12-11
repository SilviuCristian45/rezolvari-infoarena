#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

dir=/var/backups/rezolvari-infoarena
db=rezolvari_infoarena
[[ $EUID == 0 ]] || { printf 'Rulează backupul cu sudo.\n' >&2; exit 1; }
[[ ! -L $dir ]] || { printf 'Directorul de backup este o legătură simbolică.\n' >&2; exit 1; }
install -d -o root -g root -m 700 "$dir"
exec 9>"$dir/.backup.lock"
flock -n 9 || { printf 'Un backup rulează deja.\n' >&2; exit 1; }
stamp=$(date -u +%Y%m%dT%H%M%SZ)
target=$dir/$db-$stamp.sql.gz
[[ ! -e $target ]] || { printf 'Backupul există deja.\n' >&2; exit 1; }
temporary=$(mktemp "$dir/.backup.XXXXXXXX")
trap 'rm -f -- "$temporary"' EXIT
runuser -u postgres -- nice -n 10 pg_dump --no-password --lock-wait-timeout=5s --dbname="$db" | gzip -c > "$temporary"
gzip -t "$temporary"
mv -T -- "$temporary" "$target"
find "$dir" -maxdepth 1 -type f -name "$db-*.sql.gz" -mtime +14 -delete
printf '%s\n' "$target"
