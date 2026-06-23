#!/usr/bin/env bash
# Bootstrap agent skills for Face Attendance System (FastAPI + InsightFace + React).
# Registry: https://skills.sh — CLI: npx skills add <owner/repo@skill>
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
AGENTS_SKILLS="$ROOT/.agents/skills"
CURSOR_SKILLS="$ROOT/.cursor/skills"

SKILLS_BIN=(npx skills)
INSTALL_FLAGS=(-y -a cursor)

usage() {
  cat <<'EOF'
Usage: ./skills.sh [target]

Targets:
  all        Install external skills + verify project-local skills (default)
  external   Install external skills from skills.sh only
  project    Verify project-local skills in .cursor/skills/ (no download)
  list       Print manifest without installing

Project-local skills (committed, Cursor-native — no install needed):
  .cursor/skills/face-attendance-onboarding
  .cursor/skills/face-attendance-docker
  .cursor/skills/face-attendance-face-pipeline
  .cursor/skills/face-attendance-enrollment
  .cursor/skills/face-attendance-regression-checklist
  .cursor/skills/face-attendance-threshold-tuning

Examples:
  ./skills.sh
  ./skills.sh project
  ./skills.sh list
EOF
}

require_skills_cli() {
  if ! command -v npx >/dev/null 2>&1; then
    echo "skills.sh: npx is required." >&2
    exit 1
  fi
}

add_skill() {
  local spec="$1"
  echo ""
  echo "==> [$ROOT] npx skills add $spec"
  (cd "$ROOT" && "${SKILLS_BIN[@]}" add "$spec" "${INSTALL_FLAGS[@]}")
}

install_external() {
  require_skills_cli
  echo "Installing external skills into $AGENTS_SKILLS/"

  add_skill "obra/superpowers@systematic-debugging"
  add_skill "obra/superpowers@verification-before-completion"
  add_skill "wshobson/agents@database-migration"
  add_skill "wshobson/agents@debugging-strategies"
  add_skill "hoodini/ai-agents-skills@owasp-security"

  # Face engine / API (skills.sh registry)
  add_skill "mindrally/skills@fastapi-python"
  add_skill "mindrally/skills@computer-vision-opencv"

  # Frontend (skills.sh registry)
  add_skill "antfu/skills@vitest"
  add_skill "vercel-labs/agent-skills@vercel-react-best-practices"
  add_skill "antfu/skills@vite"
  add_skill "shadcn/ui@shadcn"
  add_skill "wshobson/agents@tailwind-design-system"

  # Backend / data
  add_skill "wshobson/agents@python-testing-patterns"
  add_skill "wshobson/agents@postgresql-table-design"

  # Docker
  add_skill "github/awesome-copilot@multi-stage-dockerfile"
}

verify_project_skills() {
  echo "Project-local skills (Cursor): $CURSOR_SKILLS"
  local missing=0
  local names=(
    face-attendance-onboarding
    face-attendance-docker
    face-attendance-face-pipeline
    face-attendance-enrollment
    face-attendance-regression-checklist
    face-attendance-threshold-tuning
  )
  for name in "${names[@]}"; do
    if [[ -f "$CURSOR_SKILLS/$name/SKILL.md" ]]; then
      echo "  OK  $name"
    else
      echo "  MISSING  $name/SKILL.md" >&2
      missing=1
    fi
  done
  if [[ "$missing" -ne 0 ]]; then
    exit 1
  fi
  echo "All project-local skills present."
}

print_manifest() {
  cat <<'EOF'
External skills (skills.sh) — installed via npx skills add → .agents/skills/

  obra/superpowers@systematic-debugging
  obra/superpowers@verification-before-completion
  wshobson/agents@database-migration
  wshobson/agents@debugging-strategies
  hoodini/ai-agents-skills@owasp-security
  mindrally/skills@fastapi-python
  mindrally/skills@computer-vision-opencv
  antfu/skills@vitest
  vercel-labs/agent-skills@vercel-react-best-practices
  antfu/skills@vite
  shadcn/ui@shadcn
  wshobson/agents@tailwind-design-system
  wshobson/agents@python-testing-patterns
  wshobson/agents@postgresql-table-design
  github/awesome-copilot@multi-stage-dockerfile

Project-local (.cursor/skills/ — read agent.md & skills.md):
  face-attendance-onboarding
  face-attendance-docker
  face-attendance-face-pipeline
  face-attendance-enrollment
  face-attendance-regression-checklist
  face-attendance-threshold-tuning

Cursor rules (.cursor/rules/):
  agents-onboarding.mdc
  face-engine-cpu-only.mdc
  face-engine-pipeline-separation.mdc
  face-engine-python.mdc
  frontend-kiosk-capture.mdc
  change-requires-regression.mdc

Docs:
  agent.md   — primary AI onboarding
  memory.md  — session handoff
  skills.md  — this manifest in prose
EOF
}

target="${1:-all}"

case "$target" in
  all)
    install_external
    verify_project_skills
    ;;
  external)
    install_external
    ;;
  project)
    verify_project_skills
    ;;
  list)
    print_manifest
    verify_project_skills
    ;;
  -h|--help|help)
    usage
    ;;
  *)
    echo "Unknown target: $target" >&2
    usage
    exit 1
    ;;
esac

echo ""
echo "Done. See skills.md and skills-lock.json (if created by npx skills)."
