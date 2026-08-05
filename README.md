# synth.veiag

**[synth.veiag.dev](https://synth.veiag.dev)**

Practise piano with your MIDI keyboard in the browser. Load a `.mid` file and
the notes fall towards an on-screen keyboard — the app waits for you to play
each one, so you set the pace, not the recording.

Nothing is uploaded anywhere. Your tracks, hand corrections and settings live
in your browser.

## What you need

A **MIDI keyboard** and **Chrome or Edge** — no other browser lets a web page
talk to MIDI devices. The page must be opened over `https://`, which
[synth.veiag.dev](https://synth.veiag.dev) already is.

Without a keyboard the app still opens: the track plays and you can watch the
notes fall. You just cannot play along.

## Getting started

1. Open the app and pick one of the three demo tracks, or drop your own `.mid`
   files onto the library.
2. If the file has many tracks, the **Tracks** panel opens by default. Mark the
   part you want to practise, leave the rest as backing, and press ▶ next to a
   track to hear it on its own.
3. Press **Space**. The app waits at each note or chord until you play it.

## Practising

**Wait mode** is the default. Playback holds on every note until you press the
right keys — a chord has to be held down all at once, and a repeated note needs
a fresh press. If you would rather roll chords, switch to *arpeggio allowed* in
Settings. There is also **Play** mode, which never waits and just counts how
many notes you hit.

**Loops** are the fastest way to drill a hard passage. Drag across the timeline
the way you select text, or press `Shift+L` to loop the current bar. The loop
can speed itself up by 5% after a set number of clean passes, and you can save
a loop as a named **section** to come back to it later.

**Hands** are split automatically, and colour tells you which is which. Where
the algorithm was unsure, the note is outlined with a dashed border — click it
to move it to the other hand. If a track in the file *is* a hand, say so in the
Tracks panel: that beats any guess. The middle mouse button disables a note
entirely, which is handy for messy files.

**Your instrument.** If you do not have 88 keys, calibrate: press your lowest
and highest key, and the app stops drawing keys you do not have. Notes that
fall outside your range can be played by the app, folded into a nearby octave,
or left alone — it will never wait for a key you physically cannot reach.

**Progress.** An attempt is a lap of the loop, a finished track, or a stretch of
playing up to the pause — but only one you actually played counts: it is
recorded when your keyboard is connected and at least eight notes went into it,
so watching the track play itself and stray key presses stay out of the history.
When an attempt ends you get a summary — the score, whether it beat your
previous attempt over the same spot, and the bar that cost you the most, with a
button to loop it right away. Bars you keep getting wrong show up as a red strip
along the top of the timeline, and the **Accuracy** button opens the whole
history: your best, the trend over recent attempts, and a ranked list of trouble
spots. In wait mode the score is the share of chords taken on the first try,
since nothing can go by unplayed; in Play mode it is the share of notes you
managed in time.

Also: metronome and count-in, speed from 25% to 150%, note names on the
falling blocks, chord names above the hit line, and notes that fall upwards if
you prefer.

## Your library

Tracks, hand corrections, sections, recorded attempts and settings are stored in
your browser. Use **Export library** to save all of it as a single file, and
**Import** to move it to another machine or browser.

Interface languages: English and Ukrainian.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play / pause |
| `Home` | Back to start |
| `←` `→` | One bar back / forward |
| `Backspace` | Undo the last jump |
| `[` `]` | Slower / faster by 5% |
| `1` `2` `3` | Both hands / right / left |
| `A` `B` | Set loop start / end here |
| `L` | Loop on / off |
| `Shift`+`L` | Loop the current bar |
| `Shift`+`←` `→` | Shrink / expand the loop |
| `M` | Metronome |
| `Esc` | Close panel |
| `?` | Show this list in the app |

## Mouse

| Action | Result |
|---|---|
| Drag across the timeline | Set a loop |
| Click the timeline | Jump there |
| `Alt` while dragging | Ignore bar snapping |
| `Ctrl`+click the timeline | Clear the loop |
| Click a falling note | Move it to the other hand |
| Middle-click a falling note | Disable the note |

Disabled notes are not played and not required — they stay on screen as a faint
ghost. Middle-click again to bring one back, or use **Restore all** in the
Hands panel.
