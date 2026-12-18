import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { CircleHelpIcon } from "lucide-react";
import { useGT } from "gt-react";
import { useEffect, useRef } from "react";

import { useThreadShell } from "../../state/entities";
import { projectEnvironment } from "../../state/projects";
import { useEnvironmentQuery } from "../../state/query";
import { useRightPanelStore } from "../../rightPanelStore";
import { ThreadDetailsSection } from "./ThreadDetailsSection";
import { THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS } from "./threadDetailsPanelStyles";
import { openQuestionFiles, openQuestionsDirectory, parseOpenQuestion } from "./openQuestions";

/**
 * The questions an agent left open on this thread, one markdown file each under
 * `.t3/questions/<thread id>/` in the thread's folder. The agent adds and deletes the files, so
 * the list is read again whenever the thread changes.
 */
export function ThreadDetailsOpenQuestions(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly cwd: string;
}) {
  const gt = useGT();
  const threadRef = { environmentId: props.environmentId, threadId: props.threadId };
  const shell = useThreadShell(threadRef);
  const version = `${shell?.updatedAt ?? ""}:${shell?.visibleItemCount ?? 0}`;
  const listing = useEnvironmentQuery(
    projectEnvironment.listEntries({
      environmentId: props.environmentId,
      input: { cwd: props.cwd, directoryPath: openQuestionsDirectory(props.threadId) },
    }),
  );
  // The files change on disk with no event, so each thread update reads the folder again.
  useRefreshOnChange(version, listing.refresh);

  // A thread with no questions has no folder, and the read of it fails.
  const files = openQuestionFiles(listing.data?.entries ?? []);
  if (files.length === 0) return null;

  return (
    <ThreadDetailsSection
      headingId="thread-details-open-questions-heading"
      title={gt`Open questions · ${{ count: files.length }}`}
    >
      <ul className="m-0 flex max-h-72 list-none flex-col overflow-y-auto p-0">
        {files.map((path) => (
          <OpenQuestionRow
            key={path}
            environmentId={props.environmentId}
            threadId={props.threadId}
            cwd={props.cwd}
            path={path}
            version={version}
          />
        ))}
      </ul>
    </ThreadDetailsSection>
  );
}

function OpenQuestionRow(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly cwd: string;
  readonly path: string;
  readonly version: string;
}) {
  const file = useEnvironmentQuery(
    projectEnvironment.readFile({
      environmentId: props.environmentId,
      input: { cwd: props.cwd, relativePath: props.path, allowMissing: true },
    }),
  );
  // An agent can rewrite a question in place, so its title follows thread updates.
  useRefreshOnChange(props.version, file.refresh);
  const question = parseOpenQuestion(props.path, file.data?.contents ?? "");
  return (
    <li>
      <button
        type="button"
        onClick={() =>
          useRightPanelStore
            .getState()
            .openFile({ environmentId: props.environmentId, threadId: props.threadId }, props.path)
        }
        className={`flex w-full cursor-pointer items-start rounded-lg py-1.5 ${THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS} hover:bg-black/[0.035] dark:hover:bg-white/[0.08]`}
      >
        <CircleHelpIcon aria-hidden className="mt-px size-4 shrink-0 text-warning" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium text-foreground/80">{question.title}</span>
          {question.summary ? (
            <span className="line-clamp-2 text-xs text-muted-foreground">{question.summary}</span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/** Calls `refresh` when `version` changes, but not on mount, which already starts a read. */
function useRefreshOnChange(version: string, refresh: () => void) {
  const seen = useRef(version);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads a query again when the thread it depends on changes
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    refresh();
  }, [version, refresh]);
}
