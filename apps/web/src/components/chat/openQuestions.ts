/**
 * Where an agent keeps a thread's open questions, relative to the thread's folder. Thread ids
 * contain `:`, which Windows does not allow in a file name, so each character Windows forbids
 * becomes `_` on every platform.
 */
export function openQuestionsDirectory(threadId: string): string {
  return `.t3/questions/${threadId.replace(/[:*?"<>|\\]/g, "_")}`;
}

/** The question files in a listing of the folder, in name order. Images and folders are skipped. */
export function openQuestionFiles(
  entries: ReadonlyArray<{ readonly path: string; readonly kind: "file" | "directory" }>,
): string[] {
  return entries
    .filter((entry) => entry.kind === "file" && entry.path.toLowerCase().endsWith(".md"))
    .map((entry) => entry.path)
    .toSorted();
}

/**
 * A question file's `title` and `summary` from its front matter. Without a title it falls back to
 * the first heading, then the file name.
 */
export function parseOpenQuestion(
  path: string,
  contents: string,
): { title: string; summary: string | null } {
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents)?.[1] ?? "";
  const field = (name: string) => {
    const value = new RegExp(`^${name}:[ \\t]*(.*)$`, "m").exec(frontMatter)?.[1]?.trim() ?? "";
    return value.replace(/^(["'])(.*)\1$/, "$2").trim() || null;
  };
  const heading = /^#{1,6}[ \t]+(.+)$/m.exec(contents)?.[1]?.trim() || null;
  const fileName = (path.split("/").at(-1) ?? path).replace(/\.md$/i, "").replace(/[-_]+/g, " ");
  return { title: field("title") ?? heading ?? fileName, summary: field("summary") };
}
