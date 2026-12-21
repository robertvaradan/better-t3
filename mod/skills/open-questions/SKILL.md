---
name: open-questions
description: Record decisions you need from the user as "open questions" that Better T3 lists in the thread's side panel, each with its full context and images, and clear them once answered. Use whenever you are blocked on, or about to restate, a question only the user can answer, especially in orchestrator flows with several agents, and whenever the user answers one.
---

# Open questions

Better T3 shows an "Open questions" section in a thread's side panel. Each question is one markdown file in `.t3/questions/<thread id>/`, inside the folder the thread works in (the folder you started in). The panel lists the files, and clicking one opens it rendered in the side panel. The user reads the full context there instead of a summary in chat, and can quote parts of it in their reply.

The list belongs to whichever thread writes the file. Its folder is named after your thread id, `$T3CODE_THREAD_ID`, with each `:`, `*`, `?`, `"`, `<`, `>`, `|` and `\` replaced by `_`, since Windows does not allow them in a file name. In bash: `q=".t3/questions/$(printf %s "$T3CODE_THREAD_ID" | tr ':*?"<>|\\' '________')"`.

## Add a question

1. In a git repository, make sure the folder is ignored, so it never shows up as a change:
   `f="$(git rev-parse --git-common-dir)/info/exclude"; grep -qxF '.t3/questions/' "$f" || echo '.t3/questions/' >> "$f"`
2. Write `$q/<short-slug>.md`:

```markdown
---
title: The question, as one short line
summary: One sentence on what the decision changes.
---

## Question

The exact question.

## Context

Everything needed to answer it without reading the chat: what prompted it, what you found, quotes, file paths with line numbers, and links. Keep the original wording of anything you quote.

## Options

Each option with what it costs and what it gets.

## Recommendation

Your pick and why.
```

3. For images, such as screenshots or mockups, copy them into `$q/assets/` and link them by relative path: `![What it shows](assets/name.png)`.
4. Tell the user in chat, in one line, that you added the question.

## Keep it accurate

- When something new bears on a question, edit its file. Don't restate the question in chat from memory.
- When the user answers, or the question stops mattering, delete its file and any images only it used.
- An orchestrator that answers a child's question tells that child, and the child deletes the file.
