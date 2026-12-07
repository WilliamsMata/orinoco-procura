<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Architecture Boundaries
- `src/lib/procurement/` contains pure deterministic TypeScript business logic and Zod schemas. NEVER call LLMs, `fetch`, or import React/Next inside `src/lib/procurement/`.
- `src/lib/ai/` contains the optional LLM extraction/drafting adapter. The app MUST work 100% offline/without any API key using deterministic fallback parsing and templates.
- `src/app/api/` only validates requests with Zod, orchestrates AI (if configured) + deterministic engine, and returns typed JSON.

## UI & Theme Rules
- Do NOT overwrite custom OKLCH tokens, `--radius`, or fonts in `src/app/globals.css` and `src/app/layout.tsx`.
- Use existing `shadcn/ui` components in `src/components/ui/` and Tailwind semantic tokens (`bg-warning`, `bg-success`, `text-destructive`, `font-mono tabular-nums` for numbers/currencies/units).
- Keep the UI dense, clear, technical (industrial procurement aesthetic), in Spanish.

## Security & Scope
- Never commit `.env`, `.env.local`, or real API keys. Always maintain `.env.example`.
- Never implement real email sending (SMTP/Resend/etc.). Supplier inquiry emails must remain editable `DRAFT` objects requiring human review.
