# How Nuqta is built

Nuqta is a layer (`lite/`) on top of the FableCut 1.24.0 editor (`fablecut/`). The base stays almost untouched, our scripts wrap its functions.
When the base is updated, check these wrappers again.

## Changes inside `fablecut/`
- `delivery.js`, `encode-profiles.js` (and one line of `test/rest-api.test.js`): `-thread_queue_size` removed from the input, because ffmpeg 9.1 refuses it there and every export failed.
- Left out of this repository: the base project's website (`docs/`) and its GitHub settings.

## Main parts
| File | What it does |
|---|---|
| `start.js` | starts the server: first the routes of `lite/server.js`, then the base |
| `mcp.js` | the connector for agents (`nuqta_*` tools), also usable in a terminal: `node mcp.js help` |
| `lite/server.js` | adds our scripts to the page, media with ETag, recorder and still pictures |
| `lite/engine.js`, `clips.js` | zoom, spotlight, highlight, blur, recorded mouse |
| `lite/ui.js`, `home.js`, `lite.css` | the Simple screen and Home |
| `lite/hands.js`, `layers.js`, `rows.js`, `copy.js` | editing by hand on the picture and on the timeline |
| `lite/magnify.js`, `line.js`, `pen.js`, `select.js`, `join.js` | magnifier, moving outlines, drawing, text selection, transitions |
| `lite/graphics.js`, `gfx.js`, `html-clip.js`, `cook.js` | ready-made graphics and own HTML graphics |
| `lite/auto.js`, `analyse.js`, `seen.js` | auto effects from the clicks of a recording |
| `lite/agent.js`, `agent-notes.md`, `watch.js`, `crew.js`, `turn.js` | what agents can do, their guide, the view-only screen while they work |
| `lite/chat.js`, `chat-ui.js`, `ask.js` | chat with a Claude Code or Codex that is already on the computer |
| `lite/safe.js`, `tabs.js`, `video.js` | safe saving, several videos at once |
| `lite/smooth.js`, `stills.js`, `fast-export.js`, `long-export.js` | long videos: playing, moving through them, exporting |
| `lite/check.js` | "Check my video" |
| `recorder/` | the Windows screen recorder (C#) |
| `app/` | the small program that opens Nuqta in a window of its own |

Everything a person makes (videos, recordings, exports, own characters) is in `data/`, which is never part of the repository.

# Notes on the changes

## 24 Dec 2026, afternoon: recording repairs
- **Microphone was almost silent** on this laptop: the ordinary Windows mode took the voice for noise (25 to 30 dB quieter). `Audio.cs` now takes the raw microphone; `Voice()` in `Program.cs` removes hum and hiss when saving and brings the voice to -18 LUFS. Windows' own voice mode was tried and left out: it comes 0.14 s late. Microphone against computer sound: 8 ms.
- **A key or click while it was saving ended the recorder** and the recording was lost: `Tell()` in `Program.cs`.
- **Custom area**: `Picker` in `Screen.cs` keeps the box after drawing (move, 8 handles, shapes, arrow keys, Enter, Esc), remembers the last one (`last`), and nothing starts before "Record". `Mark` keeps the part marked during the countdown and the recording; it is not in the video. The stop bar sits under the part.
- The computer's sound is on by default. "Hide Nuqta while recording" (`hide`) minimises the window whose title has "Nuqta".
- One voice clip named "Your voice"; a sound with one channel plays in both ears (was left only), also for imported videos (`both()` in `ui.js`).
- Test switch `NQ_TEST_PICK`: plays a hand in the picker without taking the mouse.

## 24 Dec 2026, evening: second wish list, view-only screen, several videos at once
New files in `lite/`: `canvas.js` (background, size, roundness, shadow: `project.nqFrame`), `mark.js` (own watermark: `project.nqMark`), `part.js` (quick cut, faster, slower, hold), `tabs.js` (videos in tabs), `watch.js` (view-only while an agent edits), `turn.js` (whose turn it is, for each video), `video.js` (finds the file of any video), `seen.js` + `found.js` (clicks found in recordings of other recorders, saved in `data/seen/`), `look.js` (contact sheet for the agent). `app/Nuqta.cs` makes `Nuqta.exe`: starts the server when needed and opens Chrome or Edge as an app window.
- **Two videos at the same time**: an agent belongs to one video from `nuqta_work start` to `done` (chat: the video it was written in). When the user opens another one, `safe.js` sends the agent's reads and writes of `project.json` to `projects/<id>/project.json`. One lock file covers opening, copying, renaming and writing. Pictures and exports of a video that is not open run in the hidden browser with `&nqv=<id>`; its `PUT /api/project` is refused (409).
- The connector can't open another video on the screen while it works in the background, and stops when its video was deleted.
- `chat-ui.js`: a message belongs to the video it was written in, also when the tab is changed in the same moment. `chat.js` gives the video back when a chat ends, however it ended.
- `clips.js`: `round: 9` in a highlight means rounded corners; only `round: true` makes an oval.
- Recorder: bar with pause, start again, delete and microphone off/on; a paused part is cut out without encoding again.
- Changing the tab is blocked while the open video is being exported.
- Test switches: `NQ_TEST_CAM`, `NQ_TEST_MUTE`, `NQ_TEST_PICK`, `NQ_TEST_BAR`.

## 24 Dec 2026, night: text selection, characters, agent's icon at work, windows that refresh themselves
New files in `lite/`:
- `select.js`: the text selection as plain numbers (page and node): finds the lines of text in a gray picture (`rowsOf`, `fit`), the times of cursor, zoom and character (`plan`, `state`), its small zoom (`camera`) and its sounds (`cues`).
- `select-ui.js`: draws it (wraps `drawClip`), the settings, key 8, and finds the words again when the box was moved. Clip kind `select`, `props.sel`.
- `buddy.js`: the characters (Nuqta, Claude, ChatGPT, Gemini, Cursor, robot, or a picture `m:<media id>`), drawn from numbers, no files. `dark: true` = light arms with a thin dark edge.
- `crew.js`: the agent's character on the editor's screen (page elements over the timeline, never in the canvas, so never in an export). Switch "Show it at work" in the Changes tab.
- `fresh.js`: an open window loads the new version by itself after an update, when nothing is unsaved, playing, being recorded or exported. The server sends the version as `page` in `/api/lite/agent`.
Changed: `clips.js` (`KIND.select`; a selection brings its own zoom, a real zoom block at the same time wins, two that touch glide), `agent.js` (type `select`: reads the frame with ffmpeg and finds the lines itself), `check.js`, `hands.js`, `ui.js`, `team.js`, `watch.js`, `server.js` (`did` = the last thing an agent did, kept 3 s for calls from a terminal).
- For tests with the terminal set `FABLECUT_PORT` too: `PORT` alone lets `nuqta_frame` and `nuqta_check` talk to the user's editor on 7777.

## 24 Dec 2026, late night: own characters, effects over effects, preview in a new tab
New files in `lite/`:
- `cast.js` (server): the user's own characters in `data/cast/<id>/` (`cast.json` = joints and places of the parts, `parts.png`; `source/` = the sheet and the scripts that cut it). They are the user's data and never part of a release. The page gets the list as `window.NQ_CAST`, the picture comes from `/lite/cast/<id>/parts.png`. In a clip: `props.sel.who = "f:<id>"`, `sel.end = "wave"` (left out: arms folded). A character that is not on this computer is drawn as Nuqta.
- `figure.js`: moves such a character: cut-out parts on joints, feet placed by calculation so they never slide, head taken from the sheet unchanged.
- `view.js`: the preview in a tab of its own, `/?view=1`, opened with the button at the right of the play line. The same page with only the video, a bar and the play buttons. It never saves (page and server both refuse), is not counted as the user's editor (`ghost()` in `server.js`), follows changes over the server's events and the editor's playhead over a BroadcastChannel; only one of the two plays. The browser pane of the Claude app turns every new tab into the same tab, so there (and where pop-ups are blocked) the page lies over the editor in a frame (`#nqInside`), with "Back to the editor" and Esc; the editor keeps its undo steps.
Changed: `clips.js` (`view()` has levels: a zoom over a zoom glides from the lower view and back; `zoomRoom` never touches the zoom that is there; gaps under .12 s no longer flash the whole picture), `engine.js` (`spotlight()` joins spotlights that overlap into one dark layer), `ui.js` (the hint while drawing a box lies on the play line, before it covered the top of the video and no box could start there), `select.js`, `select-ui.js`, `agent.js`, `check.js`, `crew.js`, `server.js`, `lite.css`.
- Selecting words on a magnifier's card (24 Dec 2026): `C.magHost` in `clips.js` says which card a selection belongs to, `magnify.js` draws it on the card (`NQ.onCard`), `placed()` in `select-ui.js` turns the small words into the large ones. `icon` in a `cast.json` (a small picture as data URL) = that channel's logo as a walking icon, `who: "i:<id>"`.

## 24 Dec 2026, last: the agent's work is shown step by step
- `crew.js` (`lead`, `direct`, `part`): what an agent changed is shown one after the other: menu button, card in the panel, box on the video, lane, settings on the right. Only the screen waits: `wait` = clips not shown yet (class `nq-wait`, and left out of `visibleClipsAt` while the video stands still). The project is complete from the first moment, so saving, playing and exporting never miss anything. New things are found in a wrapped `applyProject` during `syncFromServer`.
- It ends at once and shows everything when the user takes over, looks away, exports, or opens another video; the user's own panel and tab come back (`NQ.rail(k, true)` = open a panel without keeping it as the user's choice). Off when "Show it at work" or "While it edits, I only watch" is off, in the preview tab and in export pages.
- Long lists go faster and in handfuls: 30 effects take about 10 s, five about 15 to 20 s.
- `agent.js` `diff`: changes of the canvas and the watermark count as changes now. Before, they were missing in "What it changed" and could not be taken back.

## 24 Dec 2026: mouse angle and shapes
- `engine.js`: `NQ.drawMouse` draws one mouse (shapes in `NQ.MICE`), turned around its tip by `props.cursor.angle`; `ui.js`: picture tiles, outline colour, and a button at the top of a recording's settings. Only for recordings made in Nuqta (`props.cursor.src`). A mouse baked into another recorder's video cannot be changed yet.

## 24 Dec 2026: several colours, and a soft sound with every highlight, drawing and selection
- `line.js` `PAINT`: a mix `{c: 2-5 colours, how: line|ring|middle, a, run}`, checked by `clean`, drawn by `brush` (a canvas gradient, worked out from the time alone). It lies in `props.paint` beside the single colour (stroke, fill, color, card, bgColor), and as `paint` in the settings of the mouse, canvas, watermark, camera border and auto effects. Without it everything is drawn exactly as before.
- `ui.js`: `F.color(label, val, set, many)` shows Single / Multicolour; `many(obj, key, type)` keeps the mix and remembers it for the next effect of that kind. Not for the spotlight's shade, the letters on a magnifier, and the graphics (they have their own looks).
- Text (`engine.js`): the base fills word by word, so while it draws, `fillStyle` is swapped for the mix laid over the whole text.
- Sounds: `props.snd {off, name, vol}`, made by `C.cuesOf` / `C.gfxSounds` as linked clips with `props.cue`; rows and syncing in `select-ui.js` (`NQ.sfx`). Highlights and drawings from before, and those of the auto effects, have no `snd` and stay silent until switched on. A linked sound changed on the timeline keeps its loudness (`adopt`).

## 25 Dec 2026: long videos play smoothly, transitions, a new Home page
- `smooth.js`: players only near the playhead (5 s ahead, 3 s behind); the sound leads and the picture follows with small speed changes, a jump only when far off; the timeline is not rebuilt for thumbnails and waves while playing; the preview tab does no timeline work at all. Does nothing in an export.
- `cook.js` + `cook.html`: moving graphics (HTML clips) are made ahead of time, while playing, in up to three hidden helper pages. Each has a process of its own (the other local name of this computer, and the sandbox), so the page that plays never waits. `html-clip.js` `next()` orders the frames, at a lower rate when the computer is slow. Paused pictures and exports are made as before, exact.
- Measured on a 9:53 video with 631 clips: 2 to 6 pictures a second before in the bad places, 55 to 59 now; voice against picture 5 ms off (middle value), no jumps in the voice (before: up to 51 in 6 s); memory 818 MB to about 30 MB.
- `join.js`: transitions, 20 kinds, in Effects → Transitions. `props.join {own, type, dur}` on the second clip; the last picture of the first clip stands still meanwhile (`/api/lite/still`), so nothing moves on the timeline. `own` = the clip's id: after a split the new piece has none. `canvas.js`: shadow and border now turn, squeeze and open with the picture (the grey plate in a flip).
- `home.js`: the Home page (menu, create, six ways to begin, four cards, videos with search, list view, rename, copy, trash). `ui.js` only calls it.
- New page files must stand in two places in `server.js`: the script list and the list of files it may serve. A change of `server.js` needs Nuqta closed and opened once.

## 25 Dec 2026, afternoon: 20 minute videos (tested with 1262 clips)
- `rows.js` (first of our page files): the timeline draws only the clips on the screen and one screen beside it, keeps what is unchanged, and `NQROWS.bring(id)` draws one far away. Undo steps are kept as differences (`runtime.undo` / `redo` are getters). Opens at the main lane V1. Red bar when saving fails (drive full). An agent's edit no longer rebuilds the media list at once.
- `stills.js` + `still-sheet.js` (`GET /api/lite/stills`): while the playhead is dragged fast, a small picture stands in until the player is there. Kept in `data/analysis/stills`, at most 300. Never in an export.
- `copy.js`: Ctrl+C, Ctrl+X, Ctrl+V for clips, also into another video.
- `long-export.js`: an export opens players only near the picture being made (the base opened one for every clip first), and mixes the sound in pieces of 20 s that glide into each other (the base: one go, all clips the whole time). Mixed in pieces and in one go is the same sound (compared over 65 s, with and without effects). Pitch effects still go in one go.
- `safe.js` writes project files without spaces (a third of the size). `clips.js` `view()` looks only at the zooms near the time.
- Anything new that looks for a clip's element on the timeline must expect that it is not there: use `NQROWS.bring` or `NQROWS.shown`.
- Before this, a 9:52 video with 662 clips could stop at 31% with "the export stalled": 142 players were open. Now it comes out whole. A recording that gives no picture for 12 s is read by a player instead (`NQ.lateReads` counts them).
- A test copy of a video needs the graphics' `.html` files too (`props`, not `project.media`); without them an export leaves the graphics out without a word.
