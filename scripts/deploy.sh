#!/usr/bin/env bash
# Deploy the latest code from GitHub on the server.
#
#   bash scripts/deploy.sh [--branch NAME] [--force] [--no-backup]
#
# Steps: lock -> preflight checks -> fetch -> DB backup -> fast-forward pull
#        -> rebuild + restart containers -> health check -> prune old images.
# If the new version fails its health check, the code is rolled back to the
# previous commit and the containers are rebuilt from it.

set -Eeuo pipefail

BRANCH="main"
FORCE=0
BACKUP=1
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:8000/healthz}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-90}"

usage() {
    sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --branch)    BRANCH="${2:?--branch needs a value}"; shift 2 ;;
        --force)     FORCE=1; shift ;;
        --no-backup) BACKUP=0; shift ;;
        -h|--help)   usage; exit 0 ;;
        *)           echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
    esac
done

log()  { printf '\033[1;34m[deploy %s]\033[0m %s\n' "$(date +%H:%M:%S)" "$*"; }
warn() { printf '\033[1;33m[deploy %s] WARNING:\033[0m %s\n' "$(date +%H:%M:%S)" "$*" >&2; }
die()  { printf '\033[1;31m[deploy %s] ERROR:\033[0m %s\n' "$(date +%H:%M:%S)" "$*" >&2; exit 1; }

trap 'die "command failed (exit $?) at line $LINENO: $BASH_COMMAND"' ERR

# --- Run from the project root, whatever the caller's directory ------------
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

# --- Only one deploy at a time ----------------------------------------------
exec 9>"$REPO_DIR/.git/deploy.lock"
flock -n 9 || die "another deploy is already running"

# --- Preflight --------------------------------------------------------------
for cmd in git docker curl flock gzip; do
    command -v "$cmd" >/dev/null || die "'$cmd' is not installed"
done
if ! compose_check="$(docker compose version 2>&1)"; then
    printf '%s\n' "$compose_check" >&2
    die "'docker compose version' failed (output above); install the Docker Compose v2 plugin"
fi
[[ -f .env ]] || die ".env is missing in $REPO_DIR (see the deployment guide, step 5)"

# Tracked files edited on the server would be overwritten or block the pull.
if ! git diff --quiet || ! git diff --cached --quiet; then
    git status --short
    die "tracked files were changed on the server; commit them on your PC instead, or discard them with 'git checkout -- <file>'"
fi

current_branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$current_branch" != "$BRANCH" ]]; then
    log "switching from '$current_branch' to '$BRANCH'"
    git fetch --prune origin "$BRANCH"
    git checkout "$BRANCH"
fi

# --- Fetch and compare -------------------------------------------------------
log "fetching origin/$BRANCH"
git fetch --prune origin "$BRANCH"

PREV_COMMIT="$(git rev-parse HEAD)"
NEW_COMMIT="$(git rev-parse "origin/$BRANCH")"

if [[ "$PREV_COMMIT" == "$NEW_COMMIT" && "$FORCE" -eq 0 ]]; then
    log "already at ${PREV_COMMIT:0:7}; nothing to deploy (use --force to rebuild anyway)"
    exit 0
fi

if ! git merge-base --is-ancestor "$PREV_COMMIT" "$NEW_COMMIT"; then
    die "origin/$BRANCH is not a fast-forward of the server's copy (history was rewritten?); resolve it by hand"
fi

if [[ "$PREV_COMMIT" != "$NEW_COMMIT" ]]; then
    log "new commits:"
    git --no-pager log --oneline "$PREV_COMMIT..$NEW_COMMIT"
fi

# --- Back up the database before touching anything ---------------------------
if [[ "$BACKUP" -eq 1 ]]; then
    if [[ -n "$(docker compose ps --status running -q db)" ]]; then
        mkdir -p "$BACKUP_DIR"
        backup_file="$BACKUP_DIR/tara-predeploy-$(date +%F-%H%M%S).sql.gz"
        log "backing up database to $backup_file"
        if ! docker compose exec -T db pg_dump --clean --if-exists -U tara tara | gzip > "$backup_file"; then
            rm -f "$backup_file"
            die "database backup failed; nothing was changed (re-run with --no-backup to skip it)"
        fi
        find "$BACKUP_DIR" -name 'tara-predeploy-*.sql.gz' -mtime +"$BACKUP_KEEP_DAYS" -delete
    else
        warn "db container is not running; skipping the pre-deploy backup"
    fi
fi

# --- Build, start, verify ----------------------------------------------------
wait_healthy() {
    local deadline=$((SECONDS + HEALTH_TIMEOUT))
    until curl -fsS -o /dev/null --max-time 5 "$HEALTH_URL"; do
        if (( SECONDS >= deadline )); then
            return 1
        fi
        sleep 2
    done
}

bring_up() {
    # Build first so a failed build leaves the running containers untouched.
    docker compose build api
    docker compose up -d --remove-orphans
}

rollback() {
    trap - ERR
    warn "deploy of ${NEW_COMMIT:0:7} failed; rolling back to ${PREV_COMMIT:0:7}"
    docker compose logs --tail=50 api >&2 || true
    git reset --keep "$PREV_COMMIT" || die "could not reset the code to ${PREV_COMMIT:0:7}; fix it by hand"
    if bring_up && wait_healthy; then
        die "rolled back to ${PREV_COMMIT:0:7}; the site is running the previous version. Fix the problem and push again."
    fi
    die "rollback to ${PREV_COMMIT:0:7} is also unhealthy; check 'docker compose ps' and 'docker compose logs api' now"
}

log "updating code to ${NEW_COMMIT:0:7}"
git merge --ff-only "origin/$BRANCH"

trap 'rollback' ERR
log "building and restarting containers"
bring_up

log "waiting for $HEALTH_URL (up to ${HEALTH_TIMEOUT}s)"
wait_healthy || rollback
trap 'die "command failed (exit $?) at line $LINENO: $BASH_COMMAND"' ERR

# --- Clean up ----------------------------------------------------------------
log "removing unused images"
docker image prune -f >/dev/null

docker compose ps
log "deployed ${NEW_COMMIT:0:7} successfully"
