import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";

interface NestableThread {
  readonly id: ThreadId;
  readonly environmentId: EnvironmentId;
  readonly lineage: {
    readonly parentThreadId: ThreadId | null;
    readonly relationshipToParent: "fork" | "subagent" | null;
  };
  readonly group?: { readonly id: string } | null | undefined;
  readonly tags?: ReadonlyArray<string> | undefined;
}

const NEST_UNDER_TAG_PREFIX = "nest-under:";
/** The server caps a tag at 64 characters; longer ids are stored as `~` and a hash. */
const MAX_TAG_LENGTH = 64;

/** cyrb53: a fast 53-bit string hash. `mod/bin/t3-nest.mjs` must hash ids the same way. */
function hashId(id: string): string {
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

/** The thread tag that nests a thread under `parentId` in the sidebar, whatever its lineage. */
export function nestUnderTag(parentId: ThreadId): string {
  const plain = `${NEST_UNDER_TAG_PREFIX}${parentId}`;
  return plain.length <= MAX_TAG_LENGTH ? plain : `${NEST_UNDER_TAG_PREFIX}${hashId(parentId)}`;
}

/** Maps what a nest-under tag stores, an id or its hash, back to the id among `threads`. */
export function nestTagResolver(
  threads: Iterable<Pick<NestableThread, "id">>,
): (stored: string) => ThreadId | undefined {
  const byStored = new Map<string, ThreadId>();
  for (const thread of threads) {
    byStored.set(thread.id, thread.id);
    byStored.set(hashId(thread.id), thread.id);
  }
  return (stored) => byStored.get(stored);
}

/** Every nest-under tag on the thread; moving it to a new parent removes them all. */
export function nestUnderTags(thread: Pick<NestableThread, "tags">): ReadonlyArray<string> {
  return (thread.tags ?? []).filter((tag) => tag.startsWith(NEST_UNDER_TAG_PREFIX));
}

/**
 * The thread this one sits under: the latest nest-under tag, else the thread it was forked from.
 * A tag whose parent `resolve` cannot find nests nowhere. Subagents are not listed as rows, so
 * their lineage never nests.
 */
export function nestParentId(
  thread: Pick<NestableThread, "lineage" | "tags">,
  resolve: (stored: string) => ThreadId | undefined,
): ThreadId | null {
  const tag = nestUnderTags(thread).at(-1);
  if (tag !== undefined) return resolve(tag.slice(NEST_UNDER_TAG_PREFIX.length)) ?? null;
  const { parentThreadId, relationshipToParent } = thread.lineage;
  return relationshipToParent === "fork" ? parentThreadId : null;
}

function keyOf(thread: Pick<NestableThread, "environmentId" | "id">): string {
  return scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
}

/**
 * Moves each nested thread to just after its `nestParentId`, when both sit in this list and in the
 * same thread group, so a group's members stay contiguous. Threads whose parent is elsewhere keep
 * their place.
 *
 * @returns The reordered threads and, by thread key, how many levels deep each nested one sits.
 */
export function nestForkThreads<T extends NestableThread>(
  threads: readonly T[],
): { readonly threads: readonly T[]; readonly depthByKey: ReadonlyMap<string, number> } {
  const byKey = new Map(threads.map((thread) => [keyOf(thread), thread] as const));
  const resolve = nestTagResolver(threads);
  const parentKeyOf = (thread: T): string | null => {
    const parentThreadId = nestParentId(thread, resolve);
    if (parentThreadId === null) return null;
    const parentKey = keyOf({ environmentId: thread.environmentId, id: parentThreadId });
    const parent = byKey.get(parentKey);
    if (parent === undefined || (parent.group?.id ?? null) !== (thread.group?.id ?? null)) {
      return null;
    }
    return parentKey;
  };
  const childrenByParent = new Map<string, T[]>();
  const roots: T[] = [];
  for (const thread of threads) {
    const parentKey = parentKeyOf(thread);
    if (parentKey === null) {
      roots.push(thread);
    } else {
      childrenByParent.set(parentKey, [...(childrenByParent.get(parentKey) ?? []), thread]);
    }
  }
  if (childrenByParent.size === 0) return { threads, depthByKey: new Map() };

  const ordered: T[] = [];
  const depthByKey = new Map<string, number>();
  const placed = new Set<string>();
  const place = (thread: T, depth: number) => {
    const key = keyOf(thread);
    if (placed.has(key)) return;
    placed.add(key);
    ordered.push(thread);
    if (depth > 0) depthByKey.set(key, depth);
    for (const child of childrenByParent.get(key) ?? []) place(child, depth + 1);
  };
  for (const root of roots) place(root, 0);
  // A lineage cycle leaves its threads unreached from any root; they keep their own rows.
  for (const thread of threads) place(thread, 0);
  return { threads: ordered, depthByKey };
}

/**
 * Whether `candidate` sits somewhere under `thread`, so nesting `thread` under it would make a
 * cycle.
 */
export function isNestedUnder<T extends NestableThread>(
  candidate: T,
  thread: Pick<NestableThread, "id">,
  byId: ReadonlyMap<ThreadId, T>,
  resolve: (stored: string) => ThreadId | undefined = nestTagResolver(byId.values()),
): boolean {
  const seen = new Set<ThreadId>();
  for (let current: T | undefined = candidate; current !== undefined;) {
    if (seen.has(current.id)) return false;
    seen.add(current.id);
    const parentId = nestParentId(current, resolve);
    if (parentId === null) return false;
    if (parentId === thread.id) return true;
    current = byId.get(parentId);
  }
  return false;
}
