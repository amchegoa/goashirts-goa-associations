#!/usr/bin/env bash
# Deploy the current commit by hand, the same way GitHub does on a push to v2.
# Usage: GOA_SSH="ssh -i KEYFILE user@server" deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GOA_SSH:?set GOA_SSH to the ssh command for the server}"
[ -z "$(git status --porcelain)" ] || { echo "commit your changes first"; exit 1; }
sha=$(git rev-parse HEAD)
npm test & t=$!
docker build -q --platform linux/amd64 -t "goashirts-app:$sha" . & b=$!
wait $t; wait $b
docker save "goashirts-app:$sha" | gzip -1 | $GOA_SSH "sudo /usr/local/bin/goa-deploy deploy $sha"
