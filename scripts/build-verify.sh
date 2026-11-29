#!/usr/bin/env bash
# Convenience wrapper around the `build:verify` npm script.
#
# The flags live in package.json so there is one source of truth. Docker builds on
# node:22-alpine, which has no bash, so the Dockerfile calls the npm script
# directly; this file exists only for people who reach for the shell script first.
set -euo pipefail

cd "$(dirname "$0")/.."
exec npm run build:verify