#!/usr/bin/env bash
# Bundle the capsule verifier into a self-contained script for the static
# verify page.
#
# The page must work from file:// with no network, so every dependency has to be
# inlined. An IIFE bundle is the simplest thing that cannot accidentally try to
# fetch a module at runtime.
set -euo pipefail

OUT="public/verify/verify-lib.js"

npx esbuild src/lib/capsule/verify-page-entry.ts \
  --bundle \
  --format=iife \
  --global-name=SaakshiVerify \
  --platform=browser \
  --target=es2020 \
  --minify \
  --outfile="$OUT"

echo "Bundled verifier -> $OUT ($(wc -c < "$OUT") bytes)"