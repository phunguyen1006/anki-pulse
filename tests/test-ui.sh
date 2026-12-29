#!/bin/bash
set -eu
export ANKI_PULSE_TEST=$(mktemp -d /tmp/pulse-test-XXXXXXXX)
export HOME="$ANKI_PULSE_TEST" XDG_CACHE_HOME="$ANKI_PULSE_TEST/.cache" XDG_DATA_HOME="$ANKI_PULSE_TEST/.local/share" XDG_CONFIG_HOME="$ANKI_PULSE_TEST/.config" XDG_RUNTIME_DIR="$ANKI_PULSE_TEST"
trap 'rm -rf -- "$ANKI_PULSE_TEST"' EXIT
export QTWEBENGINE_CHROMIUM_FLAGS="--disable-gpu" PYTHONUNBUFFERED=1
timeout 25 dbus-run-session -- bash tests/python.sh tests/integration.py
