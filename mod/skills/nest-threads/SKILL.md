---
name: nest-threads
description: Nest T3 Code threads under other threads in the Better T3 sidebar, or move them back to the top level. Use when the user asks to nest, parent, organize into a hierarchy, or restructure their T3 threads, or to put a thread under another one.
---

# Nest threads

Better T3 indents a thread under its parent in the sidebar. The parent is recorded as a `nest-under:` tag on the thread, and `t3-nest` sets it on the T3 server running on this machine. T3's own tools cannot set thread tags, so use this script, not `t3_thread_group` or relaunching threads.

```sh
node ~/Documents/better-t3/mod/bin/t3-nest.mjs nest <child-thread-id> <parent-thread-id>
node ~/Documents/better-t3/mod/bin/t3-nest.mjs unnest <thread-id>
node ~/Documents/better-t3/mod/bin/t3-nest.mjs show <thread-id>
```

`this` stands for the current thread. Find thread ids with `t3_thread_list`, or with `t3 thread list` run from the project folder. Each thread has one parent: `nest` replaces any earlier one. The sidebar indents up to three levels, and deeper threads line up with the third.

A nested thread only shows under its parent when both are in the same project, the same sidebar section (pinned, active, working, snoozed, or settled), and the same thread group. Tell the user when a parent you picked sits in another section, since the child will stay at the top level there.

When restructuring many threads, propose the tree to the user first, then apply it.
