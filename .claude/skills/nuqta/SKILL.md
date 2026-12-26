---
name: nuqta
description: "Edit videos in the Nuqta editor through its nuqta_* tools or the terminal: screen recordings, tutorials, zooms, highlights, magnifier, text selection, cuts, speed, graphics, captions, sounds, checking and exporting. Use when the user asks to edit, improve, check or export a video in Nuqta, or to add effects to a recording that is open there."
---

# Editing in Nuqta

The user has Nuqta open and sees every change live. You edit the timeline; you never render a video to show an edit.

## Tools
- Use the `nuqta_*` tools. Without them: `node mcp.js help` in the Nuqta folder, then `node mcp.js call <tool> @input.json`.
- The full guide, with every effect and its settings, comes from `nuqta_docs` section `nuqta` (the file `lite/agent-notes.md`). Read it before the first edit.
- Nuqta must be running (`node start.js`). Never read or change `data/project.json` by hand.

## Order of work
1. `nuqta_status`, then `nuqta_work` start with a few plain words.
2. `nuqta_look` once: what is the story, which clicks matter, what is dead waiting.
3. Cuts and speed first, all in one `nuqta_add_effects` call. Never speed up clicks, typing or a page opening.
4. Effects: `nuqta_auto_effects` from the clicks, then single ones for what the voice points at.
5. Graphics: title, step names, link, end card, in one look.
6. `nuqta_check`, fix what it calls FIX, then `nuqta_look` view `result` and look at the pictures yourself.
7. `nuqta_work` done. Say in two or three sentences what changed and what to look at.

## What makes it good
- **Hook:** the result or a clear promise in the first 3 to 5 seconds.
- **Zoom:** once onto an area, then hold. It never cuts off what it points at, nor the menus on the left. For one small line use the magnifier.
- **Highlight:** 1.5 to 2 seconds, only where the voice points, following the roundness of the button, gone before the page changes. Not the same button again and again.
- **Paragraphs:** select the words or underline them with a small zoom. No box around a paragraph.
- **Path:** show which button, what opens and what is typed. Keep the whole recording visible; do not crop its sides.
- **Words:** text on screen is exactly what is spoken at that moment. Never two texts on top of each other.
- **Look:** one theme from start to end, taken from the tool's own colours. No arrows, neon glow or default-looking boxes.
- **Sound:** soft click for a click, typing only while letters appear, music without holes and under the voice.
- **Truth:** real logos and real numbers only. Blur passwords and login codes; tell the user when an email address or a private link can be read.

## Take care
- The user's own changes stay. After a pause, call `nuqta_status` again.
- If a call answers that the user has taken over, stop and wait.
- Export, delete or replace files only when the user asks.
