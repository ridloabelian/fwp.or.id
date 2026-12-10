#!/usr/bin/env bash
set -euo pipefail

unset DISPLAY || true
export BROWSER=/bin/true
export GH_BROWSER=/bin/true

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
VAULT_ENV="/usr/local/bin/vault-env"
TARGET_URL="https://fwp.or.id/"
DRY_RUN=false

usage() {
  cat <<'EOF'
Usage: bash scripts/deploy-via-vault.sh [--dry-run] [--url https://fwp.or.id/]

Options:
  --dry-run     Run lint, typecheck, and Astro Cloudflare production build locally without deploying.
  --url <url>   Target live URL to verify post-deploy (default: https://fwp.or.id/).
  -h, --help    Show this help message.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --url)
      if [[ $# -lt 2 ]]; then
        echo "Error: --url requires an argument." >&2
        exit 2
      fi
      TARGET_URL="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

cd "${REPO_ROOT}"

if [[ "${DRY_RUN}" == "true" ]]; then
  echo "[fwp.or.id] Dry-run verification: lint + typecheck + production build"
  npm run lint
  npm run typecheck
  npm run build
  echo "[fwp.or.id] Dry-run PASS (no live Cloudflare deployment performed)."
  exit 0
fi

if ! mountpoint -q /root/vault; then
  echo "ERROR: /root/vault is not mounted. Unlock the vault via SSH ('vault-open') before deploying." >&2
  exit 1
fi

if [[ ! -x "${VAULT_ENV}" ]]; then
  echo "ERROR: ${VAULT_ENV} wrapper not found." >&2
  exit 1
fi

if ! "${VAULT_ENV}" sh -c 'test -n "${CLOUDFLARE_API_TOKEN:-}"' \
   && ! "${VAULT_ENV}" npx wrangler whoami >/dev/null 2>&1; then
  cat >&2 <<'EOF'
ERROR: Cloudflare credentials are not configured in /root/vault.
Headless setup over SSH (no browser popup):
  1. Generate a Cloudflare API Token with Workers Scripts:Edit + Account Settings:Read permissions.
  2. Store it inside /root/vault/secrets.env (chmod 600), e.g.:
       export CLOUDFLARE_API_TOKEN="..."
  3. Re-run:
       bash scripts/deploy-via-vault.sh
EOF
  exit 1
fi

echo "[fwp.or.id] Running pre-deploy checks (lint, typecheck, build)..."
npm run lint
npm run typecheck
npm run build

echo "[fwp.or.id] Deploying via /usr/local/bin/vault-env..."
"${VAULT_ENV}" npx wrangler deploy

echo "[fwp.or.id] Verifying live production URL: ${TARGET_URL}"
BODY_FILE="$(mktemp)"
trap 'rm -f "${BODY_FILE}"' EXIT

HTTP_CODE="$(curl -sS -L -o "${BODY_FILE}" -w "%{http_code}" "${TARGET_URL}")"
if [[ "${HTTP_CODE}" != "200" ]]; then
  echo "ERROR: Live verification returned HTTP ${HTTP_CODE} for ${TARGET_URL}" >&2
  exit 1
fi

if ! grep -q "waqf-governance-anchor-v1" "${BODY_FILE}"; then
  echo "ERROR: Live response at ${TARGET_URL} is missing 'waqf-governance-anchor-v1'" >&2
  exit 1
fi

echo "[fwp.or.id] LIVE_DEPLOY_VERIFIED status=${HTTP_CODE} url=${TARGET_URL} anchor=waqf-governance-anchor-v1"
