#!/bin/bash
set -eu
A=/usr/local/share/anki
export PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$PWD:$A/app_packages" LD_LIBRARY_PATH="$A/python/lib" QT_QPA_PLATFORM=offscreen
exec "$A/python/bin/python3" "$@"
