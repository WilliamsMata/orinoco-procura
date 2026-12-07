# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Procurement analysts handling industrial procurement for an electric generator. They receive supplier quotes in free text, need to compare price, power, delivery, and warranty, and must decide which quotes are genuinely comparable before recommending an award.

## Product Purpose

Orinoco Procura evaluates industrial procurement quotes for an electric generator. It combines a deterministic, auditable engine with an optional AI adapter so the analyst can see which quotes are comparable, which are blocked or incomplete, and what clarification each supplier still needs. Success means the comparison is correct, reproducible, and explainable, with no unsupported engineering assumptions.

## Positioning

The AI may read or draft, but it never calculates, converts currencies, or decides engineering equivalence. Every result comes from a deterministic engine with per-field evidence, an audit trail, and a reproducible Markdown report. The app works fully offline and without an API key, at zero token cost.

## Operating Context

Quotes arrive as free text with local number formats (`1.200`, `1,200`, `185.000`), power values and units (kW COP, kVA PRP), currencies (USD, EUR), delivery times, warranties, and explicit copy references. Analysts compare these quotes before awarding and need a defensible record of why one was ranked above another and why others were excluded.

## Capabilities and Constraints

- Deterministic business rules that must not change: no kVA-to-kW conversion; no assumption that PRP or ESP equals COP; only quotes with numeric kW COP power at or above `minKwCop` enter the ranking; below-minimum quotes get an explicit `BELOW_MIN_POWER` state; EUR is normalized with the configured exchange rate; explicit copies and normalized-fingerprint duplicates are excluded from ranking; calculations round to cents.
- The optional AI layer detects `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `OPENROUTER_API_KEY`; the app must remain fully functional without any of them.
- `src/lib/procurement/` remains pure deterministic TypeScript with Zod schemas: no LLMs, `fetch`, React, or Next imports.
- `src/app/api/` validates requests with Zod, orchestrates optional AI plus the deterministic engine, and returns typed JSON.
- Never send real email. Supplier inquiry messages remain editable `DRAFT` objects requiring human review.
- Use only the preloaded example quotes and invented demo data; never introduce real supplier data.
- UI copy and procurement terminology stay in Spanish.
- The stack is Next.js 16, React 19, Tailwind CSS 4, and shadcn/ui.

## Brand Commitments

- "Orinoco Procura" is the real product name and must be preserved.
- The interface is Spanish-language and uses industrial procurement terminology.
- Supplier communication stays draft-only.

## Evidence on Hand

- The README documents the preloaded base case: Quote A (1,200 kW COP, USD 185,000, 21 days, 12 months) as comparable and best option; Quote B (1,500 kVA PRP, USD 160,000, 14 days) as not comparable due to kVA PRP; Quote C (1,250 kW COP, EUR 170,000 converted to USD 187,000, 35 days) as comparable but incomplete; Quote A2 as an excluded duplicate of A.
- Deterministic tests cover parsing, deduplication, currency conversion, power rules, ranking, and reporting.
- No real supplier quotes, testimonials, customers, benchmarks, or production procurement records are available; future work must not fabricate them.

## Product Principles

1. The deterministic engine is the single source of truth; AI may assist reading and drafting but never decides.
2. Never assume an engineering equivalence the quote does not state.
3. Every decision must be traceable to evidence, an audit entry, and a reproducible report.
4. Surface missing or blocked information plainly instead of guessing.
5. A human reviews every supplier-facing message before it leaves the tool.
