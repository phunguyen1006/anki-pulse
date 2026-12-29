# Verification on Linux Mint 22.3

Tested on Cinnamon 6.6.9, X11, Anki 26.09.4, at 1366 × 768 with a 25 px top panel.

## Applet 2.0

- Checked deck and subdeck bars, both themes, activity, forecast, immersion hover and pinyin switching on Cinnamon. Public screenshots use a synthetic snapshot.
- Tested timing boundaries, forecast scenarios, pace fallback and reminder conditions with Node. The isolated review probe also covered Undo and simulated sync.

## Applet 1.2

- Reproduced a close on destruction of the focused Settings button. Repeated the same activation after the fix and verified the menu stayed open. Clicked Settings, Light, Dark and Follow Anki in sequence on the live panel without closing the menu.
- Tested the Anki theme change hook with both values in an isolated profile. The live Anki instance reported light mode. Left Follow Anki and the Chinese character selected.

## Applet 1.1

- The installed files matched the project. The deck table and settings were checked on the live panel.
- Tested opening Settings with the mouse and reaching the primary action with keyboard navigation.
- Switched to the Anki logo, reloaded Cinnamon's applet and confirmed that the logo persisted. Repeated with 安 and left it selected.
- The model tests passed. The isolated reviewer test measured 107 ms from answering to updating a detached Cinnamon label. Undo restored its count. Simulated completion, rollover, corrupted JSON, profile change, long names, five-digit counts and offline state passed. These tests measure label updates, not monitor latency. No real cards were graded.
- Screen-reader output, other resolutions and live AnkiWeb synchronization were not tested.

## Original installation

Before installing Pulse, the panel configuration was backed up. Instance 22 was added after the separator on the left. Initial counts matched Anki for both top-level decks. Normal shutdown showed cached counts and the last update time. Reopening from the menu restored the current profile.

The scheduler tests used a temporary collection with 27 cards and a daily limit of 20. They covered new cards, reviews, Again, Easy, Undo, pending learning steps, filtered decks, parent and child counts, and a broken streak. Install, reinstall, removal and restoration were checked using an isolated home directory and GSettings backend. Sync hooks and daily rollover were simulated.
