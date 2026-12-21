#!/usr/bin/env bash
# Builds the game on this computer and starts it on the VPS. If the new version is not healthy, the previous one returns.
# Usage: GOA_SSH="ssh -i KEYFILE user@server" deploy/deploy.sh
# The server's firewall limits new SSH connections: share one with -o ControlMaster=auto -o ControlPersist=5m -o ControlPath=...
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GOA_SSH:?set GOA_SSH to the ssh command for the server}"
tag="$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
[ -z "$(git status --porcelain)" ] || tag="$tag-dirty"
npm test & t=$!
docker build -q --platform linux/amd64 -t "goashirts-app:$tag" . & b=$!
wait $t; wait $b
docker save "goashirts-app:$tag" | gzip -1 | $GOA_SSH 'gunzip | docker load -q'
$GOA_SSH 'sudo tee /opt/goashirts/compose.yml.new >/dev/null' < deploy/compose.yml
$GOA_SSH "sudo bash -s $tag" <<'R'
set -euo pipefail
cd /opt/goashirts; tag=$1
cp -p .env .env.previous; cp -p compose.yml compose.yml.previous
mv compose.yml.new compose.yml
sed -i '/^GOA_TAG=/d' .env; echo "GOA_TAG=$tag" >> .env
if docker compose up -d --wait --wait-timeout 60 </dev/null; then
  # keep the running and previous images, remove older ones of this app only
  old=$(sed -n 's/^GOA_TAG=//p' .env.previous)
  docker images goashirts-app --format '{{.Tag}}' | grep -vxF -e "$tag" -e "$old" | sed 's/^/goashirts-app:/' | xargs -r docker rmi || true
  echo "deployed $tag"
else
  docker logs --tail 30 goa-app || true
  mv .env.previous .env; mv compose.yml.previous compose.yml
  docker compose up -d --wait --wait-timeout 60 </dev/null
  echo "new version was not healthy; previous one is running again"; exit 1
fi
R
