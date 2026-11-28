import path from "node:path";
import {
  Annotation,
  END,
  START,
  StateGraph,
  interrupt,
} from "@langchain/langgraph";
import type { AgentConfig } from "./config.js";
import {
  BruteStopGuard,
  CircuitBreaker,
  PathSandbox,
} from "./guardrails.js";
import { TieredModelRouter } from "./models.js";
import {
  type NodeRuntime,
  type PlanStep,
  runCoder,
  runContentMaker,
  runPlanner,
  runResearcher,
  runVerifierReviewer,
} from "./nodes.js";
import {
  CompactMemoryStore,
  FileHashCache,
  NodeSqliteCache,
  NodeSqliteSaver,
  UsageTelemetry,
} from "./sqlite_store.js";

export const PevStateAnnotation = Annotation.Root({
  threadId: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "default",
  }),
  goal: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  plan: Annotation<PlanStep[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  planApproved: Annotation<boolean>({
    reducer: (_, next) => next,
    default: () => false,
  }),
  currentIndex: Annotation<number>({
    reducer: (_, next) => next,
    default: () => 0,
  }),
  retriesForCurrent: Annotation<number>({
    reducer: (_, next) => next,
    default: () => 0,
  }),
  lastWrittenPath: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  lastError: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
  needsEscalation: Annotation<boolean>({
    reducer: (_, next) => next,
    default: () => false,
  }),
  logs: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
});

export type PevState = typeof PevStateAnnotation.State;

export interface OrchestratorHandles {
  graph: ReturnType<typeof createCompiledPevGraph>;
  runtime: NodeRuntime;
  checkpointer: NodeSqliteSaver;
  cache: NodeSqliteCache;
  telemetry: UsageTelemetry;
  close: () => void;
}

function createCompiledPevGraph(
  rt: NodeRuntime,
  checkpointer: NodeSqliteSaver,
) {
  const workflow = new StateGraph(PevStateAnnotation)
    .addNode("planner_node", async (state: PevState) => {
      rt.stopGuard.assertNotStopped("graph:planner_node");

      // HITL gate before spending Tier 2 (Neon) on escalations
      if (state.needsEscalation) {
        const snap = rt.breaker.recordEscalation();
        if (snap.status === "OPEN") {
          const decision = interrupt({
            gate: "circuit_breaker",
            reason: snap.reason,
            prompt: "Circuit breaker OPEN during escalation. Approve HALF_OPEN or abort?",
          }) as { action?: string } | undefined;
          if (decision?.action !== "reset_half_open") {
            return { logs: [`Halted by HITL at circuit breaker: ${snap.reason}`] };
          }
          rt.breaker.setHalfOpen();
        }
        const escDecision = interrupt({
          gate: "tier2_escalation",
          lastError: state.lastError,
          prompt: "Approve spending Tier 2 (Neon) to re-plan after failures?",
        }) as { approved?: boolean } | undefined;
        if (!escDecision?.approved) {
          return {
            needsEscalation: false,
            logs: ["HITL declined Tier 2 escalation."],
          };
        }
      }

      const steps = await runPlanner(rt, {
        threadId: state.threadId,
        goal: state.goal,
        escalationContext: state.needsEscalation ? state.lastError : undefined,
      });

      return {
        plan: steps,
        planApproved: false,
        currentIndex: 0,
        retriesForCurrent: 0,
        needsEscalation: false,
        lastError: "",
        logs: [`Planned ${steps.length} atomic steps via Tier 2 Planner.`],
      };
    })
    .addNode("approve_plan", async (state: PevState) => {
      rt.stopGuard.assertNotStopped("graph:approve_plan");
      const decision = interrupt({
        gate: "plan_approval",
        steps: state.plan.map((s) => `${s.id} [${s.role}] ${s.title}`),
        prompt: "Approve execution of this plan?",
      }) as { approved?: boolean } | undefined;

      const approved = decision?.approved !== false;
      return {
        planApproved: approved,
        logs: [
          approved
            ? "HITL approved plan execution."
            : "HITL rejected plan execution.",
        ],
      };
    })
    .addNode("execute", async (state: PevState) => {
      rt.stopGuard.assertNotStopped("graph:execute");
      const step = state.plan[state.currentIndex];
      if (!step) return {};

      if (step.role === "researcher") {
        const out = await runResearcher(rt, {
          threadId: state.threadId,
          step,
        });
        return {
          lastWrittenPath: out.writtenPath,
          logs: [out.summary],
        };
      }
      if (step.role === "content_maker") {
        const out = await runContentMaker(rt, {
          threadId: state.threadId,
          step,
          lastError: state.lastError || undefined,
        });
        return {
          lastWrittenPath: out.writtenPath,
          logs: [out.summary],
        };
      }
      const out = await runCoder(rt, {
        threadId: state.threadId,
        step,
        lastError: state.lastError || undefined,
      });
      return {
        lastWrittenPath: out.writtenPath,
        logs: [out.summary],
      };
    })
    .addNode("verify", async (state: PevState) => {
      rt.stopGuard.assertNotStopped("graph:verify");
      const step = state.plan[state.currentIndex];
      if (!step) return {};

      const res = await runVerifierReviewer(rt, {
        threadId: state.threadId,
        step,
        writtenPath: state.lastWrittenPath,
      });

      if (res.passed) {
        rt.breaker.recordSuccess();
        rt.memory.appendCompletedStep(`${step.id} (${step.role}): ${step.title}`);
        if (step.isMilestoneEnd) {
          rt.breaker.resetMilestoneEscalations();
        }
        return {
          currentIndex: state.currentIndex + 1,
          retriesForCurrent: 0,
          lastError: "",
          logs: [`PASS: ${res.summary}`],
        };
      }

      const snap = rt.breaker.recordFailure(res.summary);
      const nextRetries = state.retriesForCurrent + 1;

      if (snap.status === "OPEN") {
        const decision = interrupt({
          gate: "circuit_breaker",
          reason: snap.reason,
          error: res.summary,
          prompt: "Circuit breaker OPEN. Reply { action: 'reset_half_open' } or abort.",
        }) as { action?: string } | undefined;

        if (decision?.action === "reset_half_open") {
          rt.breaker.setHalfOpen();
        } else {
          return {
            lastError: res.summary,
            currentIndex: state.plan.length, // stop cleanly
            logs: [`HALTED (Circuit Breaker OPEN): ${snap.reason}`],
          };
        }
      }

      return {
        retriesForCurrent: nextRetries,
        lastError: res.summary,
        needsEscalation: nextRetries >= 2,
        logs: [`FAIL (${nextRetries}/2): ${res.summary}`],
      };
    })
    .addEdge(START, "planner_node")
    .addEdge("planner_node", "approve_plan")
    .addConditionalEdges("approve_plan", (state: PevState) => {
      if (!state.planApproved || state.plan.length === 0) return END;
      return "execute";
    })
    .addEdge("execute", "verify")
    .addConditionalEdges("verify", (state: PevState) => {
      if (state.currentIndex >= state.plan.length) return END;
      if (state.needsEscalation) return "planner_node";
      return "execute";
    });

  return workflow.compile({ checkpointer });
}

export function createOrchestrator(
  config: AgentConfig,
  options?: {
    runTier0Checks?: (workspaceRoot: string) => {
      passed: boolean;
      output: string;
    };
  },
): OrchestratorHandles {
  const checkpointsDb = path.join(config.stateDir, "checkpoints.db");
  const cacheDb = path.join(config.stateDir, "llm_cache.db");
  const usageDb = path.join(config.stateDir, "usage.db");

  const checkpointer = new NodeSqliteSaver(checkpointsDb);
  const cache = new NodeSqliteCache(cacheDb);
  const fileHashCache = new FileHashCache(cacheDb);
  const telemetry = new UsageTelemetry(usageDb);
  const breaker = new CircuitBreaker(usageDb, config);
  const stopGuard = new BruteStopGuard(config.stateDir);
  const sandbox = new PathSandbox(config);
  const memory = new CompactMemoryStore(config);

  const router = new TieredModelRouter({
    config,
    cache,
    telemetry,
    breaker,
    stopGuard,
  });

  const runtime: NodeRuntime = {
    config,
    router,
    sandbox,
    memory,
    fileHashCache,
    breaker,
    stopGuard,
    runTier0Checks: options?.runTier0Checks,
  };

  const graph = createCompiledPevGraph(runtime, checkpointer);

  return {
    graph,
    runtime,
    checkpointer,
    cache,
    telemetry,
    close: () => {
      checkpointer.close();
      cache.close();
      fileHashCache.close();
      telemetry.close();
      breaker.close();
    },
  };
}
