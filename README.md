# Nuqta

A free video editor for screen recordings and tutorials. It runs on your own computer, and AI agents such as Claude Code or Codex can edit in it while you watch.

![Claude walks over the whole editor and edits a video](docs/images/claude-editing.gif)

*Claude at work: it opens the menu, picks an effect, sets it on the video and puts it on the timeline. Shown about 1.8 times faster. [Watch it sharper (MP4)](docs/images/claude-editing.mp4)*

## What it can do
- Record the screen with microphone, computer sound, camera and teleprompter (Windows)
- Zoom, highlight, spotlight, blur, magnifier, drawing and text selection
- Effects by themselves from the clicks of a recording, without AI
- 20 transitions, ready-made titles and end cards, own graphics in HTML
- Several videos at once, long videos, preview in a second window
- Export for YouTube, Shorts, Reels and TikTok, with the right loudness
- An agent connector (MCP): every change appears live and can be taken back

## How it looks

**The editor:** every effect can be changed by hand.

![The Nuqta editor with a magnifier on a screen recording](docs/images/editor.png)

**Home:** record, import or start from a ready-made kind of video.

![Home page](docs/images/home.png)

**Zoom and highlight:** the view moves to a button and an outline draws itself around it.

![Zoom and highlight on a button](docs/images/effects.png)

**Text selection:** words get marked like with a mouse, with a small character if you want one.

![Text selection with a character](docs/images/select.png)

**An agent at work:** you watch every change, and can take over at any time.

![An agent editing the timeline](docs/images/agent.png)

The app in these pictures is made up for the demo.

## What you need
- [Node.js](https://nodejs.org) 22 or newer
- [ffmpeg](https://ffmpeg.org) on the PATH, for recording and export
- Chrome or Edge
- For the screen recorder: Windows and the [.NET SDK](https://dotnet.microsoft.com) 10

## Start
```
node start.js
```
Then open http://localhost:7777.

On Windows you can build the screen recorder and a small program that opens Nuqta in its own window:
```
cd recorder
dotnet build -c Release -o out
cd ..
app\build.cmd
```
Your videos are saved in the `data` folder. It is not part of the repository.

## Connect an agent
Claude Code, with the full path of your copy:
```
claude mcp add --transport stdio --scope user nuqta -- node "C:\path\to\Nuqta\mcp.js"
```
Other agents: the Chat button in Nuqta shows the steps. The skill in `.claude/skills/nuqta` teaches an agent how to edit well in Nuqta.

## Licence
[Apache License 2.0](LICENSE). You may use, change and share the code. Keep the copyright and the [NOTICE](NOTICE) file with it.
Nuqta is built on [FableCut](https://github.com/ronak-create/FableCut) (MIT); see [CREDITS.md](CREDITS.md). How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
