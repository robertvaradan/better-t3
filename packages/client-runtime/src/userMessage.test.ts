import { describe, expect, it } from "vite-plus/test";

import { ComposerContextId, GuestMessageId } from "@t3tools/contracts";

import {
  resolveUserMessageFileCards,
  resolveUserMessagePresentation,
  splitUserMessageFileQuotes,
} from "./userMessage.ts";

describe("resolveUserMessageFileCards", () => {
  const file = {
    type: "file" as const,
    id: "report",
    name: "report.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
  };
  const record = {
    ...file,
    version: 1 as const,
    kind: "file" as const,
    contextId: ComposerContextId.make("report"),
    label: file.name,
    attachmentId: file.id,
  };
  const context = { version: 1 as const, records: [record] };
  const reference = "[report.pdf](t3-context://v1/file/report)";

  it("shows file cards for bare attachments and bound file references", () => {
    for (const text of ["", " \n", reference]) {
      expect(resolveUserMessageFileCards({ text, attachments: [file], context })).toEqual([file]);
    }
    expect(
      resolveUserMessageFileCards({
        text: `${reference}\n${reference}`,
        attachments: [file],
        context,
      }),
    ).toEqual([file]);
  });

  it("keeps words and unavailable or non-file references in the bubble", () => {
    for (const text of [
      `read ${reference}`,
      "[missing.pdf](t3-context://v1/file/missing)",
      "[report.pdf](t3-context://v1/mention/report)",
    ]) {
      expect(resolveUserMessageFileCards({ text, attachments: [file], context })).toBeNull();
    }
    expect(resolveUserMessageFileCards({ text: reference, attachments: [file] })).toBeNull();
    expect(
      resolveUserMessageFileCards({
        text: reference,
        attachments: [file],
        context: {
          version: 1,
          records: [
            {
              version: 1,
              kind: "file",
              contextId: record.contextId,
              label: file.name,
              payload: {},
            },
          ],
        },
      }),
    ).toBeNull();
    expect(
      resolveUserMessageFileCards({
        text: reference,
        attachments: [{ ...file, id: "other" }],
        context,
      }),
    ).toBeNull();
  });
});

describe("resolveUserMessagePresentation", () => {
  it("shows a guest's own words and name, not the attributed text the agent reads", () => {
    expect(
      resolveUserMessagePresentation({
        role: "user",
        createdBy: "user",
        text: "Message from guest Sam, sent by the owner:\n\nWhy?",
        context: {
          guest: {
            guestMessageId: GuestMessageId.make("guest-message:one"),
            name: "Sam",
            text: "Why?",
          },
        },
      }),
    ).toEqual({ text: "Why?", attribution: "guest", scheduledTaskId: undefined, guestName: "Sam" });
  });
});

describe("splitUserMessageFileQuotes", () => {
  const quote = (id: string, line: number) => ({
    version: 1 as const,
    kind: "review-comment" as const,
    contextId: ComposerContextId.make(id),
    label: `GAME_DESIGN.md L${line}`,
    sectionId: "file:GAME_DESIGN.md",
    sectionTitle: "File",
    filePath: "GAME_DESIGN.md",
    startIndex: line - 1,
    endIndex: line - 1,
    rangeLabel: `L${line}`,
    text: "",
    diff: `line ${line}`,
  });
  const chip = (id: string, line: number) =>
    `[GAME_DESIGN.md L${line}](t3-context://v1/review-comment/${id})`;

  it("keeps each quote where it was placed in the text", () => {
    const records = [quote("a", 31), quote("b", 34)];
    const source = `Steps should be normal.\n\n${chip("a", 31)} What does this mean\n\n${chip("b", 34)}\nWind storms.`;
    const { segments } = splitUserMessageFileQuotes(source, records);
    expect(
      segments.map((segment) =>
        segment.kind === "quote" ? segment.record.rangeLabel : segment.text,
      ),
    ).toEqual(["Steps should be normal.", "L31", "What does this mean", "L34", "Wind storms."]);
  });
});
