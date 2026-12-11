#!/usr/bin/env bash
set -euo pipefail

source "$(dirname -- "${BASH_SOURCE[0]}")/connect.sh"
load_preferences
local_only=0
publish_only=0
if [[ $# == 0 && ! -f $prefs ]]; then
  ask_connection
  ask domain 'Domeniu public' "$domain"
  ask remote_dir 'Director VPS' "$remote_dir"
  ask app_port 'Port de pornire pentru Fastify' "$app_port"
  ask save 'Salvezi preferințele (da/nu)' nu
  if [[ $save == da ]]; then save_preferences; fi
fi
while [[ $# -gt 0 ]]; do
  case $1 in
    --alias) mode=alias; alias=${2:?Alias lipsă}; shift ;;
    --domain) domain=${2:?Domeniu lipsă}; shift ;;
    --directory) remote_dir=${2:?Director lipsă}; shift ;;
    --port) app_port=${2:?Port lipsă}; shift ;;
    --local-only) local_only=1 ;;
    --publish-only) publish_only=1 ;;
    *) printf 'Opțiune necunoscută: %s\n' "$1" >&2; exit 2 ;;
  esac
  shift
done
build_connection || { printf 'Configurație SSH invalidă.\n' >&2; exit 2; }
[[ $remote_dir =~ ^/var/www/[a-zA-Z0-9][a-zA-Z0-9_-]*$ &&
   $app_port =~ ^[1-9][0-9]{3,4}$ && $app_port -le 65535 ]] || { printf 'Director sau port invalid.\n' >&2; exit 2; }
if (( ! local_only )); then
  [[ $domain =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ && $domain != *..* ]] || {
    printf 'Specifică un domeniu valid sau folosește --local-only.\n' >&2; exit 2;
  }
fi
if (( publish_only && local_only )); then exit 2; fi

ssh_run() { ssh "${ssh_options[@]}" -o BatchMode=yes "$target" "$@"; }
helper=$project_root/deploy/scripts/provision-vps.sh
remote_args=$(printf '%q ' "$remote_dir" "$app_port" "$domain" "$local_only")
remote_phase() {
  # Separă codul transmis de stdin-ul comenzilor executate pe VPS.
  local args
  args=$(printf '%q ' "$1" "$2")
  ssh_run 'sudo -n bash -c "$(cat)" -- '"$args $remote_args" < "$helper"
}
remote_phase preflight ''
if (( publish_only )); then
  remote_phase publish ''
  exit
fi
stage=$(ssh_run 'mktemp -d /tmp/rezolvari-infoarena.XXXXXXXX')
[[ $stage =~ ^/tmp/rezolvari-infoarena\.[A-Za-z0-9]+$ ]] || exit 2
trap 'ssh_run "rm -rf -- $stage" >/dev/null 2>&1 || true' EXIT

excludes=(--exclude=node_modules --exclude=.env --exclude=.deploy.env --exclude=.git --exclude=.local
  --exclude=public/images/uploads --exclude=.npm-cache --exclude='*.log')
files=(package.json package-lock.json schema.sql seed.sql migrations server public deploy README.md)
if command -v rsync >/dev/null; then
  cd -- "$project_root"
  rsync_target=$target
  if [[ $mode == manual && $host == *:* ]]; then rsync_target=$user@[$host]; fi
  printf -v transport '%q ' ssh "${ssh_options[@]}" -o BatchMode=yes
  rsync -rlt "${excludes[@]}" --relative -e "$transport" "${files[@]}" "$rsync_target:$stage/"
else
  tar -C "$project_root" "${excludes[@]}" --create --file=- "${files[@]}" |
    ssh_run "tar -xf - -C $stage"
fi
remote_phase deploy "$stage"
