// Brings the browser tab an agent is using to the front, through OpenCode Browse.
import { join } from "node:path";
import { homedir } from "node:os";

const browse = Bun.which("browse") ?? join(homedir(), ".local", "bin", process.platform === "win32" ? "browse.exe" : "browse");
const run = (args: string[], timeout: number, env = {}) => {
  try {
    return Bun.spawn([browse, ...args], { env: { ...process.env, ...env }, stdin: "ignore", stdout: "ignore", stderr: "ignore", timeout, windowsHide: true }).exited;
  } catch { return Promise.resolve(1); } // Browse isn't installed
};

/** Browse only lets tabs come forward when its relay was started with this switch. */
export const allowForeground = () => run(["restart"], 20_000, { OPENCODE_BROWSER_ALLOW_FOREGROUND: "1" });

export const bringForward = (tab: string) => run(["execute", "--file", join(import.meta.dir, "front.js"), "--tab", tab], 10_000);

/** The tab a Browse tool call used, if it names one. */
export function tabOf(part: any): string | undefined {
  if (!String(part.tool).startsWith("browse_")) return;
  const s = part.state;
  const tab = s.input?.tab ?? (s.status === "completed" ? String(s.output).match(/\btab"?:\s*"?(\d+)/)?.[1] : undefined);
  return tab === undefined ? undefined : String(tab);
}
