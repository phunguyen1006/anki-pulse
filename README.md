<p align="center">
  <img src="docs/demo/mark.svg" width="96" height="96" alt="">
</p>

<h1 align="center">Anki Pulse</h1>

<p align="center">
  See what's due, estimate when you'll finish and review a Mandarin word from your Cinnamon panel.
</p>

<p align="center">
  <a href="#installation"><strong>Install Anki Pulse</strong></a> ·
  <a href="#new-in-21">New in 2.1</a> ·
  <a href="#preview">Preview</a> ·
  <a href="#using-anki-pulse">Usage</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="https://github.com/phunguyen1006/anki-pulse/issues">Report an issue</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Applet-2.1.0-2066ba" alt="Applet 2.1.0">
  <img src="https://img.shields.io/badge/Linux_Mint-Cinnamon-317756" alt="Linux Mint Cinnamon">
  <img src="https://img.shields.io/badge/Anki-Desktop-435168" alt="Anki Desktop">
</p>

<p align="center">
  <img src="docs/demo/panel.png" alt="Panel showing 12 new, 4 learning, 32 due, 70% complete, about 12 minutes left and the word 彩虹">
</p>

Anki Pulse connects a Python add-on in Anki Desktop to a Cinnamon panel applet. The three counts follow Anki’s **New**, **Learn** and **Due** columns. Open the popup to choose decks or jump back into a review with **Study Now**.

## New in 2.1

*All screenshots use the running applet with sample vocabulary, fictional decks and simulated study history.*

### Hover to read, click to listen

A Mandarin word appears on the panel every **15 minutes**. Try recalling its meaning before you hover. For a hint, enable **Settings → Immersion and reminders → Show pinyin on panel**.

| Hover · Light | Click · Dark |
|:---:|:---:|
| ![Light preview of 彩虹 with pinyin, definition and a highlighted example](docs/demo/immersion.png) | ![Dark vocabulary popup with the same example and a Play again button](docs/demo/word.png) |
| Preview the meaning, sentence and translation without leaving your current window. | Keep the popup open while you read. Click **Play again** to repeat the recording. |

Clicking the word plays its recording when Anki is open and audio is available. Press **Esc** or click outside to dismiss the popup. Both views follow your **Follow Anki**, **Light** or **Dark** setting. The highlighted word keeps the same size as the rest of the sentence.

The sampler favors previously studied words and words you’ve forgotten. It looks across the profile for compatible Chinese vocabulary notes with a reading, meaning and example. Offline rotation reuses the last batch until the daily cutoff.

### Switch to Pinyin automatically

<img align="right" src="docs/demo/keyboard.png" width="302" alt="Settings with Switch to Pinyin in Anki enabled">

If you use **Fcitx5** on Cinnamon, Pulse can switch input methods when you change windows.

1. Add **Pinyin** to your active Fcitx5 input method group.
2. Open **Anki Pulse → Settings** and enable **Switch to Pinyin in Anki (Fcitx5)**.
3. Switch to Anki, then back to your previous app.

| Window focus | Input method |
|---|---|
| Text editor | English (US) |
| Anki | Pinyin |
| Back to the editor | English (US) |

This option is off by default. It applies to every Anki window, regardless of deck. You can still switch manually until the next focus change.

Pulse reads the input method name to restore the last one it observed. It never reads keystrokes.

<br clear="both">

## Preview

| Light | Dark |
|:---:|:---:|
| ![Light mode with deck counts and an estimated finish time](docs/demo/light.png) | ![Dark mode with the same study session](docs/demo/dark.png) |

**How much time do I need?** In this example, 48 cards remain. At 15 seconds per answer, that’s roughly **12 minutes** of active study. Pulse uses the last seven Anki days for the selected decks, falling back to the profile average when needed. Breaks and repeated learning steps can push the finish time later.

### Compare decks and plan the week

| Deck progress | Activity heatmap |
|:---:|:---:|
| ![Four Mandarin subdecks with progress between 38 and 90 percent](docs/demo/progress.png) | ![Twelve weeks of answers with 75 active days](docs/demo/activity.png) |
| Open a deck to compare its children. Each bar measures today’s progress, not mastery. | Hover over a day to see how many answers you gave across all decks. The best run covers the displayed 12 weeks. |

| 7-day forecast | Smart reminders |
|:---:|:---:|
| ![Scheduled reviews in blue and a scenario with 20 new cards per day in green](docs/demo/forecast.png) | ![Settings for reminders, quiet hours, pinyin and immersion](docs/demo/reminders.png) |
| Compare scheduled reviews with **0, 20, 50 or 100** new cards per day. This changes only the chart. | Get a reminder for a returning learning step, a large evening backlog or an at-risk streak. Choose **Do not disturb** to pause alerts. |

The forecast starts tomorrow. Blue bars count scheduled reviews and interday learning steps before daily limits, excluding overdue cards. Green bars simulate one visit on introduction and returns after one and four days. This simple scenario does not run FSRS or modify your schedule.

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

### Reminder schedule

Open **Settings → Immersion and reminders** to control estimated time, vocabulary, pinyin and notifications. Pulse checks for a backlog of 50 or more cards from 6 PM and an at-risk streak from 8 PM. Quiet hours run from 10 PM to 8 AM local time. Alerts are spaced at least 20 minutes apart.

## Privacy

Pulse runs locally without a separate account or network service. The add-on publishes a JSON snapshot after reviews, Undo, sync and profile changes. It also refreshes every 20 seconds while Anki is open. The applet watches the file for updates.

The snapshot contains deck names and IDs, aggregate statistics, timestamps and session metadata. With Immersion enabled by default, it also contains up to 12 vocabulary samples including pronunciation, meanings, examples, translations and local audio filenames. Disable Immersion while Anki is open to clear these on the next refresh. **Keep the cache private** when sharing diagnostics.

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
node tests/insights.js
bash tests/python.sh tests/scheduler.py
bash tests/installer.sh
python3 tests/panel-probe.py
```

The scheduler and integration tests expect Anki at `/usr/local/share/anki`. The panel probe also requires a running Cinnamon session with Pulse enabled.
