#!/usr/bin/env node
/**
 * Claude Code UserPromptSubmit hook: in a T3 Code thread whose branch names a Linear ticket, asks
 * the agent to link it and to group the thread under its parent ticket. Hooks cannot call T3's MCP
 * server or Linear themselves.
 * Usage: node link-linear-tickets.mjs --workspace <linear-workspace-slug> --team <KEY> [--team <KEY>]
 */
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeUtil from "node:util";

const statePath = NodePath.join(NodeOS.homedir(), ".cache", "better-t3", "asked-tickets.json");

function readJson(path, fallback) {
  try {
    return JSON.parse(NodeFS.readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function currentBranch(cwd) {
  try {
    return NodeChildProcess.execFileSync("git", ["-C", cwd, "branch", "--show-current"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function ticketIds(branch, teams) {
  const ids = [...branch.matchAll(/(?:^|[^a-z0-9])([a-z][a-z0-9]{1,9})-(\d+)(?![0-9])/gi)]
    .map(([, team, number]) => `${team.toUpperCase()}-${number}`)
    .filter((id) => teams.includes(id.split("-")[0]));
  return [...new Set(ids)];
}

function main() {
  const threadId = process.env.T3CODE_THREAD_ID;
  if (!threadId) return;

  const { values } = NodeUtil.parseArgs({
    options: {
      workspace: { type: "string" },
      team: { type: "string", multiple: true },
    },
  });
  const teams = (values.team ?? []).map((team) => team.toUpperCase());
  if (!values.workspace || teams.length === 0) {
    throw new Error("link-linear-tickets needs --workspace and at least one --team.");
  }

  const input = readJson("/dev/stdin", {});
  const branch = currentBranch(input.cwd || process.cwd());
  const ids = ticketIds(branch, teams);
  if (ids.length === 0) return;

  const state = readJson(statePath, {});
  const asked = state[threadId] ?? [];
  const fresh = ids.filter((id) => !asked.includes(id));
  if (fresh.length === 0) return;

  const urls = fresh.map((id) => `https://linear.app/${values.workspace}/issue/${id}`);
  const additionalContext = [
    `This T3 Code thread's branch \`${branch}\` names Linear ${fresh.length === 1 ? "ticket" : "tickets"} ${fresh.join(", ")}.`,
    `Before other work, call the T3 Code \`link_issue\` tool once per ticket with its url (${urls.join(", ")}), so the ticket shows in the thread panel.`,
    `Then, if the T3 Code \`t3_thread_group\` tool is available and this thread is in no group, pick the ticket to group under: ${fresh[0]} itself when Linear's \`list_issues\` with \`parentId: "${fresh[0]}"\` returns any sub-issues, otherwise its parent from Linear's \`get_issue\` (\`parentId\`), otherwise none.`,
    "Call `t3_thread_group` with action `group` and group id `linear-<identifier, lowercase>` and name `<IDENTIFIER> <title>`, cut to 80 characters, for the picked ticket. Pick none: leave the thread ungrouped.",
    "These steps are idempotent. Do not mention them to the user unless one fails; if one fails, say why in one line and continue.",
  ].join(" ");

  NodeFS.mkdirSync(NodePath.dirname(statePath), { recursive: true });
  NodeFS.writeFileSync(
    statePath,
    JSON.stringify({ ...state, [threadId]: [...asked, ...fresh] }, null, 2),
  );
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext },
    }),
  );
}

main();
