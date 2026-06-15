# Command: /test-medishop

## Purpose
Orchestrate the full test lifecycle for the **MediShop Medical Inventory** project by running two sub-agents in sequence:
1. **test-writer-medishop** — installs test dependencies and writes all test cases
2. **test-runner-medishop** — runs all tests and generates a detailed Markdown report

This command is the **only entry point** for both sub-agents. Neither sub-agent starts on its own.

---

## Execution Instructions

When the user types `/test-medishop`, follow these steps **in order**. Do not proceed to the next step until the current step is fully complete.

---

### PHASE 1 — Pre-flight Check

Before anything else:

1. Verify that the project root is `F:/Tech2025/Claude-AI/projects/medical-inventory/`.
2. Confirm `backend/package.json` and `frontend/package.json` both exist.
3. Confirm `backend/node_modules` and `frontend/node_modules` exist (dependencies installed). If not, tell the user to run `npm install` in both directories first.
4. Print:
   ```
   ============================================================
     /test-medishop — MediShop Test Suite
   ============================================================
     Phase 1: Pre-flight   ✅
     Phase 2: test-writer-medishop  ⏳ Starting...
     Phase 3: test-runner-medishop  ⏸ Waiting
   ============================================================
   ```

---

### PHASE 2 — Run test-writer-medishop

Read and follow **all instructions** in `.claude/sub-agent/test-writer-medishop.md` completely before moving on.

This includes:
- Installing backend test dependencies (Jest, Supertest, cross-env)
- Installing frontend test dependencies (Vitest, @testing-library/react, @testing-library/jest-dom, jsdom)
- Creating `backend/jest.config.js` and updating `frontend/vite.config.js`
- Creating `frontend/src/test/setup.js`
- Writing all backend test files in `backend/tests/`
- Writing all frontend test files in `frontend/src/__tests__/`
- Writing `.test-writer-done` marker files

**Do not proceed to Phase 3 until every test file listed in `test-writer-medishop.md` has been created.**

Update progress:
```
  Phase 2: test-writer-medishop  ✅ Complete — X backend + X frontend test files created
  Phase 3: test-runner-medishop  ⏳ Starting...
```

---

### PHASE 3 — Run test-runner-medishop

Read and follow **all instructions** in `.claude/sub-agent/test-runner-medishop.md` completely.

This includes:
- Verifying `.test-writer-done` marker files exist
- Creating `test-reports/` directory
- Running `npm run test:coverage` in `./backend/` and capturing JSON + text output
- Running `npm run test:coverage` in `./frontend/` and capturing JSON + text output
- Parsing results to extract pass/fail counts, durations, and coverage percentages
- Generating `test-reports/test-report.md` with the full structured report

---

### PHASE 4 — Final Status

After `test-runner-medishop` completes, print the final summary:

```
============================================================
  /test-medishop — COMPLETE
============================================================
  Phase 1: Pre-flight             ✅
  Phase 2: test-writer-medishop   ✅
  Phase 3: test-runner-medishop   ✅
------------------------------------------------------------
  Overall Test Status : ✅ PASSED / ⚠️ PARTIAL / ❌ FAILED
  Backend             : X/X tests passed  |  X% coverage
  Frontend            : X/X tests passed  |  X% coverage
  Full Report         : test-reports/test-report.md
============================================================
```

---

## Error Handling

| Situation | Action |
|-----------|--------|
| `node_modules` missing in backend or frontend | Stop and prompt user: `Run npm install in ./backend/ and ./frontend/ first.` |
| MySQL not reachable during backend test run | Backend tests should use mocked DB — if real DB calls are detected and fail, note it in the report under "Environment Issues" |
| A test file fails to parse (syntax error) | Record the error in the report, continue running remaining files |
| Vitest or Jest binary not found after install | Re-run the install step before attempting to run tests |
| `.test-writer-done` marker missing in Phase 3 | Stop Phase 3, re-run Phase 2 |

---

## Idempotency

Running `/test-medishop` more than once is safe:
- Phase 2 will overwrite existing test files with fresh versions (tests are regenerated each run).
- Phase 3 will overwrite `test-reports/test-report.md` with the latest results.
- Raw output files are also overwritten each run.

---

## Sub-agent Definitions

| Sub-agent | File | Triggered by |
|-----------|------|--------------|
| test-writer-medishop | `.claude/sub-agent/test-writer-medishop.md` | Phase 2 of `/test-medishop` only |
| test-runner-medishop | `.claude/sub-agent/test-runner-medishop.md` | Phase 3 of `/test-medishop` only |
