import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error ESM JS script without .d.ts
import { analyzeConversation, mapModelLabel, scanRecentConversations } from "../scripts/cost-trace.mjs";
// @ts-expect-error ESM JS script without .d.ts
import { validateHandoffReadiness } from "../scripts/handoff-check.mjs";
// @ts-expect-error ESM JS hook without .d.ts
import { evaluateHookPayload } from "../.agents/hooks/context-guard.mjs";

const tempDirs: string[] = [];

function makeTempDir(prefix = "hamsy-ops-"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeJsonl(filePath: string, entries: unknown[]): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, entries.map((e) => JSON.stringify(e)).join("\n") + "\n", "utf8");
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("cost-trace CLI core", () => {
  it("rolls up inline subagents, excludes CreateConversation handoffs by default, and attributes spikes", () => {
    const brainDir = makeTempDir("brain-");
    const rootId = "11111111-1111-1111-1111-111111111111";
    const subAId = "22222222-2222-2222-2222-222222222222";
    const subBId = "33333333-3333-3333-3333-333333333333";
    const handoffId = "44444444-4444-4444-4444-444444444444";

    writeJsonl(path.join(brainDir, rootId, ".system_generated", "logs", "transcript.jsonl"), [
      {
        type: "PLANNER_RESPONSE",
        step_index: 1,
        model: "gemini-4-carbon-medium",
        input_tokens: 12000,
        cache_read_tokens: 0,
        output_tokens: 300,
        tool_calls: [{ name: "read_file", args: { Path: "MEMORY.md" } }],
      },
      {
        type: "GENERIC",
        content: `Created the following subagent:\n{\n  "conversationId": "${subAId}"\n}`,
      },
      {
        type: "GENERIC",
        content: `<SYSTEM_MESSAGE>\n[Message] sender=${subBId} content=done\n</SYSTEM_MESSAGE>`,
      },
      {
        type: "GENERIC",
        content: `Spawned peer:\n{\n  "conversation": { "id": "${handoffId}" }\n}\nLink: conversation://${handoffId}`,
      },
      {
        type: "PLANNER_RESPONSE",
        step_index: 4,
        model: "gemini-4-carbon-medium",
        input_tokens: 45000,
        cache_read_tokens: 15000,
        output_tokens: 500,
        tool_calls: [{ name: "run_command", args: { CommandLine: "npm.cmd run verify" } }],
      },
    ]);

    writeJsonl(path.join(brainDir, subAId, ".system_generated", "logs", "transcript.jsonl"), [
      {
        type: "PLANNER_RESPONSE",
        step_index: 1,
        model: "gemini-4-hydrogen-tiered-high",
        input_tokens: 5000,
        cache_read_tokens: 4000,
        output_tokens: 200,
      },
    ]);

    writeJsonl(path.join(brainDir, subBId, ".system_generated", "logs", "transcript.jsonl"), [
      {
        type: "PLANNER_RESPONSE",
        step_index: 1,
        model: "flash_lite",
        input_tokens: 1500,
        cache_read_tokens: 500,
        output_tokens: 100,
      },
    ]);

    writeJsonl(path.join(brainDir, handoffId, ".system_generated", "logs", "transcript.jsonl"), [
      {
        type: "PLANNER_RESPONSE",
        step_index: 1,
        model: "gemini-4-neon-medium",
        input_tokens: 90000,
        cache_read_tokens: 10000,
        output_tokens: 800,
      },
    ]);

    expect(mapModelLabel("gemini-4-carbon-medium")).toBe("Carbon");
    expect(mapModelLabel("gemini-4-neon-medium")).toBe("Neon");
    expect(mapModelLabel("gemini-4-hydrogen-tiered-xhigh")).toBe("Pro/H2-xhigh");
    expect(mapModelLabel("gemini-4-hydrogen-tiered-high")).toBe("Flash/H2-high");
    expect(mapModelLabel("flash_lite")).toBe("H2-lite");

    const report = analyzeConversation(rootId, { brainDir });
    expect(report.totals.turns).toBe(4);
    expect(report.totals.input_tokens).toBe(12000 + 45000 + 5000 + 1500);
    expect(report.totals.cache_read_tokens).toBe(15000 + 4000 + 500);
    expect(report.totals.subagent_count).toBe(2);
    expect(report.handoffIds).toEqual([handoffId]);
    expect(report.byModel.root.Carbon.turns).toBe(2);
    expect(report.byModel.subagents["Flash/H2-high"].turns).toBe(1);
    expect(report.byModel.subagents["H2-lite"].turns).toBe(1);
    expect(report.spikes[0].step_index).toBe(4);
    expect(report.spikes[0].input_tokens).toBe(45000);
    expect(report.spikes[0].tools[0]).toContain("run_command");

    const recent = scanRecentConversations({ brainDir, limit: 10 });
    const ids = recent.map((r: { convId: string }) => r.convId);
    expect(ids).toContain(rootId);
    expect(ids).toContain(handoffId);
    expect(ids).not.toContain(subAId);
    expect(ids).not.toContain(subBId);
  });
});

describe("context-guard hook", () => {
  it("emits silent PreInvocation normally and one-shot soft warning on threshold crossing", () => {
    const dir = makeTempDir("guard-preinv-");
    const artifactDir = path.join(dir, "artifacts");
    const transcriptPath = path.join(dir, "transcript.jsonl");

    writeJsonl(transcriptPath, [
      { type: "PLANNER_RESPONSE", model: "gemini-4-carbon-medium", input_tokens: 30000, cache_read_tokens: 10000 },
    ]);
    expect(evaluateHookPayload({ hookEventName: "PreInvocation", transcriptPath, artifactDirectoryPath: artifactDir })).toEqual({});

    writeJsonl(transcriptPath, [
      { type: "PLANNER_RESPONSE", model: "gemini-4-carbon-medium", input_tokens: 20000, cache_read_tokens: 36000 },
    ]);
    const firstWarn = evaluateHookPayload({ hookEventName: "PreInvocation", transcriptPath, artifactDirectoryPath: artifactDir });
    expect(firstWarn.injectSteps).toHaveLength(1);
    expect(firstWarn.injectSteps[0].systemMessage.systemMessage).toContain("[Context Guard Soft Limit]");

    const secondCall = evaluateHookPayload({ hookEventName: "PreInvocation", transcriptPath, artifactDirectoryPath: artifactDir });
    expect(secondCall).toEqual({});
  });

  it("enforces read_file line limits, transcript guards, shell dump guards, and Carbon inherit block", () => {
    const dir = makeTempDir("guard-tools-");
    const transcriptPath = path.join(dir, "transcript.jsonl");
    writeJsonl(transcriptPath, [
      { type: "PLANNER_RESPONSE", model: "gemini-4-carbon-medium", input_tokens: 10000, cache_read_tokens: 0 },
    ]);

    const bigFile = path.join(dir, "big.ts");
    fs.writeFileSync(bigFile, Array.from({ length: 400 }, (_, i) => `const x${i} = ${i};`).join("\n"), "utf8");

    const smallFile = path.join(dir, "small.ts");
    fs.writeFileSync(smallFile, Array.from({ length: 100 }, (_, i) => `const y${i} = ${i};`).join("\n"), "utf8");

    const fullTranscript = path.join(dir, "transcript_full.jsonl");
    fs.writeFileSync(fullTranscript, "{}\n".repeat(50), "utf8");

    const bigTranscript = path.join(dir, "big_dir", "transcript.jsonl");
    fs.mkdirSync(path.dirname(bigTranscript), { recursive: true });
    fs.writeFileSync(bigTranscript, "{}\n".repeat(250), "utf8");

    // >375 unwindowed deny, windowed allow, <=375 allow
    const callTool = (name: string, args: Record<string, unknown>) =>
      evaluateHookPayload({ hookEventName: "PreToolUse", transcriptPath, toolCall: { name, args } }).decision;

    expect(callTool("read_file", { Path: bigFile })).toBe("deny");
    expect(callTool("read_file", { Path: bigFile, StartLine: 1, EndLine: 120 })).toBe("allow");
    expect(callTool("read_file", { Path: smallFile })).toBe("allow");

    // transcript_full.jsonl & large transcript.jsonl
    expect(callTool("view_file", { AbsolutePath: fullTranscript })).toBe("deny");
    expect(callTool("view_file", { AbsolutePath: fullTranscript, StartLine: 1, EndLine: 60 })).toBe("allow");
    expect(callTool("read_file", { Path: bigTranscript })).toBe("deny");

    // Shell transcript dump guard
    expect(callTool("run_command", { CommandLine: "Get-Content transcript.jsonl" })).toBe("deny");
    expect(callTool("run_command", { CommandLine: "Get-Content transcript.jsonl -Tail 20" })).toBe("allow");

    // Carbon inherit subagent guard
    expect(callTool("invoke_subagent", { TypeName: "self", Model: "inherit" })).toBe("deny");
    expect(callTool("invoke_subagent", { TypeName: "self", Model: "flash_lite" })).toBe("allow");
  });

  it("enforces Hard Gate with lossless handoff whitelist and escape hatches", () => {
    const dir = makeTempDir("guard-hard-");
    const artifactDir = path.join(dir, "artifacts");
    const transcriptPath = path.join(dir, "transcript.jsonl");
    writeJsonl(transcriptPath, [
      { type: "PLANNER_RESPONSE", model: "gemini-4-hydrogen-tiered-high", input_tokens: 180000, cache_read_tokens: 0 },
    ]);

    const evalHard = (name: string, args: Record<string, unknown>, opts: Record<string, unknown> = {}) =>
      evaluateHookPayload({ hookEventName: "PreToolUse", transcriptPath, artifactDirectoryPath: artifactDir, toolCall: { name, args } }, opts).decision;

    expect(evalHard("write_file", { Path: path.join(dir, "game", "src", "engine.ts") })).toBe("deny");
    expect(evalHard("invoke_subagent", { TypeName: "self", Model: "flash_lite" })).toBe("deny");
    expect(evalHard("write_file", { Path: path.join(dir, "MEMORY.md") })).toBe("allow");
    expect(evalHard("write_file", { Path: path.join(dir, "design", "notes", "physics_and_solver.md") })).toBe("allow");
    expect(evalHard("run_command", { CommandLine: "npm.cmd run verify" })).toBe("allow");
    expect(evalHard("run_command", { CommandLine: "git push origin main" })).toBe("allow");

    const createCmd = { CommandLine: "Invoke-RestMethod http://localhost/product.v1.ConversationService/CreateConversation" };
    expect(evalHard("run_command", createCmd, { rootDir: dir, nowMs: Date.now() })).toBe("deny");
    fs.writeFileSync(path.join(dir, "MEMORY.md"), "# Memory\n", "utf8");
    expect(evalHard("run_command", createCmd, { rootDir: dir, nowMs: Date.now() })).toBe("allow");
    expect(
      evaluateHookPayload({
        hookEventName: "PreToolUse",
        transcriptPath,
        artifactDirectoryPath: artifactDir,
        cwd: dir,
        toolCall: { name: "run_command", args: createCmd },
      }).decision,
    ).toBe("allow");
    expect(
      evaluateHookPayload({
        hookEventName: "PreToolUse",
        transcriptPath,
        artifactDirectoryPath: artifactDir,
        workspacePaths: [dir],
        toolCall: { name: "run_command", args: createCmd },
      }).decision,
    ).toBe("allow");

    expect(evalHard("invoke_subagent", { TypeName: "self", Model: "flash_lite" }, { env: { HAMSY_GUARD_BYPASS: "1" } })).toBe("allow");

    fs.mkdirSync(path.join(artifactDir, "scratch"), { recursive: true });
    fs.writeFileSync(path.join(artifactDir, "scratch", "context_guard_override.json"), JSON.stringify({ extraContextTokens: 20000, extraTurns: 10 }), "utf8");
    expect(evalHard("invoke_subagent", { TypeName: "self", Model: "flash_lite" })).toBe("allow");
  });
});

describe("handoff-check validator", () => {
  it("passes valid 2-tier rolling notes and fails line-cap or missing-link violations", () => {
    const dir = makeTempDir("handoff-");
    const notesDir = path.join(dir, "design", "notes");
    fs.mkdirSync(notesDir, { recursive: true });

    const required = ["physics_and_solver.md", "boss_and_combat.md", "architecture_and_multiplayer.md"];
    for (const f of required) {
      fs.writeFileSync(path.join(notesDir, f), `# ${f}\nDetails\n`, "utf8");
    }

    fs.writeFileSync(
      path.join(dir, "MEMORY.md"),
      `# Memory\n- design/notes/physics_and_solver.md\n- design/notes/boss_and_combat.md\n- design/notes/architecture_and_multiplayer.md\n`,
      "utf8",
    );
    expect(validateHandoffReadiness(dir).ok).toBe(true);

    // Over 85 lines in MEMORY.md
    fs.writeFileSync(
      path.join(dir, "MEMORY.md"),
      Array.from({ length: 90 }, (_, i) => `line ${i}`).join("\n") +
        "\ndesign/notes/physics_and_solver.md design/notes/boss_and_combat.md design/notes/architecture_and_multiplayer.md",
      "utf8",
    );
    const failRes = validateHandoffReadiness(dir);
    expect(failRes.ok).toBe(false);
    expect(failRes.errors.some((e: string) => e.includes("MEMORY.md has"))).toBe(true);

    // Note > 350 lines
    fs.writeFileSync(
      path.join(dir, "MEMORY.md"),
      "design/notes/physics_and_solver.md design/notes/boss_and_combat.md design/notes/architecture_and_multiplayer.md\n",
      "utf8",
    );
    fs.writeFileSync(path.join(notesDir, "physics_and_solver.md"), "line\n".repeat(360), "utf8");
    const noteFail = validateHandoffReadiness(dir);
    expect(noteFail.ok).toBe(false);
    expect(noteFail.errors.some((e: string) => e.includes("max 350"))).toBe(true);
  });
});
