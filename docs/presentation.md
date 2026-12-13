# ANNA-SETU — Hackathon Presentation Deck

**Team:** INFINOVA  
**Tagline:** *Mathematical Intelligence for Equitable Humanitarian Food Distribution*

---

## Slide 1 — The Problem
During floods, cyclones, and earthquakes, humanitarian food supply rarely matches immediate demand. Ad-hoc manual allocation creates **inequitable distribution**: accessible hubs are over-supplied while remote or vulnerable camps suffer severe deficits.

## Slide 2 — Our Solution: ANNA-SETU ("Food Bridge")
ANNA-SETU unites three independent, auditable layers:
1. **Combinatorial Mathematical Engine:** Exact integer partitions $p(n)$, bounded partitions, food packaging configuration counting, overflow-safe Hardy–Ramanujan asymptotics, and Ramanujan congruence verification.
2. **Equitable Optimization Engine:** Weighted Max-Min and Jain's Fairness Index allocation with transactional stock integrity.
3. **Grounded Gemini AI Assistant:** Plain-language decision explanations strictly grounded in verified MySQL 8 database records.

## Slide 3 — Why Mathematics Matters Here
- **Discrete Packaging & Rationing:** Food is dispatched in discrete packages (e.g., `1 kg`, `2 kg`, `5 kg`). Restricted partition DP counts valid packaging configurations (`29` ways for `20 kg` using `{1, 2, 5}`).
- **Asymptotic Insight & Verification:** Hardy–Ramanujan asymptotics estimate growth for large $n$ without float overflow, while Ramanujan's congruences ($p(5k+4)\equiv 0 \pmod 5$, $p(7k+5)\equiv 0 \pmod 7$, $p(11k+6)\equiv 0 \pmod{11}$) validate exact DP correctness.
- **Fairness Beyond Heuristics:** Jain's Fairness Index $J(r) = \frac{(\sum r_i)^2}{k \sum r_i^2}$ and Max-Min equity protect the most vulnerable relief centres under scarcity.

## Slide 4 — Production Architecture & Security
- **Frontend:** React 18, TypeScript, Vite (code-split), Tailwind CSS, Recharts (15 responsive pages: `320px` to `1440px+`).
- **Backend:** FastAPI, SQLAlchemy 2, Alembic, MySQL 8 (11 normalized tables), Argon2 + JWT RBAC, rate limiting, `with_for_update()` stock locking, and audit logging.
- **AI Governance:** Gemini receives only sanitized operational/allocation JSON—never passwords, tokens, or PII—and cannot alter DB records or invent statistics.

## Slide 5 — Live Flood-Relief Demonstration
We demonstrate the complete 15-step workflow using a clearly labelled `[SIMULATED]` monsoon flood-relief scenario across 4 relief camps, from login and partition verification to allocation, emergency shock simulation, Gemini explanation, and downloadable reporting.
