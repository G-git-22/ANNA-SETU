export interface TourStep {
  target: string;
  title: string;
  description: string;
}

export const WALKTHROUGH_BY_PATH: Record<string, { name: string; steps: TourStep[] }> = {
  '/': {
    name: 'Platform Overview',
    steps: [
      {
        target: '[data-tour="landing-hero"]',
        title: 'Humanitarian Distribution Network',
        description:
          'Move the stock slider to see food travel from a central warehouse to three relief centres. Compare their shares and the percentage of demand covered in this illustrative scenario.',
      },
      {
        target: '[data-tour="landing-cta"]',
        title: 'Explore the Command Workspace',
        description:
          'Launch the Command Centre directly or inspect the mathematical foundation before signing in.',
      },
      {
        target: '[data-tour="landing-math"]',
        title: 'Mathematical Intelligence Core',
        description:
          'ANNA-SETU pairs Ramanujan partition theory for discrete packaging with constrained optimization for equitable rationing.',
      },
    ],
  },
  '/command-centre': {
    name: 'Command Centre',
    steps: [
      {
        target: '[data-tour="cc-kpis"]',
        title: 'Operational Overview Metrics',
        description:
          'Track total food supply, aggregate demand, vulnerable families, resource utilization, and unmet demand at a glance.',
      },
      {
        target: '[data-tour="cc-quick-actions"]',
        title: 'Contextual Quick Actions',
        description:
          'Jump straight into registering relief centres, updating inventory, running an allocation, or testing an emergency shock.',
      },
      {
        target: '[data-tour="cc-charts"]',
        title: 'Supply vs. Demand & Activity',
        description:
          'Compare allocated quantities against centre demand and review recent audited dispatch activity.',
      },
    ],
  },
  '/relief-pulse': {
    name: 'Relief Pulse',
    steps: [
      {
        target: '[data-tour="rpulse-kpis"]',
        title: 'Live Shortage & Surplus Telemetry',
        description:
          'Monitor critical shortage camps, aggregate deficit, and safe transferable surplus above minimum reserves.',
      },
      {
        target: '[data-tour="rpulse-centres"]',
        title: 'Surplus-to-Shortage Optimizer',
        description:
          'Run OR-Tools redistribution matching to propose transfers without deducting stock until dispatched.',
      },
      {
        target: '[data-tour="rpulse-transfers"]',
        title: 'Human-Approved Transfer Workflow',
        description:
          'Approve, dispatch, and confirm receipt of transfers with atomic MySQL stock conservation.',
      },
    ],
  },
  '/relief-centres': {
    name: 'Relief Centres',
    steps: [
      {
        target: '[data-tour="rc-controls"]',
        title: 'Search & Register Centres',
        description:
          'Filter camps by region or urgency status, or register a new humanitarian relief centre.',
      },
      {
        target: '[data-tour="rc-table"]',
        title: 'Expandable Centre Details',
        description:
          'Click any row to expand coordinator details, shortage status, and priority weights.',
      },
    ],
  },
  '/family-demands': {
    name: 'Family Demands',
    steps: [
      {
        target: '[data-tour="fd-filters"]',
        title: 'Urgency Classification',
        description:
          'Filter community demand assessments by high, medium, or standard urgency.',
      },
      {
        target: '[data-tour="fd-table"]',
        title: 'Validated Community Needs',
        description:
          'Inspect total families, vulnerable populations, and required daily food rations.',
      },
    ],
  },
  '/resource-inventory': {
    name: 'Resource Inventory',
    steps: [
      {
        target: '[data-tour="ri-chart"]',
        title: 'Commodity Stock Levels',
        description:
          'Compare available versus reserved food quantities across warehouses.',
      },
      {
        target: '[data-tour="ri-table"]',
        title: 'Low-Stock & Expiry Tracking',
        description:
          'Monitor remaining stock bars, shelf-life windows, and register incoming food batches.',
      },
    ],
  },
  '/math-lab': {
    name: 'Mathematical Lab',
    steps: [
      {
        target: '[data-tour="ml-input"]',
        title: 'Exact Integer Partition p(n)',
        description:
          'Compute exact p(n) via dynamic programming alongside the overflow-safe Hardy–Ramanujan asymptotic estimate.',
      },
      {
        target: '[data-tour="ml-congruences"]',
        title: 'Ramanujan Congruences',
        description:
          'Verify Ramanujan’s divisibility properties mod 5, 7, and 11 on live calculated values.',
      },
      {
        target: '[data-tour="ml-packaging"]',
        title: 'Packaging Configurations',
        description:
          'Count valid discrete packaging combinations (e.g., 20 kg using 1, 2, 5 kg packs)—kept separate from optimal allocation.',
      },
    ],
  },
  '/allocation-engine': {
    name: 'Allocation Engine',
    steps: [
      {
        target: '[data-tour="ae-wizard"]',
        title: 'Step-by-Step Allocation Workflow',
        description:
          'Select resources, centres, constraints, and an equity strategy (Equal, Proportional, or Optimized Fair).',
      },
      {
        target: '[data-tour="ae-results"]',
        title: 'Strategy Comparison & Fairness',
        description:
          'Inspect centre-wise allocations, demand satisfaction, unmet demand, and Jain’s Fairness Index.',
      },
    ],
  },
  '/emergency-simulator': {
    name: 'Emergency Simulator',
    steps: [
      {
        target: '[data-tour="es-controls"]',
        title: 'Disaster Shock Parameters',
        description:
          'Simulate sudden demand surges, supply drops, emergency centre additions, or urgency shifts.',
      },
      {
        target: '[data-tour="es-comparison"]',
        title: 'Before-and-After Impact',
        description:
          'Compare baseline equity against simulated outcomes without altering official database records.',
      },
    ],
  },
  '/impact-analytics': {
    name: 'Impact Analytics',
    steps: [
      {
        target: '[data-tour="ia-kpis"]',
        title: 'Fairness & Coverage Summary',
        description:
          'Review overall fairness scores, vulnerable population reach, and remaining unmet demand.',
      },
      {
        target: '[data-tour="ia-charts"]',
        title: 'Multi-Angle Visualizations',
        description:
          'Inspect centre-wise allocations, supply vs. demand, vulnerability coverage, and historical trends.',
      },
    ],
  },
  '/ai-assistant': {
    name: 'AI Decision Assistant',
    steps: [
      {
        target: '[data-tour="ai-console"]',
        title: 'Grounded Gemini Explanations',
        description:
          'Ask questions about allocations, shortages, and fairness scores—answered strictly from verified backend records.',
      },
      {
        target: '[data-tour="ai-prompts"]',
        title: 'Quick Audit Questions',
        description:
          'Use curated humanitarian questions to inspect allocation rationale instantly.',
      },
    ],
  },
  '/reports': {
    name: 'Reports & Exports',
    steps: [
      {
        target: '[data-tour="rp-actions"]',
        title: 'Downloadable Audit Reports',
        description:
          'Export complete Markdown or JSON humanitarian allocation reports for donors and coordination teams.',
      },
    ],
  },
};
