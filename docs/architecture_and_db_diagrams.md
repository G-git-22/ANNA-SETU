# ANNA-SETU System Architecture, Database & Algorithm Diagrams

## 1. System Architecture Diagram

```mermaid
flowchart LR
  User["Coordinator / Analyst / Admin"] -->|"HTTPS (320px-1440px+)"| FE["React + TypeScript + Vite SPA"]
  FE -->|"REST + Bearer JWT"| API["FastAPI Backend (/api/v1)"]
  API -->|"Argon2 + PyJWT + RBAC"| Auth["Security & Audit Layer"]
  API -->|"Independent Engine"| Math["Ramanujan Partition & Packaging Engine"]
  API -->|"Transactional Solver"| Opt["Max-Min & Jain Fairness Optimizer"]
  API -->|"Sanitized JSON Context"| AI["Google Gemini API"]
  API -->|"SQLAlchemy 2 + Alembic"| DB[("MySQL 8 Database")]
```

---

## 2. Database Entity-Relationship Diagram (MySQL 8)

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  USERS ||--o{ AUDIT_LOGS : records
  RELIEF_CENTRES ||--o{ FAMILY_DEMANDS : serves
  RELIEF_CENTRES ||--o{ ALLOCATIONS : receives
  ALLOCATION_RUNS ||--o{ ALLOCATIONS : contains
  FOOD_RESOURCES ||--o{ STOCK_MOVEMENTS : tracks

  ROLES {
    int id PK
    string name UK
  }
  USERS {
    int id PK
    string email UK
    string hashed_password
    int role_id FK
    bool is_active
  }
  RELIEF_CENTRES {
    int id PK
    string code UK
    string name
    string region
    int affected_families
    decimal priority_weight
    string status
  }
  FAMILY_DEMANDS {
    int id PK
    int centre_id FK
    string ward_or_community
    int total_families
    int vulnerable_members
    decimal daily_ration_kg
    bool is_validated
  }
  FOOD_RESOURCES {
    int id PK
    string sku UK
    string item_name
    decimal available_kg
    decimal reserved_kg
  }
  ALLOCATION_RUNS {
    int id PK
    string run_code UK
    string objective
    decimal total_allocated_kg
    decimal fairness_index
  }
  ALLOCATIONS {
    int id PK
    int run_id FK
    int centre_id FK
    decimal demand_kg
    decimal allocated_kg
    decimal satisfaction_percent
  }
  PARTITION_CALCULATION_RECORDS {
    int id PK
    int n_value
    text exact_p_n
    float hardy_ramanujan_approx
  }
  SIMULATION_SCENARIOS {
    int id PK
    string name
    float supply_shock_pct
    float demand_surge_pct
    decimal simulated_fairness
  }
  AUDIT_LOGS {
    int id PK
    int user_id FK
    string action
    string resource_type
  }
```

---

## 3. Algorithm Explanations

1. **Exact Integer Partition $p(n)$:** 1D Dynamic Programming (`dp[total] += dp[total - part]`), $O(n^2)$ time, exact arbitrary-precision integers.
2. **Bounded & Packaging Partitions:** 2D DP tracking remaining quantity and package count (`count_packaging_configurations`), enumerating valid discrete packaging combinations without claiming optimality.
3. **Hardy–Ramanujan Asymptotic Estimate:** Computed in 60-digit `Decimal` arithmetic (`log10` + scientific notation) to avoid IEEE-754 overflow for large $n$ (e.g., $n = 100{,}000$).
4. **Equitable Allocation & Jain's Fairness Index:** Weighted proportional / Max-Min equity solver executed inside an atomic database transaction with `SELECT ... FOR UPDATE` row locking on `food_resources` to prevent negative stock or double-spending.
