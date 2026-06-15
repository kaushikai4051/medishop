#!/usr/bin/env python3
"""
Code Review Sub-Agent — triggered by Claude Code PostToolUse hook.
Reads the changed file, fetches the git diff, and asks Claude to review it.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

REVIEW_MODEL = "claude-sonnet-4-6"
MAX_FILE_CHARS = 10_000   # truncate very large files before sending
MAX_DIFF_CHARS = 6_000    # truncate very large diffs

SKIP_SUFFIXES = {
    ".pyc", ".pyo", ".class", ".o", ".so", ".dll", ".exe",
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".webp",
    ".woff", ".woff2", ".ttf", ".eot",
    ".map", ".min.js", ".min.css",
    ".lock",
}

SKIP_PATH_FRAGMENTS = {
    "node_modules/", "__pycache__/", ".git/",
    "dist/", "build/", ".venv/", "venv/", "env/",
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    ".claude/",            # don't review our own agent files
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _norm(p: str) -> str:
    return p.replace("\\", "/").lower()


def should_skip(file_path: str) -> bool:
    suffix = Path(file_path).suffix.lower()
    if suffix in SKIP_SUFFIXES:
        return True
    normed = _norm(file_path)
    return any(frag in normed for frag in SKIP_PATH_FRAGMENTS)


def read_file(file_path: str) -> str:
    try:
        text = Path(file_path).read_text(encoding="utf-8", errors="replace")
        if len(text) > MAX_FILE_CHARS:
            return text[:MAX_FILE_CHARS] + f"\n... [truncated — {len(text)} chars total]"
        return text
    except OSError as exc:
        return f"[Could not read file: {exc}]"


def git_diff(file_path: str) -> str:
    """Return staged diff, falling back to unstaged, then empty string."""
    cwd = str(Path(file_path).parent)
    for extra in [["--cached"], []]:
        try:
            r = subprocess.run(
                ["git", "diff", *extra, "--", file_path],
                capture_output=True, text=True, cwd=cwd, timeout=10,
            )
            if r.stdout.strip():
                diff = r.stdout
                if len(diff) > MAX_DIFF_CHARS:
                    diff = diff[:MAX_DIFF_CHARS] + "\n... [diff truncated]"
                return diff
        except Exception:
            pass
    return ""


def extract_file_path(event: dict) -> str:
    """Pull the file path out of a PostToolUse event payload."""
    tool_input: dict = event.get("tool_input") or {}

    # Write tool
    if "file_path" in tool_input:
        return tool_input["file_path"]

    # Edit / MultiEdit
    if "path" in tool_input:
        return tool_input["path"]

    # MultiEdit nested
    edits = tool_input.get("edits") or []
    if edits and isinstance(edits, list):
        first = edits[0]
        if isinstance(first, dict) and "file_path" in first:
            return first["file_path"]

    return ""


# ---------------------------------------------------------------------------
# Review prompt
# ---------------------------------------------------------------------------

REVIEW_SYSTEM = """\
You are a senior software engineer performing a focused code review.
Be concise, specific, and actionable. Cite file line numbers or code snippets.
Skip generic praise. If nothing is wrong, say LGTM with one sentence why."""

def build_prompt(file_name: str, ext: str, content: str, diff: str) -> str:
    diff_block = (
        f"```diff\n{diff}\n```"
        if diff
        else "_(no git diff available — reviewing the full saved file)_"
    )
    return f"""Review this file change.

**File:** `{file_name}` (type: `{ext or "unknown"}`)

**Git diff:**
{diff_block}

**Full file content:**
```
{content}
```

Evaluate in this order — stop when you find issues at a severity level:

1. **CRITICAL** — security holes (injection, auth bypass, secrets in code, \
OWASP Top 10), data-loss bugs, or broken logic that will cause failures in \
production. List each with a one-line fix.

2. **WARNING** — off-by-one errors, unhandled edge cases, missing error \
handling at system boundaries (user input / external APIs), N+1 query \
patterns, or clear performance problems. List each with a suggested fix.

3. **SUGGESTION** — naming clarity, unnecessary complexity, missing type \
annotations, DRY violations, or test coverage gaps. List briefly.

4. **LGTM** — if the change looks correct, safe, and maintainable, say so \
in one sentence.

Output only the relevant severity sections. Do NOT repeat the code back."""


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    raw = sys.stdin.buffer.read().decode("utf-8-sig").strip()  # utf-8-sig strips BOM if present
    event: dict = {}
    try:
        event = json.loads(raw)
    except json.JSONDecodeError:
        pass  # non-JSON stdin — fall through to empty path check

    # Only act on file-writing tools
    tool_name: str = event.get("tool_name", "")
    if tool_name not in {"Write", "Edit", "MultiEdit", "NotebookEdit"}:
        sys.exit(0)

    file_path = extract_file_path(event)
    if not file_path:
        sys.exit(0)

    if not os.path.isfile(file_path):
        sys.exit(0)

    if should_skip(file_path):
        sys.exit(0)

    # --- Gather context ---
    content = read_file(file_path)
    diff = git_diff(file_path)
    file_name = Path(file_path).name
    ext = Path(file_path).suffix

    # --- Call Claude ---
    try:
        import anthropic  # noqa: PLC0415
    except ImportError:
        _warn("anthropic package not installed — run: pip install anthropic")
        sys.exit(0)

    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        print(f"[code-review-agent] ANTHROPIC_API_KEY not set — skipping review of {file_name}", flush=True)
        sys.exit(0)

    try:
        client = anthropic.Anthropic(api_key=api_key)
        response = client.messages.create(
            model=REVIEW_MODEL,
            max_tokens=1024,
            system=REVIEW_SYSTEM,
            messages=[
                {"role": "user", "content": build_prompt(file_name, ext, content, diff)}
            ],
        )
        review_text: str = response.content[0].text
    except Exception as exc:
        _warn(f"Claude API call failed: {exc}")
        sys.exit(0)

    # --- Emit review ---
    # Writing to stderr surfaces the output as a notice inside Claude Code.
    sep = "─" * 60
    print(f"\n{sep}", file=sys.stderr)
    print(f"  CODE REVIEW ▸ {file_name}", file=sys.stderr)
    print(sep, file=sys.stderr)
    print(review_text, file=sys.stderr)
    print(f"{sep}\n", file=sys.stderr)

    sys.exit(0)


def _warn(msg: str) -> None:
    print(f"[code-review-agent] {msg}", file=sys.stderr)


if __name__ == "__main__":
    main()
