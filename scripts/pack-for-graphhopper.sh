#!/usr/bin/env bash
# Build dist/ and create @graphhopper/graphhopper-maps-bundle tarball for embedding in graphhopper-web-bundle (Maven -Plocal-maps).
# Mirrors .github/workflows/push_dist_to_npm.yml; restores package.json on exit.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"cd "$ROOT"

BACKUP="$(mktemp)"
cp package.json "$BACKUP"
cleanup() {
    mv -f "$BACKUP" package.json
}
trap cleanup EXIT

VERSION="${GRAPHOPPER_MAPS_PACK_VERSION:-0.0.0-local}"
npm version --git-tag-version=false "$VERSION"
node -e "const fs=require('fs'); const p=require('./package.json'); p.files=['dist/']; p.name='@graphhopper/graphhopper-maps-bundle'; fs.writeFileSync('package.json', JSON.stringify(p,null,4));"
npm ci
npm run build
node -e "const fs=require('fs'); const p=require('./package.json'); p.scripts={}; p.dependencies={}; p.devDependencies={}; fs.writeFileSync('package.json', JSON.stringify(p,null,4));"
npm pack
trap - EXIT
cleanup
