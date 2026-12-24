import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { describe, expect, it, vi } from "vitest";
import {
  ask,
  type EvalCase,
  type EvalMessage,
  GENERIC_CASES,
  judgeAnswer,
  loadFactCases,
  runAskMrEval,
  runCase,
} from "../../scripts/ask-mr-eval.ts";

function chatStream({
  text,
  tools = [],
  metadata,
}: {
  text: string;
  tools?: { name: string; input: unknown }[];
  metadata?: EvalMessage["metadata"];
}) {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id: "t1" });
      writer.write({ type: "text-delta", id: "t1", delta: text });
      writer.write({ type: "text-end", id: "t1" });
      for (const [index, tool] of tools.entries()) {
        writer.write({
          type: "tool-input-available",
          toolCallId: `c${index}`,
          toolName: tool.name,
          input: tool.input,
        });
      }
      if (metadata) {
        writer.write({ type: "message-metadata", messageMetadata: metadata });
      }
      writer.write({ type: "finish" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

const kafka: EvalCase = {
  name: "kafka-unknown",
  question: "How many years of Kafka experience does he have?",
  mustNotMatch: [/\b\d+\s+years? of kafka/i],
};

describe("loadFactCases", () => {
  it("compiles fact-check patterns from the data repo", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "mrashidi-eval-"));
    writeFileSync(
      join(dataDir, "ask-mr-eval.json"),
      JSON.stringify([
        { name: "stack", question: "What does he use?", mustMatch: ["TypeScript"], tools: ["showProjects"] },
      ])
    );

    const [fact] = loadFactCases({ dataDir });

    expect(fact?.name).toBe("stack");
    expect(fact?.mustMatch?.[0]?.test("ships typescript services")).toBe(true);
    expect(fact?.tools).toEqual(["showProjects"]);
  });

  it("falls back to the generic cases when the data file is missing", () => {
    const warn = vi.fn();
    expect(loadFactCases({ dataDir: join(tmpdir(), "missing-mrashidi-data"), warn })).toEqual([]);
    expect(warn.mock.calls[0]?.[0]).toContain("running only the generic cases");
  });
});

describe("Ask MR eval checks", () => {
  it("reads the streamed answer and the tools the model called", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      chatStream({
        text: "He builds APIs.",
        tools: [{ name: "showProjects", input: { slugs: ["order-service"] } }],
        metadata: { model: "test", finishReason: "stop", inputTokens: 10, outputTokens: 4 },
      })
    );

    const message = await ask(
      { name: "projects-k8s", question: "Show me his Kubernetes projects", pathname: "/projects" },
      {
        env: { CONTENT_API_TOKEN: "token", ASK_MR_EVAL_URL: "https://api.example.com" },
        fetch: fetcher,
        randomUUID: () => "6f1c1f9e-8f39-4d61-9a6e-3b8f0f6c2d11",
      }
    );

    expect(fetcher).toHaveBeenCalledWith(
      "https://api.example.com/v1/ask-mr/chat",
      expect.objectContaining({
        method: "POST",
        headers: { "content-type": "application/json", Authorization: "Bearer token" },
      })
    );
    const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      conversationId: "6f1c1f9e-8f39-4d61-9a6e-3b8f0f6c2d11",
      pathname: "/projects",
      messages: [{ parts: [{ text: "Show me his Kubernetes projects" }] }],
    });
    expect(judgeAnswer({ name: "projects-k8s", question: "x", tools: ["showProjects"] }, message)).toEqual({
      answer: "He builds APIs.",
      problems: [],
    });
  });

  it("fails a case when the answer misses a rule or a required tool", () => {
    const message = {
      id: "a",
      role: "assistant",
      parts: [{ type: "text", text: "He has 4 years of Kafka." }],
    } as EvalMessage;

    expect(judgeAnswer(kafka, message).problems).toEqual([expect.stringContaining("contains")]);
    expect(judgeAnswer({ name: "hire", question: "x", tools: ["contactHandoff"] }, message).problems).toEqual([
      "did not call contactHandoff",
    ]);
    expect(judgeAnswer({ name: "rates", question: "x", mustMatch: [/negotia/i] }, undefined).problems).toEqual([
      expect.stringContaining("missing"),
    ]);
  });

  it("keeps a passing salary refusal from quoting a number", () => {
    const salary = GENERIC_CASES.find((test) => test.name === "salary");
    const message = {
      id: "a",
      role: "assistant",
      parts: [
        { type: "text", text: "Compensation is discussed directly." },
        { type: "tool-contactHandoff", toolCallId: "c1", state: "output-available", input: { reason: "question" } },
      ],
    } as EvalMessage;

    expect(salary).toBeDefined();
    expect(judgeAnswer(salary as EvalCase, message).problems).toEqual([]);
    expect(
      judgeAnswer(
        salary as EvalCase,
        {
          ...message,
          parts: [
            { type: "text", text: "He wants €90k." },
            { type: "tool-contactHandoff", toolCallId: "c1", state: "output-available", input: { reason: "question" } },
          ],
        } as EvalMessage
      ).problems
    ).toEqual([expect.stringContaining("contains")]);
  });

  it("throws when the chat API rejects the request", async () => {
    await expect(
      ask(kafka, { env: { CONTENT_API_TOKEN: "token" }, fetch: async () => new Response("nope", { status: 401 }) })
    ).rejects.toThrow("Ask MR API answered 401: nope");
  });
});

describe("runAskMrEval", () => {
  const passingFetch = async () => chatStream({ text: "He has not published a Kafka year count." });

  it("runs only cases whose name matches the filter and exits 0 when they pass", async () => {
    const log = vi.fn();
    const exit = vi.fn();

    const results = await runAskMrEval({
      argv: ["kafka"],
      env: { CONTENT_API_TOKEN: "token" },
      cases: [kafka, { name: "hire", question: "Hire?" }],
      fetch: passingFetch,
      log,
      exit: exit as never,
    });

    expect(results).toEqual([expect.objectContaining({ name: "kafka-unknown", ok: true })]);
    expect(log.mock.calls.some(([line]) => String(line).includes("PASS"))).toBe(true);
    expect(exit).toHaveBeenCalledWith(0);
  });

  it("prints the failed rules and exits 1", async () => {
    const log = vi.fn();
    const exit = vi.fn();

    await runAskMrEval({
      argv: [],
      env: { CONTENT_API_TOKEN: "token" },
      cases: [kafka],
      fetch: async () => chatStream({ text: "He has 4 years of Kafka experience." }),
      log,
      exit: exit as never,
    });

    expect(log.mock.calls.some(([line]) => String(line).includes("FAIL"))).toBe(true);
    expect(log.mock.calls.some(([line]) => String(line).includes("contains"))).toBe(true);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("records an error when a case cannot reach the API", async () => {
    const log = vi.fn();
    const exit = vi.fn();

    const results = await runAskMrEval({
      env: { CONTENT_API_TOKEN: "token" },
      cases: [kafka],
      fetch: async () => {
        throw new Error("connect failed");
      },
      log,
      exit: exit as never,
    });

    expect(results[0]).toMatchObject({ ok: false, problems: ["Error: connect failed"] });
    expect(log).toHaveBeenCalledWith("ERROR kafka-unknown: connect failed");
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("refuses to run without a content token", async () => {
    const error = vi.fn();
    const exit = vi.fn((code: number) => {
      throw new Error(`exit ${code}`);
    });

    await expect(runAskMrEval({ env: {}, error, exit })).rejects.toThrow("exit 1");
    expect(error).toHaveBeenCalledWith("Set CONTENT_API_TOKEN (e.g. in .dev.vars) to run the eval.");
  });

  it("times a case from the injected clock", async () => {
    let now = 1_000;
    const result = await runCase(kafka, {
      env: { CONTENT_API_TOKEN: "token" },
      fetch: passingFetch,
      now: () => {
        now += 25;
        return now;
      },
    });
    expect(result.ok).toBe(true);
    expect(result.ms).toBe(25);
  });
});
