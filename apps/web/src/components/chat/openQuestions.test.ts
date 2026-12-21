import { describe, expect, it } from "vite-plus/test";

import { openQuestionFiles, openQuestionsDirectory, parseOpenQuestion } from "./openQuestions";

describe("openQuestionsDirectory", () => {
  it("replaces the characters Windows forbids in a file name", () => {
    expect(openQuestionsDirectory('thread:import:a*b?c"d<e>f|g')).toBe(
      ".t3/questions/thread_import_a_b_c_d_e_f_g",
    );
  });
});

describe("parseOpenQuestion", () => {
  it("reads the title and summary from front matter", () => {
    expect(
      parseOpenQuestion(
        ".t3/questions/t/gravity.md",
        '---\ntitle: "How low should gravity go?"\nsummary: Realism or fun in the lab\n---\n# Ignored\nBody',
      ),
    ).toEqual({ title: "How low should gravity go?", summary: "Realism or fun in the lab" });
  });

  it("falls back to the first heading, then the file name", () => {
    expect(parseOpenQuestion("q/a.md", "Intro\n\n## Which moon?\nText")).toEqual({
      title: "Which moon?",
      summary: null,
    });
    expect(parseOpenQuestion("q/storm-timing.md", "Just text")).toEqual({
      title: "storm timing",
      summary: null,
    });
  });
});

describe("openQuestionFiles", () => {
  it("keeps the markdown files in name order and skips images and folders", () => {
    expect(
      openQuestionFiles([
        { path: "q/assets", kind: "directory" },
        { path: "q/b-moon.md", kind: "file" },
        { path: "q/assets/storm.png", kind: "file" },
        { path: "q/a-gravity.MD", kind: "file" },
      ]),
    ).toEqual(["q/a-gravity.MD", "q/b-moon.md"]);
  });
});
