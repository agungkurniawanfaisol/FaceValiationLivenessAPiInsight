# Face Attendance System — Agent Skills

Skills and docs for AI assistants working in this repository.

## Start here

1. **`agent.md`** — primary onboarding (architecture, conventions, API, pitfalls)  
2. **`memory.md`** — session handoff (recent work, follow-ups)  
3. **`./skills.sh project`** — verify project-local Cursor skills  
4. **`./skills.sh list`** — external skills manifest ([skills.sh](https://skills.sh))

---

## Project-local skills (`.cursor/skills/`)

Committed with the repo; no download step. Cursor loads them automatically.

| Skill | When to use |
|-------|-------------|
| `face-attendance-onboarding` | First task in repo; structure, assumptions, where to put code |
| `face-attendance-docker` | Docker Compose, healthchecks, model volume, build pitfalls |
| `face-attendance-face-pipeline` | Detection, encoding, matching, `MATCH_THRESHOLD` tuning |
| `face-attendance-enrollment` | Employee CRUD, face enroll, cache refresh |
| `face-attendance-regression-checklist` | Before claiming work is complete |
| `face-attendance-threshold-tuning` | `MATCH_THRESHOLD` tuning with real kiosk data |

Install / verify:

```bash
./skills.sh project    # check SKILL.md files exist
./skills.sh list       # full manifest
```

---

## External skills (`./skills.sh`)

Installed into `.agents/skills/` via `npx skills add`:

```bash
./skills.sh all        # external + verify project skills (default)
./skills.sh external   # download only
./skills.sh project    # verify .cursor/skills only
./skills.sh list       # print manifest
```

### Registry (skills.sh)

| Skill | Purpose |
|-------|---------|
| `obra/superpowers@systematic-debugging` | Systematic debug workflow |
| `obra/superpowers@verification-before-completion` | Verify before done |
| `wshobson/agents@database-migration` | Postgres schema migration patterns |
| `wshobson/agents@debugging-strategies` | General debugging |
| `hoodini/ai-agents-skills@owasp-security` | Security review (future API auth) |
| `mindrally/skills@fastapi-python` | FastAPI patterns, async, Pydantic |
| `mindrally/skills@computer-vision-opencv` | OpenCV / image processing patterns |
| `antfu/skills@vitest` | Frontend unit tests (Vitest) |
| `vercel-labs/agent-skills@vercel-react-best-practices` | React 18 patterns, performance |
| `antfu/skills@vite` | Vite config, build, dev server |
| `shadcn/ui@shadcn` | shadcn/Radix UI components |
| `wshobson/agents@tailwind-design-system` | Tailwind 3 layout, tokens, design system |
| `wshobson/agents@python-testing-patterns` | pytest for face-engine |
| `wshobson/agents@postgresql-table-design` | Postgres schema design (`bytea`, indexes) |
| `github/awesome-copilot@multi-stage-dockerfile` | Multi-stage Docker builds |

---

## Cursor rules (`.cursor/rules/`)

Always-on and file-scoped rules enforce project assumptions:

| Rule | Scope |
|------|--------|
| `agents-onboarding.mdc` | Always — read `agent.md` first |
| `change-requires-regression.mdc` | Always — verify before done |
| `face-engine-cpu-only.mdc` | `face-engine/**` |
| `face-engine-pipeline-separation.mdc` | `face-engine/app/**` |
| `face-engine-python.mdc` | `face-engine/**/*.py` |
| `frontend-kiosk-capture.mdc` | `frontend/**` |

---

## Global skills (optional)

Shared across projects on this machine:

- `~/.agents/skills/` — e.g. `superpowers`, `postgres`, `python` patterns  
- Update Superpowers: `git -C ~/.codex/superpowers pull --ff-only`

---

## Skills by task type

| Task | Skill |
|------|--------|
| New to repo | `face-attendance-onboarding` |
| Docker / env / health | `face-attendance-docker` |
| Face pipeline / threshold | `face-attendance-face-pipeline` |
| Enroll employees | `face-attendance-enrollment` |
| Threshold tuning | `face-attendance-threshold-tuning` |
| Before done | `face-attendance-regression-checklist` |
| React UI / pages | external `vercel-react-best-practices` |
| Vite config / build | external `vite` |
| shadcn / Radix components | external `shadcn` |
| Tailwind layout / tokens | external `tailwind-design-system` |
| face-engine pytest | external `python-testing-patterns` |
| Postgres schema design | external `postgresql-table-design` |
| Dockerfile changes | external `multi-stage-dockerfile` |
| Postgres schema change | external `database-migration` |
| Hard bug | external `systematic-debugging` |
| Future auth hardening | external `owasp-security` |

---

## See also

- **`agent.md`** — primary AI onboarding  
- **`memory.md`** — recent session context  
- **`face-engine/README.md`** — enrollment flow, threshold tuning, scale limits  
- `~/.agents/skills/how-to-use-skills/SKILL.md` — generic skill usage
