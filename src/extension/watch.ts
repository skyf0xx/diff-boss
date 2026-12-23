import * as path from "node:path";
import * as vscode from "vscode";
import { commonGitDir, handoffDir, isPending, PLAN_FILE, repoForHandoffDir, workTrees } from "./handoff";

const PLANS = `{diff-boss/${PLAN_FILE},worktrees/*/diff-boss/${PLAN_FILE}}`;
const SETTLE_MS = 200;

/**
 * Calls `review` with the repository of each pending plan under the folders: the ones already
 * there, then each one written until disposal.
 */
export async function watchPlans(
  folders: readonly string[],
  review: (repo: string) => void,
): Promise<vscode.Disposable> {
  const disposables: vscode.Disposable[] = [];
  const timers = new Map<string, NodeJS.Timeout>();

  const notice = (folder: string, dir: string) => {
    clearTimeout(timers.get(dir));
    timers.set(
      dir,
      setTimeout(() => {
        timers.delete(dir);
        if (!isPending(dir)) return;
        void repoForHandoffDir(folder, dir).then((repo) => repo && review(repo), () => {});
      }, SETTLE_MS),
    );
  };

  for (const folder of folders) {
    let common: string;
    let repos: string[];
    try {
      common = await commonGitDir(folder);
      repos = await workTrees(folder);
    } catch {
      continue; // not a git repository
    }
    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(common), PLANS));
    const onPlan = (uri: vscode.Uri) => notice(folder, path.dirname(uri.fsPath));
    disposables.push(watcher, watcher.onDidCreate(onPlan), watcher.onDidChange(onPlan));
    for (const repo of repos) {
      const dir = await handoffDir(repo).catch(() => undefined);
      if (dir !== undefined) notice(folder, dir);
    }
  }

  return new vscode.Disposable(() => {
    for (const t of timers.values()) clearTimeout(t);
    for (const d of disposables) d.dispose();
  });
}
