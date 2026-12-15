import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { nestForkThreads } from "./sidebarThreadNesting";

const environmentId = EnvironmentId.make("environment");

function thread(
  id: string,
  options: { forkOf?: string; subagentOf?: string; group?: string } = {},
) {
  const parent = options.forkOf ?? options.subagentOf ?? null;
  return {
    id: ThreadId.make(id),
    environmentId,
    lineage: {
      parentThreadId: parent === null ? null : ThreadId.make(parent),
      relationshipToParent: options.forkOf
        ? ("fork" as const)
        : options.subagentOf
          ? ("subagent" as const)
          : null,
    },
    group: options.group ? { id: options.group } : null,
  };
}

const ids = (result: ReturnType<typeof nestForkThreads>) => result.threads.map((item) => item.id);

describe("nestForkThreads", () => {
  it("moves forks under their parent, nested by depth", () => {
    const result = nestForkThreads([
      thread("grandchild", { forkOf: "child" }),
      thread("other"),
      thread("parent"),
      thread("child", { forkOf: "parent" }),
    ]);
    expect(ids(result)).toEqual(["other", "parent", "child", "grandchild"]);
    expect([...result.depthByKey.values()]).toEqual([1, 2]);
  });

  it("leaves a fork in place when its parent is in another list or group", () => {
    const threads = [
      thread("orphan", { forkOf: "missing" }),
      thread("parent", { group: "a" }),
      thread("child", { forkOf: "parent", group: "b" }),
      thread("helper", { subagentOf: "parent", group: "a" }),
    ];
    const result = nestForkThreads(threads);
    expect(ids(result)).toEqual(["orphan", "parent", "child", "helper"]);
    expect(result.depthByKey.size).toBe(0);
  });

  it("keeps every thread of a lineage cycle", () => {
    const result = nestForkThreads([thread("a", { forkOf: "b" }), thread("b", { forkOf: "a" })]);
    expect(ids(result).toSorted()).toEqual(["a", "b"]);
  });
});
