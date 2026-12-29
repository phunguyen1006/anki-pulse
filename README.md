<h1 align="center">Anki Pulse</h1>

<p align="center">
  See how many cards are left today, right from your Cinnamon panel.
</p>

<p align="center">
  <a href="#installation">Installation</a> ·
  <a href="#using-anki-pulse">Usage</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

| Light mode | Dark mode |
|:---:|:---:|
| ![Light popup with Spanish Vocabulary selected and 70% progress](docs/demo/light.png) | ![Dark popup showing the same decks and progress](docs/demo/dark.png) |

*Both screenshots show the real applet with fictional decks and study statistics.*

Anki Pulse pairs a small Anki add-on with a Cinnamon applet. The panel shows **New**, **Learn** and **Due** counts in the same order as Anki. Click it to switch decks, check your streak or return to your study session.

## Installation

Tested on **Linux Mint 22.3** with **Cinnamon 6.6.9** (X11) and **Anki Desktop 26.09.4**. The installer expects a native Anki installation with the standard Linux add-on directory. It uses Git, system Python 3 and PyGObject (`gi`).

1. Open Anki at least once to create your profile, then close it.
2. Run these commands as your regular user in a Cinnamon session.

   ```bash
   git clone https://github.com/phunguyen1006/anki-pulse.git
   cd anki-pulse
   /usr/bin/python3 install.py install
   ```

3. Reopen Anki. Click **安** on the left side of panel 1 and select the decks you want to track.

The installer backs up existing Pulse files and the panel configuration before making changes. It prints the backup path in the terminal.

## Using Anki Pulse

| To… | Do this |
|---|---|
| Track a deck | Check its row in the popup. Selections are saved per Anki profile. |
| Track a subdeck | Open **Settings → Decks and subdecks**. Selecting a child replaces its selected parent to avoid double counting. |
| Resume a session | Click **Study Now**. Choose a deck if prompted. An active review stays on the current question. |
| Change appearance | Under **Settings → Theme**, select **Follow Anki** (default), **Light** or **Dark**. |
| Change the icon | Under **Settings → Panel icon**, choose **安** or the Anki logo. |
| Simplify the panel | Turn off the progress bar or count animations in **Settings**. |

On first use, Pulse selects a top-level deck named `Chinese` if present. Otherwise it selects all regular top-level decks. Use the arrow keys and Enter to navigate the menu.

### Reading the numbers

The three counts come from Anki’s scheduler and respect daily limits. **Progress** estimates how much work is left using today’s answers and the remaining cards in your selection.

In the demo, 112 answers and 48 remaining cards give **112 ÷ (112 + 48) = 70%**. A card can return for another learning step, so the percentage can move backward. **Done for today** appears after you have studied and there are no remaining cards or pending learning steps today in the selection.

Answer counts and study time cover the selected decks. Time comes from Anki’s review log. Moving a card between decks can change the breakdown. The streak and **All decks** total cover the entire profile.

## Privacy

Pulse runs locally without a separate account or network service. The add-on publishes a JSON snapshot after reviews, Undo, sync and profile changes. It also refreshes every 20 seconds while Anki is open. The applet watches the file for updates.

The snapshot contains deck names and IDs, aggregate statistics, timestamps and session metadata. It excludes card questions and answers. **Keep the cache private** when sharing diagnostics.

<details>
<summary>Local files and directories</summary>

| Component | Path |
|---|---|
| Anki add-on | `~/.local/share/Anki2/addons21/anki_pulse/` |
| Cinnamon applet | `~/.local/share/cinnamon/applets/anki-pulse@phu/` |
| Preferences | `~/.config/anki-pulse/options.json` |
| Snapshot and activation request | `~/.cache/anki-pulse/` |
| Installation backups | `~/.local/state/anki-pulse/backups/` |

</details>

## Troubleshooting

**The panel says Offline.** Pulse keeps the last known counts and update time when Anki closes. Click **Open Anki** to refresh. After Anki’s daily cutoff, Pulse hides yesterday’s counts until it receives a fresh snapshot.

**The numbers differ from what I expected.** Compare the selected rows with the same rows in Anki’s Decks view. Check daily limits and whether a parent or a subdeck is selected.

**The applet is missing.** Check Cinnamon’s Applets settings for Anki Pulse. If the applet is enabled but shows an older version, run the reload command below.

## Updating and removal

Close Anki first. From the cloned directory, update both components and reload the applet, then reopen Anki.

```bash
git pull --ff-only
/usr/bin/python3 install.py install
gdbus call --session --dest org.Cinnamon --object-path /org/Cinnamon --method org.Cinnamon.ReloadXlet anki-pulse@phu APPLET
```

To remove the add-on, applet and panel entry, run `/usr/bin/python3 install.py remove`. Preferences, cache and backups remain on disk.

To restore a backup, run `/usr/bin/python3 install.py restore BACKUP_NAME` with the timestamped directory name from the backups folder. Reload the applet if restored and reopen Anki.

## Development

The Python add-on lives in [anki_pulse](anki_pulse/) and the JavaScript applet in [anki-pulse@phu](anki-pulse@phu/). See the [verification notes](docs/verification.md) for test coverage and limitations.

```bash
node tests/model.js
bash tests/python.sh tests/scheduler.py
bash tests/installer.sh
python3 tests/panel-probe.py
```

The scheduler and integration tests expect Anki at `/usr/local/share/anki`. The panel probe also requires a running Cinnamon session with Pulse enabled.
