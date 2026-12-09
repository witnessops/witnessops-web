#!/usr/bin/env bash
# Runs only in the credential-free builder, before the tested image is archived.
set -euo pipefail
image="${1:?image required}"
# Docker containerd uses a manifest ID; classic stores may use a config ID.
# Keep the engine handle separate from OCI config identity validated by the caller.
image_id="$(docker image inspect "${image}" --format '{{.Id}}')"
[[ "$(docker image inspect "${image_id}" --format '{{.Os}}/{{.Architecture}}')" == linux/amd64 ]]
[[ "$(docker image inspect "${image_id}" --format '{{.Config.User}}')" == nextjs ]]
docker run --rm --network none --entrypoint /bin/sh "${image_id}" -eu -c '
  test "$(id -u)" = 1001
  # Inspect installed packages, without repository access or severity filtering.
  apk info --exists musl=1.2.6-r3 musl-utils=1.2.6-r3 zlib=1.4-r0
  for tool in npm npx pnpm pnpx corepack yarn yarnpkg; do
    if command -v "$tool"; then exit 1; fi
  done
  test ! -e /usr/local/lib/node_modules/npm
  test ! -e /usr/local/lib/node_modules/corepack
  node --version
  gws --version
'
container="$(docker run -d -p 127.0.0.1::3000 "${image_id}")"
trap 'docker rm -f "${container}" >/dev/null' EXIT
port="$(docker port "${container}" 3000/tcp | sed -n 's/^127\.0\.0\.1://p')"
[[ "${port}" =~ ^[0-9]+$ ]]
base="http://127.0.0.1:${port}"
for attempt in $(seq 1 60); do
  if curl -fsS "${base}/" >/dev/null; then break; fi
  sleep 1
done
for route in / /pl /catalog /pl/catalog /reviews/agent-action-security-review /contact /verify /proofpack /images/karol-stefanski.jpg /review/sample-cases/ai-agent-action-proof-run /review/sample-cases/witnessed-crm-status-change; do
  test "$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "${base}${route}")" = 200
done
# Removed non-agent sample pages must remain retired in the built runtime.
for sample in external-exposure-assessment access-removed-proof sbom-cisa-2026-minimum-elements local-server-security-review launch-readiness-review custody-wallet-ops-review incident-readiness-review customer-security-review-sprint; do
  test "$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "${base}/review/sample-cases/${sample}")" = 410
done
# Existing redirect contracts; never follow the external status destination.
headers="$(mktemp)"
trap 'rm -f "${headers}"; docker rm -f "${container}" >/dev/null' EXIT
for pair in '/status https://status.vaultmesh.org/' '/reviews /reviews/agent-action-security-review' '/pricing /reviews/agent-action-security-review'; do
  read -r route destination <<< "${pair}"
  test "$(curl --silent --show-error --dump-header "${headers}" --output /dev/null --write-out '%{http_code}' "${base}${route}")" = 308
  tr -d '\r' < "${headers}" | grep -Fxi "location: ${destination}" >/dev/null
done
# Retired request route: permanent, relative redirect to /contact, query string preserved.
for pair in '/review/request /contact' '/pl/review/request /pl/contact' '/review/request?offerId=agent-action-security-review /contact?offerId=agent-action-security-review' '/pl/review/request?source=x /pl/contact?source=x'; do
  read -r route destination <<< "${pair}"
  status="$(curl --silent --show-error --dump-header "${headers}" --output /dev/null --write-out '%{http_code}' "${base}${route}")"
  [[ "${status}" = 308 ]] || { echo "redirect ${route}: expected 308, got ${status}" >&2; exit 1; }
  tr -d '\r' < "${headers}" | grep -Fxi "location: ${destination}" >/dev/null || { echo "redirect ${route}: expected location ${destination}, got: $(tr -d '\r' < "${headers}" | grep -i '^location:')" >&2; exit 1; }
done
# Existing local public raster, without widening remote image sources.
curl --fail --silent --show-error "${base}/_next/image?url=%2Fimages%2Fkarol-stefanski.jpg&w=64&q=75" >/dev/null
# Exercise real tools in the exact built image before it can be published.
node deploy/aws/public-mcp-smoke.mjs --base-url "${base}"
[[ "$(docker image inspect "${image}" --format '{{.Id}}')" == "${image_id}" ]]
printf 'RUNTIME_IMAGE_OK %s\n' "${image_id}"
