#!/usr/bin/env node
/**
 * Nests T3 Code threads in the Better T3 sidebar by setting `nest-under:<thread id>` thread tags on
 * the T3 server running on this machine. Run with no arguments for usage.
 */
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

const NEST_UNDER_PREFIX = "nest-under:";
const MAX_TAG_LENGTH = 64;
const usage = `Usage:
  t3-nest nest <child-thread-id> <parent-thread-id>   Nest the child under the parent.
  t3-nest unnest <thread-id>                          Move the thread back to the top level.
  t3-nest show <thread-id>                            Print the thread's title and tags.
"this" stands for the current thread (T3CODE_THREAD_ID).`;

/** cyrb53, the same hash as `hashId` in apps/web/src/components/sidebar/sidebarThreadNesting.ts. */
function hashId(id) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < id.length; index++) {
    const code = id.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `~${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}

function nestUnderTag(parentId) {
  const plain = `${NEST_UNDER_PREFIX}${parentId}`;
  return plain.length <= MAX_TAG_LENGTH ? plain : `${NEST_UNDER_PREFIX}${hashId(parentId)}`;
}

function t3Home() {
  return process.env.T3CODE_HOME || NodePath.join(NodeOS.homedir(), ".t3");
}

function readServer() {
  const runtimePath = NodePath.join(t3Home(), "userdata", "server-runtime.json");
  const runtime = JSON.parse(NodeFS.readFileSync(runtimePath, "utf8"));
  if (!runtime.origin) throw new Error(`No running T3 server is recorded in ${runtimePath}.`);
  return { origin: runtime.origin, version: runtime.serverVersion };
}

function t3Binary(version) {
  const candidate = NodePath.join(t3Home(), "runtime", "versions", version, "t3");
  return NodeFS.existsSync(candidate) ? candidate : "t3";
}

function issueSession(version) {
  const issued = NodeChildProcess.execFileSync(
    t3Binary(version),
    [
      "auth",
      "session",
      "issue",
      "--scope",
      "orchestration:read",
      "--scope",
      "orchestration:operate",
      "--ttl",
      "5m",
      "--label",
      "better-t3 t3-nest",
      "--json",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const { sessionId, token } = JSON.parse(issued);
  return {
    token,
    revoke: () =>
      NodeChildProcess.execFileSync(t3Binary(version), ["auth", "session", "revoke", sessionId], {
        stdio: "ignore",
      }),
  };
}

function connect() {
  const { origin, version } = readServer();
  const url = new URL("/ws?orchestrationProtocol=2", origin.replace(/^http/, "ws"));
  const session = issueSession(version);
  const socket = new WebSocket(url, { headers: { authorization: `Bearer ${session.token}` } });
  const pending = new Map();
  let nextId = 0;
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (message._tag === "Ping") socket.send(JSON.stringify({ _tag: "Pong" }));
    if (message._tag !== "Exit") return;
    const waiter = pending.get(message.requestId);
    pending.delete(message.requestId);
    if (message.exit._tag === "Success") waiter?.resolve(message.exit.value);
    else waiter?.reject(new Error(JSON.stringify(message.exit.cause ?? message.exit)));
  });
  const opened = new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error(`Could not connect to ${url}.`)), {
      once: true,
    });
  });
  return {
    async call(tag, payload) {
      await opened;
      const id = String(nextId++);
      const result = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
      socket.send(JSON.stringify({ _tag: "Request", id, tag, payload, headers: [] }));
      return result;
    },
    close() {
      socket.close();
      session.revoke();
    },
  };
}

async function readThread(client, threadId) {
  const family = await client.call("orchestration.getThreadFamily", { threadId });
  const thread = family.threads?.find((candidate) => candidate.id === threadId);
  if (!thread) throw new Error(`Thread ${threadId} was not found on this machine's T3 server.`);
  return thread;
}

function setTag(client, threadId, tag, tagged) {
  return client.call("orchestration.dispatchCommand", {
    type: "thread.tag.set",
    commandId: NodeCrypto.randomUUID(),
    threadId,
    tag,
    tagged,
  });
}

async function unnestAll(client, thread) {
  for (const tag of (thread.tags ?? []).filter((item) => item.startsWith(NEST_UNDER_PREFIX))) {
    await setTag(client, thread.id, tag, false);
  }
}

function resolveId(value) {
  if (value !== "this") return value;
  if (!process.env.T3CODE_THREAD_ID) throw new Error('"this" needs T3CODE_THREAD_ID to be set.');
  return process.env.T3CODE_THREAD_ID;
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const ids = rest.map(resolveId);
  const arity = { nest: 2, unnest: 1, show: 1 }[command];
  if (arity === undefined || ids.length !== arity) {
    console.error(usage);
    process.exitCode = 2;
    return;
  }
  const client = connect();
  try {
    const thread = await readThread(client, ids[0]);
    if (command === "show") {
      console.log(JSON.stringify({ id: thread.id, title: thread.title, tags: thread.tags ?? [] }));
      return;
    }
    if (command === "nest") {
      const [childId, parentId] = ids;
      if (childId === parentId) throw new Error("A thread cannot nest under itself.");
      const parent = await readThread(client, parentId);
      await unnestAll(client, thread);
      await setTag(client, childId, nestUnderTag(parentId), true);
      console.log(`Nested "${thread.title}" under "${parent.title}".`);
      return;
    }
    await unnestAll(client, thread);
    console.log(`Unnested "${thread.title}".`);
  } finally {
    client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
