#!/bin/bash
set -eu
node --check anki-pulse@phu/applet.js
cp anki-pulse@phu/metadata.json anki-pulse@phu/*.css anki-pulse@phu/*.js ~/.local/share/cinnamon/applets/anki-pulse@phu/
gdbus call --session --dest org.Cinnamon --object-path /org/Cinnamon --method org.Cinnamon.ReloadXlet anki-pulse@phu APPLET
sleep 1
