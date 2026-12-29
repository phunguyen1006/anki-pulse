#!/bin/bash
set -eu
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp" XDG_CONFIG_HOME="$tmp/.config" GSETTINGS_BACKEND=keyfile
gsettings set org.cinnamon enabled-applets "['panel1:left:0:menu@cinnamon.org:0']"
python3 install.py
sleep 1
python3 install.py
test "$(gsettings get org.cinnamon enabled-applets | grep -o anki-pulse@phu | wc -l)" -eq 1
sleep 1
python3 install.py remove
test "$(gsettings get org.cinnamon enabled-applets)" = "['panel1:left:0:menu@cinnamon.org:0']"
backup=$(ls "$tmp/.local/state/anki-pulse/backups" | tail -1)
sleep 1
python3 install.py restore "$backup"
diff -r anki_pulse "$tmp/.local/share/Anki2/addons21/anki_pulse"
diff -r anki-pulse@phu "$tmp/.local/share/cinnamon/applets/anki-pulse@phu"
gsettings get org.cinnamon enabled-applets | grep -F 'anki-pulse@phu'
