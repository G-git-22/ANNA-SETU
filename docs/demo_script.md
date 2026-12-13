# ANNA-SETU Final Demonstration Script & Testing Evidence

> **Simulation Notice:** All operational figures in this demonstration use `[SIMULATED]` monsoon flood-relief data seeded via `python -m app.cli.seed_demo`. No external live data is required.

---

## 15-Step Live Demonstration Walkthrough

1. **Login:** Open `/login` and sign in with the seeded coordinator/admin credentials.
2. **Create Relief Centres:** Navigate to `/relief-centres`, inspect `[SIMULATED]` flood camps, and add a new camp (e.g., `Kosi North Outpost`).
3. **Enter Family Demand:** Open `/family-demands`, log community demand, and verify urgency levels.
4. **Add Food Inventory:** Open `/resource-inventory`, inspect depot stocks, and add a batch (e.g., `Whole Wheat Flour`, `2500 kg`).
5. **Open Mathematical Lab:** Navigate to `/math-lab`.
6. **Calculate Integer Partitions:** Enter `n = 14` (and `n = 100000` to demonstrate overflow-safe scientific notation) and inspect exact $p(n)$ and partition length histograms.
7. **View Ramanujan Approximation:** Compare exact $p(n)$ vs. Hardy–Ramanujan estimate and observe relative error shrinking as $n$ increases.
8. **Validate Partition Congruences:** Test `n = 4, 5, 6` to verify $p(5k+4)\equiv 0 \pmod 5$, $p(7k+5)\equiv 0 \pmod 7$, and $p(11k+6)\equiv 0 \pmod{11}$, and test `20 kg` packaging with `[1, 2, 5] kg` (`29` valid configurations).
9. **Run Food Allocation:** Open `/allocation-engine`, set `35,000 kg`, and run `Max-Min Equity`.
10. **Compare Distribution Methods:** Switch between `Max-Min Equity`, `Weighted Proportional`, and `Jain Index Balanced` to compare Jain's Fairness Index.
11. **Change Emergency Demand:** Open `/emergency-simulator` and set Supply Change to `-30%` and Demand Surge to `+20%`.
12. **Recalculate Allocation:** Observe baseline vs. simulated centre satisfaction percentages and fairness delta.
13. **View Analytics:** Open `/impact-analytics` to inspect centre-wise allocation, unmet demand, vulnerability coverage, and historical fairness trends.
14. **Ask Gemini to Explain Results:** Open `/ai-assistant` and click *"Summarize the latest allocation run."* or *"Which relief centre has the highest unmet demand?"*.
15. **Generate Final Report:** In `/impact-analytics`, click **Report (.md)** or **Report (.json)** to download the auditable allocation report.

---

## Testing Evidence Summary

- **Frontend (`vitest run`):** `5/5` tests passing in `frontend/src/test/App.test.tsx` (exact $p(n)$, bounded partitions, `20 kg` packaging = `29`, overflow-safe Hardy–Ramanujan at `n = 100,000`, Jain Fairness Index, and React Router rendering).
- **Frontend Build (`tsc -b && vite build`):** Passed with route-level code splitting (`index.js` `209.35 kB`, zero chunk warnings).
- **Backend (`pytest`):** Test suites authored in `backend/tests/test_health.py`, `backend/tests/test_partitions.py`, and `backend/tests/test_api_complete.py` covering auth, RBAC, CRUD, negative stock prevention, allocation stock limits, AI grounding, and analytics reporting (pending execution in an environment with Python 3.11+ and MySQL 8).
