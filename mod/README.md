# Better T3

A custom frontend for the T3 Code desktop app, built from the `v0.1.16` release. It changes only `apps/web`, so the official desktop app and server stay in charge.

## What it adds

- A Linear row in the thread details panel, under the branch. One linked ticket shows its key and title; several show "N Linear tickets" with a dropdown. A plain click opens the ticket in T3's issue panel; a modified click opens Linear.
- Threads nest in the sidebar, indented under a parent thread, when both sit in the same section and thread group. A fork nests under the thread it was forked from. Any thread can be nested by hand with **Organize → Nest under** in its sidebar menu, and **Organize → Unnest** undoes it. The choice is saved on the server as a `nest-under:<thread id>` thread tag, so every device sees it. Agents nest threads with `bin/t3-nest.mjs`, which the `skills/nest-threads` skill describes.
- The window title reads "Better T3", so it is obvious which frontend is loaded.

The Linear row shows the thread's linked issues, the ones the `link_issue` tool records. `hooks/link-linear-tickets.mjs` gets them linked: as a Claude Code `UserPromptSubmit` hook, it asks the agent to link any Linear ticket named in the thread's branch. It also asks the agent to put the thread in a T3 thread group named for the ticket's parent, or for the ticket itself when it has sub-issues, so sub-issue threads gather under one collapsible group in the sidebar.

## Setup

1. In T3 Code, on the environment that runs your threads, connect Linear under **Settings → Source control → Issue trackers** with a personal API key, and bind each project to its team. Until then `link_issue` fails with "This tracker has no working credentials."
   Turn on **Settings → Labs → Thread groups** there too; without it agents get no `t3_thread_group` tool and threads stay ungrouped.
2. Register the hook in `~/.claude/settings.json`:

   ```json
   {
     "hooks": {
       "UserPromptSubmit": [
         {
           "hooks": [
             {
               "type": "command",
               "command": "node <checkout>/mod/hooks/link-linear-tickets.mjs --workspace <linear-workspace-slug> --team <TEAM-KEY> 2>/dev/null || true",
               "timeout": 10
             }
           ]
         }
       ]
     }
   }
   ```

3. So agents can nest threads, link the skill: `ln -sfn <checkout>/mod/skills/nest-threads ~/.claude/skills/nest-threads`.
4. Build and load the frontend:

   ```sh
   vp i
   cd apps/web && vp build --watch
   ```

   Then in the desktop app choose **View → Use Custom Frontend…** and paste the absolute path to `apps/web/dist`. **View → Restore Bundled Frontend** switches back.

## Updating to a new T3 Code release

Rebase this branch onto the tag matching the installed app (`git fetch upstream --tags && git rebase v<version>`), then `vp i` and rebuild.
