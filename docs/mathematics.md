# ANNA-SETU Mathematical Foundation

> **Important Scope Clarification:**  
> Ramanujan's integer partition theory, Hardy–Ramanujan asymptotics, and packaging configuration counts analyze the **combinatorial structure** of discrete food quantities and ration packaging. **They do not independently solve optimal humanitarian food allocation** — equitable distribution across competing relief centres is solved separately by the Optimization Engine (`backend/app/optimization/`).

---

## 1. Integer Partition Theory (`p(n)`)

An integer partition of a positive integer $n$ is a way of writing $n$ as a sum of positive integers without regard to order. ANNA-SETU computes $p(n)$ exactly via dynamic programming (`O(n^2)` time, `O(n)` space).

- **Bounded Partitions:** Counts partitions of $n$ subject to an upper bound on the number of parts (`max_parts`) and/or the maximum part size (`max_part_size`).
- **Partition Length Distribution:** Groups partitions of $n$ by the number of parts $k \in \{1 \dots n\}$ to visualize how discrete quantities decompose.

## 2. Hardy–Ramanujan Asymptotic Approximation

$$
p(n) \sim \frac{1}{4n\sqrt{3}} \exp\!\left(\pi \sqrt{\frac{2n}{3}}\right)
$$

This is an **asymptotic approximation**, not an exact formula. Relative error shrinks as $n \to \infty$, while exact values require dynamic programming or Rademacher's convergent series. For very large $n$ (e.g. $n = 100{,}000$), standard 64-bit IEEE-754 floats overflow; ANNA-SETU uses high-precision `Decimal` arithmetic and `log10` scientific notation to prevent server crashes.

## 3. Ramanujan's Congruences

Ramanujan proved three classical divisibility identities for $p(n)$:
- $p(5k + 4) \equiv 0 \pmod{5}$
- $p(7k + 5) \equiv 0 \pmod{7}$
- $p(11k + 6) \equiv 0 \pmod{11}$

ANNA-SETU includes automated verification across ranges of $k$ to validate exact DP correctness.

## 4. Food Packaging Configuration Counting

Given an available food quantity (e.g., `20 kg`) and discrete allowed package sizes (e.g., `1 kg, 2 kg, 5 kg`), restricted partition dynamic programming counts the exact number of valid unordered packaging configurations (for `20 kg` with `{1, 2, 5}`, there are **29** valid configurations). This enumerates feasible packaging options rather than selecting an optimal humanitarian dispatch plan.
