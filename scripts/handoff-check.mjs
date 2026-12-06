import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REQUIRED_NOTES = [
  "physics_and_solver.md",
  "boss_and_combat.md",
  "architecture_and_multiplayer.md",
];

const MAX_MEMORY_LINES = 85;
const MAX_MEMORY_CHARS = 7500;
const MAX_NOTE_LINES = 350;

export function validateHandoffReadiness(rootDir = process.cwd()) {
  const errors = [];
  const memoryPath = path.join(rootDir, "MEMORY.md");
  const notesDir = path.join(rootDir, "design", "notes");

  let memoryLines = 0;
  let memoryChars = 0;
  let memoryContent = "";

  if (!fs.existsSync(memoryPath)) {
    errors.push("Missing MEMORY.md at repository root.");
  } else {
    memoryContent = fs.readFileSync(memoryPath, "utf8");
    memoryChars = memoryContent.length;
    memoryLines = memoryContent.split(/\r?\n/).length;
    if (memoryLines > MAX_MEMORY_LINES) {
      errors.push(`MEMORY.md has ${memoryLines} lines (max ${MAX_MEMORY_LINES}). Compact details into design/notes/*.md.`);
    }
    if (memoryChars > MAX_MEMORY_CHARS) {
      errors.push(`MEMORY.md has ${memoryChars} chars (max ${MAX_MEMORY_CHARS}).`);
    }
  }

  const notesFiles = [];
  if (!fs.existsSync(notesDir)) {
    errors.push("Missing design/notes/ directory.");
  } else {
    const entries = fs.readdirSync(notesDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith(".md"))
      .map((d) => d.name)
      .sort();

    for (const req of REQUIRED_NOTES) {
      if (!entries.includes(req)) {
        errors.push(`Missing required domain note: design/notes/${req}`);
      }
    }

    for (const fileName of entries) {
      const fullPath = path.join(notesDir, fileName);
      const text = fs.readFileSync(fullPath, "utf8");
      const trimmed = text.trim();
      const lines = text.split(/\r?\n/).length;
      notesFiles.push({ file: fileName, lines, chars: text.length });

      if (!trimmed) {
        errors.push(`design/notes/${fileName} is empty.`);
      }
      if (lines > MAX_NOTE_LINES) {
        errors.push(`design/notes/${fileName} has ${lines} lines (max ${MAX_NOTE_LINES}).`);
      }
      if (memoryContent && !memoryContent.includes(`design/notes/${fileName}`) && !memoryContent.includes(fileName)) {
        errors.push(`MEMORY.md does not link design/notes/${fileName}.`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    stats: { memoryLines, memoryChars, notesFiles },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const targetDir = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
  const result = validateHandoffReadiness(targetDir);
  if (result.ok) {
    const noteSummary = result.stats.notesFiles.map((n) => `${n.file}(${n.lines}L)`).join(", ");
    console.log(`handoff:check PASS — MEMORY.md ${result.stats.memoryLines}L/${result.stats.memoryChars}c | notes: ${noteSummary}`);
    process.exit(0);
  } else {
    console.error("handoff:check FAIL:");
    for (const err of result.errors) console.error(`- ${err}`);
    process.exit(1);
  }
}
