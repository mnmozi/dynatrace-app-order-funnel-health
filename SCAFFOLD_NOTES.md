<!--
  BASELINE FACTS — recorded by Task 1 scaffold step.
  Later tasks depend on these values being accurate.

  Test runner:        none (no "test" script in package.json; neither jest nor vitest
                      is included in the default dt-app template)
  Strato import paths used in ui/app/App.tsx:
                      import { Page } from "@dynatrace/strato-components-preview/layouts"
  @dynatrace-sdk/client-query version (package.json):  ^1.24.0
-->

# Scaffold Notes — Order Funnel Health

## Baseline facts

| Fact | Value |
|------|-------|
| dt-app toolkit version | 1.10.2 |
| Scaffold command | `DT_APP_ENVIRONMENT_URL=https://placeholder.example.com npx dt-app@latest create --non-interactive --no-git --template default --cwd dt-apps "Order Funnel Health"` |
| Template used | `default` (React + TypeScript with routing) |
| App entry point | `ui/app/App.tsx` (not `src/app/App.tsx`) |
| Test runner | **none** — no `test` script in `package.json`; neither jest nor vitest is included |
| Strato imports in `ui/app/App.tsx` | `import { Page } from "@dynatrace/strato-components-preview/layouts"` |
| `@dynatrace-sdk/client-query` version | `^1.24.0` |

## Notes for later tasks

- The scaffold template uses `ui/` as the source directory (not `src/`). All UI code lives under `ui/app/`.
- A test runner must be added manually if tests are needed (Tasks 3+).
- The `app.config.json` has `environmentUrl` set to `https://placeholder.example.com` — update before deploying.
- Build output goes to `dist/` (confirmed clean build: no errors).
- `node_modules/` is git-ignored by the scaffold's `.gitignore`.
