#!/bin/sh
set -eu

UPLOAD_DIR="${UPLOAD_DIR:-/workspace/slcm-backend/data/uploads}"
mkdir -p "$UPLOAD_DIR"
chown -R slcm:slcm "$UPLOAD_DIR"
exec gosu slcm "$@"
