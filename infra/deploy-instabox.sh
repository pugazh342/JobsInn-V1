#!/usr/bin/env bash
# Native InstaBox deployment for JobsInn API (NO Docker).
# Idempotent: safe to re-run. Keeps disk usage low on a 20 GB host.
set -euo pipefail

APP_ROOT="/opt/jobsinn"
BACKEND_DIR="${APP_ROOT}/backend"
SERVICE_NAME="jobsinn-api.service"
SERVICE_UNIT_SRC="${APP_ROOT}/infra/jobsinn-api.service"
SERVICE_UNIT_DST="/etc/systemd/system/${SERVICE_NAME}"
ENV_FILE="${BACKEND_DIR}/.env"
JOURNALD_DROPIN_DIR="/etc/systemd/journald.conf.d"
JOURNALD_DROPIN_FILE="${JOURNALD_DROPIN_DIR}/jobsinn.conf"
HEALTHCHECK_URL="${HEALTHCHECK_URL:-http://127.0.0.1:8080/health}"
APP_USER="jobsinn"
APP_GROUP="jobsinn"

log() { printf '[deploy] %s\n' "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "required command not found: $1"
}

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  die "run as root (needed for systemd, user management, journald config)"
fi

require_cmd git
require_cmd pnpm
require_cmd node
require_cmd systemctl
require_cmd curl

[[ -d "${APP_ROOT}/.git" ]] || die "expected git repo at ${APP_ROOT}"
[[ -d "${BACKEND_DIR}" ]] || die "expected backend dir at ${BACKEND_DIR}"

# Ensure dedicated non-root service user exists (idempotent).
if ! id -u "${APP_USER}" >/dev/null 2>&1; then
  log "Creating system user ${APP_USER}"
  useradd --system --home-dir "${APP_ROOT}" --no-create-home --shell /usr/sbin/nologin "${APP_USER}"
fi

# Cap journald disk usage so logs never fill the 20 GB drive (idempotent).
log "Applying journald disk cap (SystemMaxUse=50M)"
mkdir -p "${JOURNALD_DROPIN_DIR}"
cat > "${JOURNALD_DROPIN_FILE}" <<'EOF'
[Journal]
SystemMaxUse=50M
SystemMaxFileSize=10M
SystemMaxFiles=5
EOF
systemctl restart systemd-journald

# Pull latest main.
log "Fetching and updating main"
cd "${APP_ROOT}"
git fetch --prune origin main
git checkout main
git pull --ff-only origin main

# Verify .env exists and lock down permissions (must be 600).
[[ -f "${ENV_FILE}" ]] || die "missing env file: ${ENV_FILE}"
chmod 600 "${ENV_FILE}"
actual_perms="$(stat -c '%a' "${ENV_FILE}")"
[[ "${actual_perms}" == "600" ]] || die "${ENV_FILE} permissions are ${actual_perms}, expected 600"
log "Verified ${ENV_FILE} permissions are 600"

# Install, build, and prune dev deps to save disk space.
log "Installing dependencies (frozen lockfile)"
cd "${BACKEND_DIR}"
pnpm install --frozen-lockfile

log "Building TypeScript"
pnpm run build

log "Pruning dev dependencies to save disk space"
pnpm prune --prod

# Ensure app ownership (idempotent) so the service can read, but keep .env locked down.
log "Setting ownership for ${APP_USER}:${APP_GROUP}"
chown -R "${APP_USER}:${APP_GROUP}" "${APP_ROOT}"
chmod 600 "${ENV_FILE}"
chown "${APP_USER}:${APP_GROUP}" "${ENV_FILE}"

# Install/refresh systemd unit (idempotent).
log "Installing systemd unit"
install -o root -g root -m 0644 "${SERVICE_UNIT_SRC}" "${SERVICE_UNIT_DST}"
systemctl daemon-reload
systemctl enable "${SERVICE_NAME}"

# Restart service.
log "Restarting ${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"

# Health check.
log "Checking health: ${HEALTHCHECK_URL}"
for i in $(seq 1 15); do
  if curl -fsS --max-time 3 "${HEALTHCHECK_URL}" >/dev/null; then
    log "Health check passed"
    systemctl --no-pager --full status "${SERVICE_NAME}" | sed -n '1,20p'
    log "Deploy complete"
    exit 0
  fi
  sleep 2
done

log "Health check failed; recent logs:"
journalctl -u "${SERVICE_NAME}" -n 80 --no-pager || true
die "service did not become healthy at ${HEALTHCHECK_URL}"
