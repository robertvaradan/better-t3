import { threadIssueKeyOf, type ScopedThreadRef, type ThreadIssueLink } from "@t3tools/contracts";
import { part, plural, useGT } from "gt-react";
import type { MouseEvent } from "react";

import { cn } from "~/lib/utils";
import { useRightPanelStore } from "~/rightPanelStore";
import { useServerConfigs } from "~/state/entities";
import { textDirection } from "~/textDirection";

import { LinearIcon } from "../Icons";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { preloadIssueDetailPanel } from "./rightPanelSurfacePreload";
import {
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_LABEL_CLASS,
} from "./threadDetailsPanelStyles";

export function isLinearIssueLink(link: ThreadIssueLink): boolean {
  return link.tracker === "linear";
}

/**
 * The thread's Linear tickets as one panel row: the ticket itself when there is one, or a
 * dropdown of them when there are several. Other trackers keep their rows in
 * `ThreadDetailsIssueRows`.
 */
export function ThreadDetailsLinearTickets({
  links,
  threadRef,
}: {
  links: ReadonlyArray<ThreadIssueLink>;
  threadRef: ScopedThreadRef;
}) {
  const gt = useGT();
  const configs = useServerConfigs();
  const tickets = links.filter(isLinearIssueLink);
  const [first] = tickets;
  if (first === undefined) return null;

  const issuesPanelAvailable =
    configs.get(threadRef.environmentId)?.environment.capabilities.issues === true;
  // Like the issue rows: a plain click opens the in-app issue panel, a modified click the browser.
  const anchorProps = (link: ThreadIssueLink) => ({
    href: link.url,
    target: "_blank",
    rel: "noopener noreferrer",
    onPointerEnter: preloadIssueDetailPanel,
    onFocus: preloadIssueDetailPanel,
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!issuesPanelAvailable) return;
      event.preventDefault();
      useRightPanelStore.getState().openIssue(threadRef, link);
    },
  });
  const ticketLabel = (link: ThreadIssueLink) => (
    <>
      <span className={cn("shrink-0 tabular-nums", THREAD_DETAILS_PANEL_LABEL_CLASS)}>
        {link.displayKey}
      </span>
      <span
        className={cn("min-w-0 truncate text-muted-foreground", THREAD_DETAILS_PANEL_LABEL_CLASS)}
        dir={textDirection(link.title)}
      >
        {link.title}
      </span>
    </>
  );

  if (tickets.length === 1) {
    return (
      <ThreadDetailsControl
        part="row"
        aria-label={gt`Linear ticket ${{ key: first.displayKey }}: ${{ title: first.title }}`}
        render={<a {...anchorProps(first)} />}
      >
        <LinearIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        {ticketLabel(first)}
      </ThreadDetailsControl>
    );
  }

  const count = tickets.length;
  return (
    <Menu>
      <MenuTrigger render={<ThreadDetailsControl part="select" />}>
        <LinearIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        <span className={cn("min-w-0 truncate", THREAD_DETAILS_PANEL_LABEL_CLASS)}>
          {gt`${plural(
            { count },
            {
              one: part`${{ count }} Linear ticket`,
              other: part`${{ count }} Linear tickets`,
            },
          )}`}
        </span>
      </MenuTrigger>
      <MenuPopup align="start" className="min-w-(--anchor-width) max-w-96">
        {tickets.map((link) => (
          <MenuItem
            key={threadIssueKeyOf(link)}
            className="gap-2"
            render={<a {...anchorProps(link)} />}
          >
            <LinearIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
            {ticketLabel(link)}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
