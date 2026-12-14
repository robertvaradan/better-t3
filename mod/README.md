# Robert's Mod

A custom frontend for the T3 Code desktop app, built from the `v0.1.16` release. It changes only `apps/web`, so the official desktop app and server stay in charge.

## What it adds

- A Linear row in the thread details panel, under the branch. One linked ticket shows its key and title; several show "N Linear tickets" with a dropdown. A plain click opens the ticket in T3's issue panel; a modified click opens Linear.
- The window title reads "Robert's Mod", so it is obvious which frontend is loaded.

The row shows the thread's linked issues, the ones the `link_issue` tool records. `hooks/link-linear-tickets.mjs` gets them linked: as a Claude Code `UserPromptSubmit` hook, it asks the agent to link any Linear ticket named in the thread's branch.

## Setup

1. In T3 Code, connect Linear under Settings with a personal API key. Until then `link_issue` fails with "This tracker has no working credentials."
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

3. Build and load the frontend:

   ```sh
   vp i
   cd apps/web && vp build --watch
   ```

   Then in the desktop app choose **View → Use Custom Frontend…** and paste the absolute path to `apps/web/dist`. **View → Restore Bundled Frontend** switches back.

## Updating to a new T3 Code release

Rebase this branch onto the tag matching the installed app (`git fetch upstream --tags && git rebase v<version>`), then `vp i` and rebuild.
