#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

readonly ubuntu_home=/home/ubuntu
readonly live="$ubuntu_home/academy-website"
readonly state_dir="$ubuntu_home/.academy-backend"
readonly legacy="$state_dir/legacy"
readonly releases="$state_dir/releases"
readonly release_state="$state_dir/last-successful"
readonly ca="$ubuntu_home/.local/supabase-root-ca.crt"
readonly process=academy-backend
readonly public_health=https://academy-backend-api.duckdns.org/api/v1/health

fail() { echo "$*" >&2; exit 1; }

[[ $(id -un) == ubuntu && $HOME == "$ubuntu_home" ]] || fail 'Run as ubuntu with its home directory.'
[[ $# == 1 && ( $1 == --rollback || $1 =~ ^[0-9a-f]{40}$ ) ]] || fail 'Usage: deploy-backend.sh <full commit SHA|--rollback>'
requested=$1

mkdir -p "$releases" "$state_dir/logs"
exec 9>"$state_dir/deploy.lock"
flock -n 9 || fail 'Another backend deployment or rollback holds the lock.'
cd "$ubuntu_home"

export NVM_DIR="$ubuntu_home/.nvm"
[[ -r "$NVM_DIR/nvm.sh" ]] || fail 'NVM is missing for ubuntu.'
# NVM can read unset variables while it initializes.
set +u
# shellcheck source=/dev/null
source "$NVM_DIR/nvm.sh" --no-use
nvm use --silent 22 || fail 'Install Node.js 22 for ubuntu via NVM first.'
set -u
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major === 22 && minor >= 13 ? 0 : 1)' || fail 'This deployment needs Node.js 22.13.0 or later in the 22.x line.'
command -v jq >/dev/null || fail 'Install jq on EC2 first.'
command -v pm2 >/dev/null || fail 'Install PM2 for the selected Node.js 22 version first.'
[[ -s "$ca" && -r "$ca" ]] || fail 'The Supabase root CA is missing or unreadable.'
export PM2_HOME="$ubuntu_home/.pm2"

timeout --kill-after=5 15 pm2 jlist | jq -e --arg name "$process" --arg cwd "$live/backend" '
  [.[] | select(.name == $name)] | length == 1 and .[0].pm2_env.pm_cwd == $cwd
' >/dev/null || fail 'Expected exactly one existing academy-backend PM2 entry using the production backend directory.'

active=''
previous=''
staging=''
restore_to=''

valid_release() {
  [[ $1 == "$legacy" || ( ${1%/*} == "$releases" && ${1##*/} =~ ^[0-9a-f]{40}\.[A-Za-z0-9]+$ ) ]]
}

switch_release() {
  local target=$1
  valid_release "$target" && [[ -f "$target/backend/dist/server.js" ]] || return 1
  # The temporary link and live link share a directory for an atomic rename.
  rm -f -- "$live.next" && ln -s -- "$target" "$live.next" && mv -Tf -- "$live.next" "$live"
}

record_success() {
  printf '%s\n%s\n' "$1" "$2" > "$release_state.next" && mv -Tf -- "$release_state.next" "$release_state"
}

healthy() {
  local url=$1 body
  body=$(curl --silent --fail --connect-timeout 3 --max-time 8 "$url") &&
    jq -e '.status == "ok" and .database == "reachable"' <<<"$body" >/dev/null 2>&1
}

wait_for_health() {
  local attempt
  for attempt in {1..10}; do
    if healthy http://127.0.0.1:4000/api/v1/health && healthy "$public_health"; then
      echo 'Local and public health checks confirm PostgreSQL connectivity.'
      return 0
    fi
    sleep 3
  done
  echo 'Health checks did not confirm PostgreSQL connectivity.' >&2
  return 1
}

restart_backend() {
  local pm2_bin
  pm2_bin=$(command -v pm2) || return 1
  # Merge only the runtime environment needed for the existing PM2 configuration.
  timeout --kill-after=5 45 env -i HOME="$HOME" USER=ubuntu LOGNAME=ubuntu PATH="$PATH" PM2_HOME="$PM2_HOME" \
    NODE_EXTRA_CA_CERTS="$ca" "$pm2_bin" restart "$process" --update-env >/dev/null 2>&1 || {
    echo 'PM2 restart failed. Check the process on EC2.' >&2
    return 1
  }
}

save_backend() {
  timeout --kill-after=5 30 pm2 save >/dev/null 2>&1 || { echo 'PM2 save failed.' >&2; return 1; }
}

cleanup() {
  local result=$?
  trap - EXIT HUP INT TERM
  if (( result != 0 )) && [[ -n "$restore_to" && $(head -n 1 "$release_state" 2>/dev/null || true) != "$target" ]]; then
    echo "Restoring ${restore_to##*/} after failed deployment." >&2
    # If the initial directory move failed, the legacy app is still at the live path.
    if { [[ "$restore_to" == "$legacy" && -d "$live/.git" && ! -L "$live" ]] || switch_release "$restore_to"; } &&
      restart_backend && wait_for_health && save_backend; then
      echo 'Rollback succeeded. The attempted deployment still failed.' >&2
    else
      echo 'Rollback could not be verified. Inspect PM2 and the release state on EC2.' >&2
    fi
  fi
  if [[ -n "$staging" ]]; then
    rm -rf -- "$staging" || true
  fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ -f "$release_state" ]]; then
  mapfile -t recorded < "$release_state"
  active=${recorded[0]:-}
  previous=${recorded[1]:-}
  valid_release "$active" && { [[ -z "$previous" ]] || valid_release "$previous"; } || fail 'Invalid saved release state.'
  # Recover if a prior deployment was interrupted before committing its release state.
  if [[ -L "$live" || ! -e "$live" ]]; then
    if [[ $(readlink -- "$live" || true) != "$active" ]]; then
      echo 'Recovering the last successful release before continuing.'
      switch_release "$active"
      restart_backend
      wait_for_health
      save_backend
    fi
  else
    [[ "$active" == "$legacy" && -d "$live/.git" && ! -e "$legacy" ]] || fail 'Production path disagrees with saved release state.'
  fi
else
  [[ -d "$live/.git" && ! -L "$live" && ! -e "$legacy" ]] || fail 'Expected the original production Git checkout for first deployment.'
fi

env_file="$legacy/backend/.env"
if [[ ! -d "$legacy" ]]; then
  env_file="$live/backend/.env"
fi
[[ -f "$env_file" && ! -L "$env_file" && -r "$env_file" ]] || fail 'Expected a readable, regular production backend .env file.'

if [[ "$requested" == --rollback ]]; then
  [[ -n "$previous" ]] || fail 'No previous successful release is recorded.'
  target=$previous
else
  source_repo=$legacy
  [[ -d "$source_repo/.git" ]] || source_repo=$live
  git -C "$source_repo" merge-base --is-ancestor "$requested" refs/remotes/origin/main || fail 'Commit is not reachable from fetched origin/main.'
  if [[ -n "$active" && "$active" != "$legacy" ]]; then
    active_release=${active##*/}
    active_sha=${active_release%%.*}
    git -C "$source_repo" merge-base --is-ancestor "$active_sha" "$requested" || fail 'Refusing to replace the active release with an older or divergent commit. Use --rollback for recovery.'
  fi

  staging=$(mktemp -d "$releases/$requested.XXXXXXXX")
  build_log=$(mktemp "$state_dir/logs/$requested.XXXXXXXX")
  echo "Building $requested. Detailed install/build output is on EC2 at $build_log."
  if ! (
    git -C "$source_repo" archive "$requested" | tar -x -C "$staging" &&
    cd "$staging" &&
    # Keep production configuration out of install and build commands.
    timeout --kill-after=5 420 npm ci --workspace=@academy/backend --workspace=@academy/shared --include=dev --no-audit --no-fund &&
    timeout --kill-after=5 90 npm run build:shared &&
    NODE_ENV=production timeout --kill-after=5 90 npm run build --workspace=@academy/backend
  ) >"$build_log" 2>&1; then
    fail 'Release build failed before cutover. The existing release was left in place.'
  fi
  target=$staging
  [[ -f "$target/backend/dist/server.js" ]] || fail 'Build did not produce the backend entry point.'
  ln -sT -- "$legacy/backend/.env" "$target/backend/.env"
fi

if [[ ! -L "$live" ]]; then
  echo 'Checking and preserving the original release before first cutover.'
  [[ -f "$live/backend/dist/server.js" ]] || fail 'Original production build is missing.'
  [[ $(stat -c %d "$live") == "$(stat -c %d "$state_dir")" ]] || fail 'The original checkout and release state must be on the same filesystem.'
  wait_for_health
  # Persist the recovery target before moving the original directory.
  record_success "$legacy" ''
  active=$legacy
  restore_to=$active
  mv -T -- "$live" "$legacy"
else
  restore_to=$active
fi

echo "Activating ${target##*/}."
# Keep an activated release on disk even if restoring the previous one fails.
staging=''
switch_release "$target"
restart_backend
wait_for_health
save_backend
record_success "$target" "$active"
restore_to=''
echo "Deployment complete. Active: ${target##*/}. Previous: ${active##*/}."
