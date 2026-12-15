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
}

function keyOf(thread: Pick<NestableThread, "environmentId" | "id">): string {
  return scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
}

/**
 * Moves each fork to just after the thread it was forked from, when both sit in this list and in
 * the same thread group, so a group's members stay contiguous. Threads whose parent is elsewhere
 * keep their place.
 *
 * @returns The reordered threads and, by thread key, how many forks deep each nested one sits.
 */
export function nestForkThreads<T extends NestableThread>(
  threads: readonly T[],
): { readonly threads: readonly T[]; readonly depthByKey: ReadonlyMap<string, number> } {
  const byKey = new Map(threads.map((thread) => [keyOf(thread), thread] as const));
  const parentKeyOf = (thread: T): string | null => {
    const { parentThreadId, relationshipToParent } = thread.lineage;
    if (relationshipToParent !== "fork" || parentThreadId === null) return null;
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
