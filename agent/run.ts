import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { Command } from "@langchain/langgraph";
import { loadConfig } from "./config.js";
import { createOrchestrator } from "./graph.js";
import { BruteStopError, CircuitBreakerOpenError } from "./guardrails.js";

function runRealGameTier0Checks(workspaceRoot: string): {
  passed: boolean;
  output: string;
} {
  const gamePkg = path.join(workspaceRoot, "game", "package.json");
  if (!fs.existsSync(gamePkg)) {
    return { passed: true, output: "No game/ workspace yet (skipped Tier 0)" };
  }
  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  try {
    execSync(`${npmBin} --prefix game run typecheck`, {
      cwd: workspaceRoot,
      stdio: "pipe",
      encoding: "utf8",
    });
    execSync(`${npmBin} --prefix game test`, {
      cwd: workspaceRoot,
      stdio: "pipe",
      encoding: "utf8",
    });
    return {
      passed: true,
      output:
        "Tier 0 PASS: typecheck + PCG Constraints + 2P Jump-Arc Solver Bot + Zero-Teleport Playtester green ($0 LLM)",
    };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return {
      passed: false,
      output: (e.stderr || e.stdout || e.message || "Tier 0 check failed").slice(
        0,
        1500,
      ),
    };
  }
}

async function promptYesNo(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const answer = (await rl.question(`${question} [y/N]: `)).trim().toLowerCase();
    return answer === "y" || answer === "yes";
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const [command = "status", ...rest] = process.argv.slice(2);
  const config = loadConfig(process.cwd());
  const orch = createOrchestrator(config, {
    runTier0Checks: runRealGameTier0Checks,
  });
  const removeSigint = orch.runtime.stopGuard.installSignalHandlers((reason) => {
    process.stderr.write(`\n[BRUTE STOP] ${reason}\n`);
  });

  try {
    if (command === "stop") {
      const reason = rest.join(" ") || "CLI Brute Stop";
      orch.runtime.stopGuard.triggerStop(reason);
      console.log(`Brute Stop active: ${orch.runtime.stopGuard.stopFilePath}`);
      return;
    }

    if (command === "clear-stop") {
      orch.runtime.stopGuard.clearStop();
      console.log("Cleared Brute Stop sentinel.");
      return;
    }

    if (command === "reset-breaker") {
      const snap =
        rest[0] === "--closed"
          ? orch.runtime.breaker.resetClosed()
          : orch.runtime.breaker.setHalfOpen();
      console.log("Circuit Breaker updated:", JSON.stringify(snap, null, 2));
      return;
    }

    if (command === "status" || command === "usage") {
      const stopStatus = orch.runtime.stopGuard.isStopped();
      const breakerSnap = orch.runtime.breaker.getSnapshot();
      const usage = orch.telemetry.getSummary();
      console.log(
        JSON.stringify(
          {
            provider: config.provider,
            models: config.models,
            bruteStop: stopStatus,
            circuitBreaker: breakerSnap,
            llmCacheEntries: orch.cache.count(),
            usage,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (command === "run" || command === "resume") {
      const threadId =
        rest.find((a) => a.startsWith("--thread="))?.split("=")[1] ??
        "hamsy-foxy-main";
      const autoApprove = rest.includes("--auto-approve");
      const goal =
        rest.filter((a) => !a.startsWith("--")).join(" ") ||
        "Dry-run PEV pipeline check";
      const runConfig = { configurable: { thread_id: threadId } };

      let input: unknown =
        command === "run"
          ? { threadId, goal }
          : new Command({ resume: { approved: true, action: "reset_half_open" } });

      while (true) {
        await orch.graph.invoke(input as never, runConfig);
        const snapshot = await orch.graph.getState(runConfig);
        const pendingInterrupts = snapshot.tasks.flatMap(
          (t) => t.interrupts ?? [],
        );

        if (pendingInterrupts.length === 0) {
          console.log("\n=== PEV Run Complete ===");
          console.log("Logs:", snapshot.values.logs);
          console.log("Usage:", JSON.stringify(orch.telemetry.getSummary(threadId), null, 2));
          break;
        }

        const payload = pendingInterrupts[0].value as Record<string, unknown>;
        console.log("\n=== HITL Gate ===");
        console.log(JSON.stringify(payload, null, 2));

        const approved = autoApprove
          ? true
          : await promptYesNo(String(payload.prompt ?? "Approve?"));
        if (!approved) {
          console.log("Aborted at HITL gate. State saved in SQLite checkpoint.");
          break;
        }
        input = new Command({
          resume: { approved: true, action: "reset_half_open" },
        });
      }
      return;
    }

    console.log(
      "Usage: npm run agent -- <run|resume|status|usage|stop|clear-stop|reset-breaker> [goal] [--thread=ID] [--auto-approve]",
    );
  } catch (err) {
    if (err instanceof BruteStopError || err instanceof CircuitBreakerOpenError) {
      console.error(`\n[HALTED SAFELY] ${err.message}`);
      console.error(
        "Spend so far:",
        JSON.stringify(orch.telemetry.getSummary(), null, 2),
      );
      process.exitCode = 2;
      return;
    }
    throw err;
  } finally {
    removeSigint();
    orch.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
