# Anki Pulse

See today's Anki counts on the Linux Mint Cinnamon panel. The popup follows Anki’s current theme by default. The interface is in English. Deck names appear exactly as saved in Anki.

## Quick start

For Linux Mint with Cinnamon and the native Anki desktop app. The installer targets the standard user add-ons directory and the left side of panel 1. Close Anki before installing.

```bash
git clone https://github.com/phunguyen1006/anki-pulse.git
cd anki-pulse
/usr/bin/python3 install.py install
```

Reopen Anki and click the panel icon to select your decks.

## Daily use

- **New**, **Learn** and **Due** show scheduler counts in blue, red and green. Daily limits match the Anki deck browser.
- Click **安** on the panel and select decks. The default is Chinese when available. Open **Settings → Decks and subdecks** to browse a branch. Select its top row to track the entire branch. Selecting a child replaces its selected ancestors to prevent duplicate counts. Use the arrow keys and Enter to navigate.
- **Study Now** brings Anki forward. From the deck browser or overview it opens the selected deck's overview. If multiple decks are selected, pick one first. An existing review stays on its current question. **Open Anki** starts or focuses the app.
- The progress estimate divides today's answers by today's answers plus remaining cards in selected decks. Repeated answers, Undo and synchronization can change this percentage. **Done for today** requires at least one answer, no remaining cards and no pending learning step today in the selection.
- Answer count and elapsed time cover selected decks. Time comes from Anki's review log. History follows each card's current deck, so moving a card can change the breakdown. The streak and **All decks** count cover the entire profile.
- **Offline** shows the last saved counts and update time. After Anki's daily cutoff, reopen Anki to refresh. An unexpected exit can take about a minute to register.

## Settings

Choose **Settings → Theme → Follow Anki**, **Light** or **Dark**. Follow Anki uses the theme reported by the desktop add-on and keeps the last reported appearance when Anki is offline. Light and Dark override Anki for the popup only.

Choose **Settings → Panel icon → Chinese character** for 安 or **Anki logo** for the installed application icon. The change applies immediately to the panel and popup. The icon, progress bar and animation preferences persist across sessions. Deck selections are stored separately for each profile.

## Local files

| Component | Location |
|---|---|
| Anki add-on | `~/.local/share/Anki2/addons21/anki_pulse/` |
| Cinnamon applet | `~/.local/share/cinnamon/applets/anki-pulse@phu/` |
| Preferences | `~/.config/anki-pulse/options.json` |
| Snapshot and activation request | `~/.cache/anki-pulse/` |
| Installation backups | `~/.local/state/anki-pulse/backups/` |

The add-on reads Anki's scheduler and review log using QueryOp. It publishes a private JSON snapshot after profile opening, reviews, Undo, screen changes and sync, with a periodic refresh every 20 seconds while Anki is open. Gio monitors changes. The snapshot holds deck names and IDs, aggregate statistics, timestamps and session metadata. It contains no card contents. Pulse requires no account or network service.

## Update, remove or restore

Run commands from the project directory as your regular user. For an applet-only change, run `bash tests/reload.sh` with Node.js available. For a full installation or update, close Anki normally, run these commands, then reopen Anki.

```bash
/usr/bin/python3 install.py install
gdbus call --session --dest org.Cinnamon --object-path /org/Cinnamon --method org.Cinnamon.ReloadXlet anki-pulse@phu APPLET
```

Run `/usr/bin/python3 install.py remove` to remove both components and the panel entry. Preferences, cache and backups remain. Restore with `/usr/bin/python3 install.py restore BACKUP_NAME`, substituting a timestamp from the backups directory. Reload the applet if restored and reopen Anki. The installer preserves unrelated panel entries and leaves Cinnamon's instance counter monotonic.

## Tests

See [verification notes](docs/verification.md). Tests use the packaged Anki at `/usr/local/share/anki`. The panel probe also requires the installed applet running on Cinnamon.

```bash
node tests/model.js
bash tests/python.sh tests/scheduler.py
bash tests/installer.sh
python3 tests/panel-probe.py
```
