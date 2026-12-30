# OpenASR

Voice input for [OpenCode](https://opencode.ai). Speech is transcribed locally with [TinyASR](https://github.com/dkaraush/tinyasr) and sent to the agent as a prompt. With [Browse](https://github.com/anomalyco/browse) installed, the agent can also work in your browser.

https://github.com/user-attachments/assets/02682d8b-dccf-4710-88f7-1dae095a87c1

*The demo uses an AI-generated voice, and waiting time is cut.*

## Requirements

- Windows
- [OpenCode](https://opencode.ai) (tested with 1.19.6)
- [Git](https://git-scm.com) and a microphone

## Install

Run `opencode` in your home folder and paste this prompt:

```text
Set up OpenASR, a voice input plugin for OpenCode, on this computer. Go step by step, and stop and tell me if something fails.

1. Check that this is Windows and that git is installed. If not, stop and tell me what is missing.
2. Clone https://github.com/Muhammad-Owais-Warsi/OpenASR into a folder called OpenASR in my home folder. If that folder already exists, don't delete or overwrite it; ask me first.
3. Check that OpenASR/opencode-voice/tui.tsx and OpenASR/opencode-voice/vendor/en-ru-uk.tzf.gz exist.
4. Open .config/opencode/tui.json in my home folder. If it doesn't exist, create it with "$schema": "https://opencode.ai/tui.json". Add the full path of opencode-voice/tui.tsx to its "plugin" list, using forward slashes. Keep every other setting and plugin that is already there, and don't add it twice.
5. Read the file back and check that it is valid JSON and that the path in it exists.
6. Ask me if I also want it to use my browser. Only if I say yes: check whether "browse" is already installed. If it isn't, tell me to run this myself in PowerShell and follow its steps to connect my browser:
   irm https://opencode.ai/browse/install.ps1 | iex
7. Finish by telling me to close OpenCode, start it again, and click "○ Mic" next to the prompt.

Don't change anything else on my computer.
```

<details>
<summary>Install manually</summary>

1. Clone the repository:

   ```powershell
   git clone https://github.com/Muhammad-Owais-Warsi/OpenASR
   ```

2. Add the plugin to `~/.config/opencode/tui.json` with its full path:

   ```json
   {
     "$schema": "https://opencode.ai/tui.json",
     "plugin": ["C:/path/to/OpenASR/opencode-voice/tui.tsx"]
   }
   ```

3. For browser tasks, install Browse and connect your browser:

   ```powershell
   irm https://opencode.ai/browse/install.ps1 | iex
   ```

4. Restart OpenCode.

</details>

## Usage

- Click **○ Mic** next to the prompt to start or stop listening.
- Each sentence is sent when you pause. Speak again to change the task.
- Say "stop" or click **■ Stop** to cancel the current task.

## Notes

- Audio stays on your computer. The transcribed text goes to the model you use in OpenCode.
- Sentences are sent without confirmation, so keep OpenCode's permission prompts on.
- Speech recognition is set to English.
- Turning the mic on restarts the Browse relay with `OPENCODE_BROWSER_ALLOW_FOREGROUND=1`, so the agent's tab can come to the front.

## License

[MIT](LICENSE). Bundled TinyASR and Silero VAD files keep [their own licenses](opencode-voice/vendor/SOURCE.txt). OpenASR is an independent project, not affiliated with OpenCode.
