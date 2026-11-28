"""
Reusable PEV (Plan -> Execute -> Verify) Milestone Workflow for Antigravity `run_workflow`.

Token-cost architecture:
  - Phase 1 (Plan):   Uses `model="pro"` ONCE to read MEMORY.md and output a strict JSON plan.
  - Phase 2 (Exec):   Runs each step in a brand-new ephemeral `model="flash"` session (~15k context),
                      enforcing Tier 0 deterministic checks (`tsc`, `vitest`) before finishing.
  - Phase 3 (Memory): Uses a fresh `model="flash"` session to update MEMORY.md (<1.5k tokens).

Usage via Antigravity `run_workflow` tool:
  run_workflow(
      ScriptPath="d:/Antigravity Projects/hamsy-foxy/workflows/pev_milestone.py",
      Description="Run PEV milestone with Pro planning + fresh Flash execution",
      Args={"goal": "Fix act1-3 anti-bypass check and verify all tests green"},
  )

Note: Requires `python3` (3.8+) on PATH.
"""

goal = args.get("goal", "Complete the next open milestone listed in MEMORY.md")
max_steps = int(args.get("max_steps", 4))

phase("1. Plan (Pro — Compact JSON Steps)")
plan = await agent(
    (
        f"Read MEMORY.md. Produce at most {max_steps} atomic, ordered implementation/verification steps "
        f"to achieve this goal: {goal}\n"
        "Each step must be self-contained and end with a deterministic Tier 0 check."
    ),
    schema={
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "instruction": {"type": "string"},
                "verify_cmd": {"type": "string"},
            },
            "required": ["title", "instruction", "verify_cmd"],
        },
    },
    role="PEV Planner (Pro)",
    model="pro",
)
log(f"Planned {len(plan)} step(s) for goal: {goal}")

phase("2. Execute & Verify (Fresh Flash Session Per Step)")


async def run_step(step):
    return await agent(
        (
            f"Read MEMORY.md. Execute ONLY this step:\n"
            f"- Title: {step['title']}\n"
            f"- Instruction: {step['instruction']}\n"
            f"- Required Tier 0 Verification: {step['verify_cmd']}\n"
            "Do not expand scope. Return a concise 1-3 sentence verified summary."
        ),
        schema={
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "passed": {"type": "boolean"},
                "summary": {"type": "string"},
            },
            "required": ["title", "passed", "summary"],
        },
        role=f"Flash Executor: {step['title']}",
        model="flash",
    )


results = await pipeline(plan, run_step)
for r in results:
    log(f"[{'PASS' if r['passed'] else 'FAIL'}] {r['title']}: {r['summary']}")

phase("3. Update MEMORY.md (Fresh Flash Session)")
all_passed = all(r["passed"] for r in results)
summary_lines = "\n".join(
    f"- [{'PASS' if r['passed'] else 'FAIL'}] {r['title']}: {r['summary']}"
    for r in results
)
mem_update = await agent(
    (
        "Read MEMORY.md and update it to reflect the verified outcomes below.\n"
        "Keep MEMORY.md concise (<1,500 tokens). Do not append raw logs.\n\n"
        f"Goal: {goal}\nAll Passed: {all_passed}\nStep Results:\n{summary_lines}"
    ),
    schema={"type": "string"},
    role="Memory Updater (Flash)",
    model="flash",
)
log(f"MEMORY.md updated: {mem_update}")
