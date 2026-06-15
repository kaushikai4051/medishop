# Command: /code-review-medishop

## Purpose
Trigger the `code-review-medishop` sub-agent to perform a full senior-developer code review of the MediShop Medical Inventory codebase (backend + frontend) and produce a detailed findings report at `code-review-report.md`.

This command is the **only entry point** for the sub-agent. The sub-agent does not run on its own.

---

## Execution Instructions

When the user types `/code-review-medishop`, follow these steps in order.

---

### PHASE 1 — Pre-flight Check

1. Confirm the project root is `F:/Tech2025/Claude-AI/projects/medical-inventory/`.
2. Confirm `backend/` and `frontend/` directories both exist.
3. Confirm `.claude/sub-agent/code-review-medishop.md` exists (the review script).
4. Print:
   ```
   ╔══════════════════════════════════════════════════════════════════╗
   ║         /code-review-medishop — MediShop Code Review            ║
   ╠══════════════════════════════════════════════════════════════════╣
   ║  Phase 1: Pre-flight check          ✅                          ║
   ║  Phase 2: Reading all source files  ⏳ Starting...              ║
   ║  Phase 3: Evaluating findings       ⏸ Waiting                  ║
   ║  Phase 4: Writing report            ⏸ Waiting                  ║
   ╚══════════════════════════════════════════════════════════════════╝
   ```

---

### PHASE 2 — Load and Execute the Sub-Agent

Read `.claude/sub-agent/code-review-medishop.md` in full, then follow every instruction inside it exactly. The sub-agent defines:

- The order in which all source files must be read (82 files across backend and frontend)
- The review checklist covering Security, Code Quality, Performance, API Design, React best practices, Dependencies, and Deployment Readiness
- The severity scale: CRITICAL / HIGH / MEDIUM / LOW / INFO
- The exact structure of the output report (`code-review-report.md`)
- The console summary format to print after the report is written

Do not skip any file or checklist section. Do not modify any source file during the review — this is read-only static analysis.

Update progress as you move through the file reads:
```
  Reading backend files...  (X / 48)
  Reading frontend files... (X / 34)
```

---

### PHASE 3 — Write the Report

After all files are read and all checklist items evaluated, write `code-review-report.md` to the **project root**:
```
F:/Tech2025/Claude-AI/projects/medical-inventory/code-review-report.md
```

The report must follow the full structure defined in the sub-agent:
- Executive Summary table (finding counts by severity)
- Overall Assessment (2–3 paragraphs)
- Immediate Action Required list (CRITICAL + HIGH only)
- Section A — Security (A1–A5)
- Section B — Code Quality & Correctness (B1–B5)
- Section C — Performance (C1–C2)
- Section D — API Design
- Section E — React & Frontend Best Practices (E1–E5)
- Section F — Dependencies (F1–F2)
- Section G — Configuration & Deployment Readiness
- Positive Findings table
- Prioritized Fix List (numbered, ordered by severity)
- Metrics Summary table

Every finding must cite a specific file name and function or line reference.

---

### PHASE 4 — Print Console Summary

After the report is written, print the full console summary as defined in the sub-agent (Pass 4), which includes:
- The findings count box (CRITICAL / HIGH / MEDIUM / LOW / INFO totals)
- The Top Findings block listing all CRITICAL and HIGH issues in priority order

Then print final status:
```
  Report saved to : code-review-report.md
  Phase 4: Done   ✅
```

---

## Error Handling

| Situation | Action |
|-----------|--------|
| A listed source file does not exist | Note "file not found — skipped" in the report for that file; continue |
| Sub-agent file missing | Stop and print: `ERROR: .claude/sub-agent/code-review-medishop.md not found. Cannot proceed.` |
| Report cannot be written | Print the full report to the conversation as a code block instead |

---

## Key Rules

- **Read-only**: do not edit, create, or delete any project source files.
- **No shell commands**: the review is purely static analysis by reading files.
- **Cite everything**: every finding must have a file reference; never report a finding you did not observe in the actual code.
- Running `/code-review-medishop` again will overwrite `code-review-report.md` with a fresh review.

---

## Sub-Agent Reference

| Sub-agent | File | Triggered by |
|-----------|------|--------------|
| code-review-medishop | `.claude/sub-agent/code-review-medishop.md` | `/code-review-medishop` command only |
