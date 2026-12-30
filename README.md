# Open ASR for OpenCode

A mic button for your terminal. Click it, say what you want, and [OpenCode](https://opencode.ai) does it, including in your real browser.

> "Open tldraw and draw a really cute cat."

Built for fun, so expect rough edges. **Windows only for now.**

## How it works

1. [TinyASR](https://github.com/dkaraush/tinyasr) turns your voice into text on your own computer. Your audio is never uploaded.
2. The text goes into OpenCode's normal prompt, so it can do anything typing can, with any model.
3. For web tasks, the agent uses your browser through [OpenCode Browse](https://github.com/anomalyco/browse), and the tab it is working in comes to the front so you can watch.

The text of what you say goes to whichever model you use in OpenCode, just as if you had typed it.

You need Windows, [git](https://git-scm.com), [OpenCode](https://opencode.ai) (tested with 1.19.6) and a microphone.

## Set up with one prompt

Open `opencode` in your home folder, paste this, and it does the setup for you:

```text
Set up "Open ASR", a mic button for OpenCode, on this computer. Go step by step, and stop and tell me if something fails.

1. Check that this is Windows and that git is installed. If not, stop and tell me what is missing.
2. Clone https://github.com/Muhammad-Owais-Warsi/open-asr into a folder called open-asr in my home folder. If that folder already exists, don't delete or overwrite it; ask me first.
3. Check that open-asr/opencode-voice/tui.tsx and open-asr/opencode-voice/vendor/en-ru-uk.tzf.gz exist.
4. Open .config/opencode/tui.json in my home folder. If it doesn't exist, create it with "$schema": "https://opencode.ai/tui.json". Add the full path of opencode-voice/tui.tsx to its "plugin" list, using forward slashes. Keep every other setting and plugin that is already there, and don't add it twice.
5. Read the file back and check that it is valid JSON and that the path in it exists.
6. Ask me if I also want it to use my browser. Only if I say yes: check whether "browse" is already installed. If it isn't, tell me to run this myself in PowerShell and follow its steps to connect my browser:
   irm https://opencode.ai/browse/install.ps1 | iex
7. Finish by telling me to close OpenCode, start it again, and click "○ Mic" next to the prompt.

Don't change anything else on my computer.
```

Then restart OpenCode and click **○ Mic**.

## Set up by hand

1. Download this project:

   ```powershell
   git clone https://github.com/Muhammad-Owais-Warsi/open-asr
   ```

2. Add the plugin to `~/.config/opencode/tui.json`, using the full path on your computer:

   ```json
   {
     "$schema": "https://opencode.ai/tui.json",
     "plugin": ["C:/path/to/open-asr/opencode-voice/tui.tsx"]
   }
   ```

3. Optional, for browser tasks: install Browse and follow its steps to connect your browser.

   ```powershell
   irm https://opencode.ai/browse/install.ps1 | iex
   ```

4. Start `opencode` and click **○ Mic** next to the prompt.

There is nothing to build and no other packages to install.

## Use it

- **Talk normally.** Each sentence is sent when you pause.
- **Change your mind.** Say something new while it is working.
- **Say "stop"** to stop the current task, or click **■ Stop**.
- **Click the mic again** to turn it off.

## Good to know

- Sentences are sent without asking you first. Keep OpenCode's permission prompts on for anything risky, and turn the mic off when you are talking to someone else.
- Live words can be wrong for a moment while you are still speaking. The finished sentence is what gets sent.
- It listens for English. The included model also covers Russian and Ukrainian; the language is set in `ear.ts`.
- The first time you turn the mic on, the plugin restarts Browse's background relay with `OPENCODE_BROWSER_ALLOW_FOREGROUND=1`, so it can bring tabs to the front.

## Files

| File | What it does |
| --- | --- |
| `opencode-voice/tui.tsx` | The mic button, the live words, sending and stopping |
| `opencode-voice/ear.ts` | Microphone and speech recognition, in a separate process |
| `opencode-voice/words.js` | What counts as "stop" and what is just noise |
| `opencode-voice/browse.ts` | Brings the agent's browser tab to the front |
| `opencode-voice/vendor/` | TinyASR, its speech model and Silero VAD |

To test without a microphone, set `VOICE_TEST_WAV` to a 16 kHz mono 16-bit WAV file before starting OpenCode.

## Licence

This project's code is [MIT](LICENSE). The files in `vendor/` keep their own licences: TinyASR and its model are Apache-2.0, and Silero VAD is MIT. See [SOURCE.txt](opencode-voice/vendor/SOURCE.txt).

This is an independent project, not affiliated with OpenCode, TinyASR or tldraw.
