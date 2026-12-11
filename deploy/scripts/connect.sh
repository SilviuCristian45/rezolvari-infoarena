#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
prefs=$project_root/.deploy.env
mode= alias= host= user= key= ssh_port=22 domain= remote_dir=/var/www/rezolvari-infoarena app_port=3001
ssh_options=()

load_preferences() {
  [[ -f $prefs ]] || return 0
  local name value
  while IFS='=' read -r name value || [[ -n $name ]]; do
    value=${value%$'\r'}
    case $name in
      mode|alias|host|user|key|ssh_port|domain|remote_dir|app_port) printf -v "$name" '%s' "$value" ;;
    esac
  done < "$prefs"
}

ask() {
  local name=$1 label=$2 default=${3:-} value
  printf '%s [%s]: ' "$label" "$default" >&2
  IFS= read -r value
  printf -v "$name" '%s' "${value:-$default}"
}

ask_connection() {
  ask mode 'Tip conexiune (alias/manual)' "${mode:-alias}"
  case $mode in
    alias) ask alias 'Alias SSH' "${alias:-oracle}" ;;
    manual)
      ask host 'Adresa IP VPS' "$host"
      ask user 'Utilizator SSH' "$user"
      ask key 'Fișier cheie SSH' "${key:-~/.ssh/id_ed25519}"
      ask ssh_port 'Port SSH' "$ssh_port"
      ;;
    *) printf 'Tip de conexiune invalid.\n' >&2; return 1 ;;
  esac
}

save_preferences() {
  local name tmp
  umask 077
  tmp=$(mktemp "$project_root/.deploy.env.XXXXXXXX")
  for name in mode alias host user key ssh_port domain remote_dir app_port; do
    printf '%s=%s\n' "$name" "${!name}" >> "$tmp"
  done
  mv -f -- "$tmp" "$prefs"
}

build_connection() {
  if [[ ${mode:-alias} == alias ]]; then
    target=${alias:-oracle}
    [[ $target =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]] || return 1
  else
    [[ $mode == manual && $user =~ ^[a-zA-Z_][a-zA-Z0-9_.-]*$ &&
       $host =~ ^[a-fA-F0-9:.]+$ && $ssh_port =~ ^[1-9][0-9]{0,4}$ && $ssh_port -le 65535 ]] || return 1
    key=${key/#\~\//$HOME/}
    [[ -f $key ]] || { printf 'Cheia SSH nu există.\n' >&2; return 1; }
    target=$user@$host
    ssh_options=(-i "$key" -p "$ssh_port" -o IdentitiesOnly=yes)
  fi
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  load_preferences
  case $# in
    0) ask_connection; ask save 'Salvezi preferințele (da/nu)' nu
       if [[ $save == da ]]; then save_preferences; fi ;;
    1) mode=alias; alias=$1 ;;
    *) printf 'Utilizare: %s [alias]\n' "$0" >&2; exit 2 ;;
  esac
  build_connection || { printf 'Configurație SSH invalidă.\n' >&2; exit 2; }
  exec ssh "${ssh_options[@]}" "$target"
fi
