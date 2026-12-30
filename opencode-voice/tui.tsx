/** @jsxImportSource @opentui/solid */
// Adds a mic button to OpenCode. What you say goes through OpenCode's own prompt, so it does whatever typing would.
import type { TuiPlugin } from "@opencode-ai/plugin/tui";
import { Show, createSignal } from "solid-js";
import { join } from "node:path";
import { allowForeground, bringForward, tabOf } from "./browse";
import { isEarlyStop, isNoise, isStop } from "./words.js";

const BARS = "▁▂▃▄▅▆▇█";
// When a sentence is wider than the terminal, keep the words just spoken in view.
const latest = (text: string, room: number) => (text.length <= room ? text : "…" + text.slice(1 - room).replace(/^\S*\s/, ""));

const tui: TuiPlugin = async api => {
  const [mic, setMic] = createSignal<"off" | "starting" | "on">("off");
  const [live, setLive] = createSignal("");
  const [level, setLevel] = createSignal(0);
  let ear: ReturnType<typeof listen> | undefined;
  let stopped = false, dropped = false, frontTab = "", canFollow = false;

  const sessionID = () => (api.route.current.name === "session" ? String(api.route.current.params?.sessionID) : undefined);
  const busy = () => { const id = sessionID(); return !!id && (api.state.session.status(id)?.type ?? "idle") !== "idle"; };
  const problem = (message: string) => api.ui.toast({ title: "Voice", message, variant: "error" });

  function listen() {
    // OpenCode's program is also a Bun runtime, so nothing else needs installing.
    const child = Bun.spawn([process.execPath, join(import.meta.dir, "ear.ts")], {
      env: { ...process.env, BUN_BE_BUN: "1" }, stdin: "pipe", stdout: "pipe", stderr: "ignore", windowsHide: true,
    });
    (async () => {
      let rest = "";
      const decoder = new TextDecoder();
      for await (const chunk of child.stdout) {
        const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
        rest = lines.pop()!;
        for (const line of lines) if (line.trim()) try { heard(JSON.parse(line)); } catch { /* not ours */ }
      }
      ear = undefined;
      if (mic() !== "off") problem("Speech recognition stopped. Click the mic to try again.");
      quiet();
    })();
    return {
      send(word: "on" | "off") { child.stdin.write(word + "\n"); child.stdin.flush(); },
      quit() { child.kill(); },
    };
  }
  const quiet = () => { setMic("off"); setLive(""); setLevel(0); };

  function heard(m: { type: string; text?: string; value?: number }) {
    if (m.type === "on") setMic("on");
    else if (m.type === "off") quiet();
    else if (m.type === "level") setLevel(Math.min(BARS.length - 1, Math.floor((m.value ?? 0) * 60)));
    else if (m.type === "error") { problem(m.text!); if (mic() === "starting") quiet(); }
    else if (m.type === "partial") {
      setLive(m.text!);
      if (!stopped && busy() && isEarlyStop(m.text!)) { stopped = true; stop(); }
    } else if (m.type === "sentence") {
      const text = m.text!, already = stopped;
      setLive("");
      stopped = false;
      if (isStop(text)) { if (!already) stop(); }
      else if (!isNoise(text)) send(text);
    }
  }

  async function send(text: string) {
    frontTab = ""; // follow the agent's tab again for each new request
    try {
      // Without this the model tends to pick a stopped task back up.
      await api.client.tui.appendPrompt({ text: dropped ? `Forget the stopped task. ${text}` : text });
      dropped = false;
      await Bun.sleep(60); // let the prompt take the text before sending it
      await api.client.tui.submitPrompt();
    } catch (e) { problem(`Couldn't send "${text}"`); }
  }

  function stop() {
    const id = sessionID();
    if (!id || !busy()) return;
    dropped = true;
    api.client.session.abort({ sessionID: id }).catch(() => problem("Couldn't stop. Press Esc twice."));
  }

  function toggle() {
    if (mic() !== "off") { ear?.send("off"); return quiet(); }
    setMic("starting");
    if (!canFollow) { canFollow = true; allowForeground(); }
    ear ??= listen();
    ear.send("on");
  }

  // While listening, show the browser tab the agent is working in.
  api.event.on("message.part.updated", e => {
    const part = e.properties.part;
    if (mic() !== "on" || part.type !== "tool" || part.sessionID !== sessionID()) return;
    const tab = tabOf(part);
    if (tab && tab !== frontTab) { frontTab = tab; bringForward(tab); }
  });
  api.lifecycle.onDispose(() => ear?.quit());

  const theme = () => api.theme.current;
  // Kept short: the model and account names can fill most of this row.
  const Button = () => (
    <box onMouseUp={toggle} flexShrink={0}>
      <text wrapMode="none" fg={mic() === "on" ? theme().success : mic() === "starting" ? theme().warning : theme().text}>
        {mic() === "on" ? `● Mic ${BARS[level()]}` : mic() === "starting" ? "◌ Mic …" : "○ Mic  "}
      </text>
    </box>
  );
  const Heard = () => (
    <Show when={mic() !== "off"}>
      <box flexDirection="row" gap={2} paddingLeft={2} paddingRight={2} flexShrink={0}>
        <Show when={busy()}>
          <box onMouseUp={stop} flexShrink={0}><text wrapMode="none" fg={theme().error}>■ Stop</text></box>
        </Show>
        <text wrapMode="none" fg={live() ? theme().text : theme().textMuted}>
          {live() ? `“${latest(live(), Math.max(20, (process.stdout.columns || 80) - (busy() ? 16 : 6)))}”` : mic() === "starting" ? "Starting the microphone…" : busy() ? "Working. Say “stop”, or say something else to change the task" : "Listening. Say what you want done"}
        </text>
      </box>
    </Show>
  );

  api.slots.register({
    slots: {
      home_prompt_right: () => <Button />,
      session_prompt_right: () => <Button />,
      app_bottom: () => <Heard />,
    },
  });
};

export default { id: "open-asr.voice", tui };
