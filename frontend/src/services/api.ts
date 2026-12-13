import type {
  BoundedPartitionResult,
  FamilyDemand,
  HealthStatus,
  PackagingConfigResult,
  PartitionComputation,
  ReliefCentre,
  ResourceItem,
} from '../types';
import {
  boundedPartitionCount,
  checkRamanujanCongruences,
  countPackagingConfigurations,
  exactPartitionCount,
  generatePackagingConfigurations,
  generateSamplePartitions,
  generateStructuredKitConfigurations,
  hardyRamanujanSafe,
  partitionLengthDistribution,
  relativeErrorPercent,
} from '../utils/math';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

const TOKEN_STORAGE_KEY = 'anna_setu_jwt';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAuthToken();
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBackendHealth(): Promise<{
  reachable: boolean;
  data?: HealthStatus;
  error?: string;
}> {
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    }, 5000);
    if (!response.ok) {
      return { reachable: false, error: `HTTP ${response.status}` };
    }
    const data = (await response.json()) as HealthStatus;
    return { reachable: true, data };
  } catch (err) {
    return {
      reachable: false,
      error: err instanceof Error ? err.message : 'Backend unreachable',
    };
  }
}

export async function loginWithApi(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  token?: string;
  user?: { id: number; email: string; full_name: string; role: string };
  error?: string;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const payload = await response.json();
    if (!response.ok) {
      return { ok: false, error: payload.detail || `HTTP ${response.status}` };
    }
    setAuthToken(payload.access_token);
    return { ok: true, token: payload.access_token, user: payload.user };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function logoutWithApi(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
    });
  } catch {
    // Ignore network error on logout
  } finally {
    clearAuthToken();
  }
}

export async function fetchCentresFromApi(
  q?: string,
  statusFilter?: string
): Promise<ReliefCentre[] | null> {
  if (!getAuthToken()) return null;
  try {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/centres${qs}`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: number;
      code: string;
      name: string;
      region: string;
      affected_families: number;
      priority_weight: number;
      status: ReliefCentre['status'];
      coordinator_name: string;
    }>;
    return rows.map((r) => ({
      id: String(r.id),
      code: r.code,
      name: r.name,
      region: r.region,
      affectedFamilies: r.affected_families,
      priorityWeight: r.priority_weight,
      allocatedKg: 0,
      demandKg: r.affected_families * 25,
      status: r.status,
      coordinator: r.coordinator_name,
    }));
  } catch {
    return null;
  }
}

export async function createCentreInApi(payload: {
  code: string;
  name: string;
  region: string;
  affected_families: number;
  priority_weight: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/centres`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.detail || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function fetchDemandsFromApi(): Promise<FamilyDemand[] | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/demands`, { headers: authHeaders() });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: number;
      centre_id: number;
      ward_or_community: string;
      total_families: number;
      vulnerable_members: number;
      daily_ration_kg: number;
      urgency_level: FamilyDemand['urgencyLevel'];
      last_verified_at: string | null;
    }>;
    return rows.map((r) => ({
      id: String(r.id),
      centreCode: `CENTRE-${r.centre_id}`,
      centreName: `Centre #${r.centre_id}`,
      wardOrCommunity: r.ward_or_community,
      totalFamilies: r.total_families,
      vulnerableMembers: r.vulnerable_members,
      dailyRationKg: r.daily_ration_kg,
      urgencyLevel: r.urgency_level,
      lastVerified: r.last_verified_at ?? 'Pending verification',
    }));
  } catch {
    return null;
  }
}

export async function fetchResourcesFromApi(
  sort: 'recent' | 'fefo' = 'recent'
): Promise<ResourceItem[] | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/resources?sort=${sort}`, { headers: authHeaders() });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: number;
      sku: string;
      item_name: string;
      category: ResourceItem['category'];
      available_kg: number;
      reserved_kg: number;
      warehouse: string;
      expiry_window_days: number;
      kcal_per_kg?: number;
      protein_g_per_kg?: number;
      package_sizes_csv?: string;
      is_perishable?: boolean;
    }>;
    return rows.map((r) => ({
      id: String(r.id),
      sku: r.sku,
      name: r.item_name,
      category: r.category,
      availableKg: r.available_kg,
      reservedKg: r.reserved_kg,
      warehouse: r.warehouse,
      expiryWindowDays: r.expiry_window_days,
      kcalPerKg: r.kcal_per_kg ?? 3500,
      proteinGPerKg: r.protein_g_per_kg ?? 100,
      packageSizesCsv: r.package_sizes_csv ?? '1,2,5',
      isPerishable: r.is_perishable ?? false,
    }));
  } catch {
    return null;
  }
}

export async function createResourceInApi(payload: {
  sku: string;
  item_name: string;
  category: string;
  available_kg: number;
  reserved_kg?: number;
  warehouse: string;
  expiry_window_days: number;
  kcal_per_kg?: number;
  protein_g_per_kg?: number;
  package_sizes_csv?: string;
  is_perishable?: boolean;
}): Promise<{ ok: boolean; item?: ResourceItem; error?: string }> {
  if (!getAuthToken()) {
    return { ok: false, error: 'Not authenticated' };
  }
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/resources`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: r.detail || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      item: {
        id: String(r.id),
        sku: r.sku,
        name: r.item_name,
        category: r.category,
        availableKg: r.available_kg,
        reservedKg: r.reserved_kg,
        warehouse: r.warehouse,
        expiryWindowDays: r.expiry_window_days,
        kcalPerKg: r.kcal_per_kg ?? 3500,
        proteinGPerKg: r.protein_g_per_kg ?? 100,
        packageSizesCsv: r.package_sizes_csv ?? '1,2,5',
        isPerishable: r.is_perishable ?? false,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function computePartitions(
  n: number,
  includeSamplePartitions = true
): Promise<PartitionComputation> {
  try {
    const response = await fetch(`${API_BASE_URL}/math/partitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n, include_sample_partitions: includeSamplePartitions }),
    });

    if (response.ok) {
      const json = await response.json();
      return {
        n: json.n,
        exactPN: json.exact_p_n,
        exactFeasible: json.exact_feasible,
        hardyRamanujanApprox: json.hardy_ramanujan_approx,
        hardyRamanujanScientific: json.hardy_ramanujan_scientific,
        hardyRamanujanLog10: json.hardy_ramanujan_log10,
        overflowedIeee754: json.overflowed_ieee754,
        relativeErrorPercent: json.relative_error_percent,
        asymptoticNote: json.asymptotic_note,
        congruences: json.congruences.map((c: {
          modulus: number;
          offset: number;
          applies_to_n: boolean;
          divisible: boolean;
          expression: string;
        }) => ({
          modulus: c.modulus,
          offset: c.offset,
          appliesToN: c.applies_to_n,
          divisible: c.divisible,
          expression: c.expression,
        })),
        samplePartitions: json.sample_partitions,
        lengthDistribution: json.length_distribution ?? [],
        source: 'backend-api',
      };
    }
  } catch {
    // Fall back to deterministic exact local engine when backend is offline
  }

  const feasible = n <= 1000;
  const exact = feasible ? exactPartitionCount(n) : null;
  const approx = hardyRamanujanSafe(n);
  const relErr =
    exact !== null && approx.floatValue !== null
      ? Number(relativeErrorPercent(exact, approx.floatValue).toFixed(4))
      : null;

  return {
    n,
    exactPN: exact !== null ? exact.toString() : null,
    exactFeasible: feasible,
    hardyRamanujanApprox: approx.floatValue,
    hardyRamanujanScientific: approx.scientific,
    hardyRamanujanLog10: approx.log10Value,
    overflowedIeee754: approx.overflowed,
    relativeErrorPercent: relErr,
    asymptoticNote:
      'The Hardy–Ramanujan formula is an asymptotic approximation, not an exact formula. Relative error decreases as n grows.',
    congruences: exact !== null ? checkRamanujanCongruences(n, exact) : [],
    samplePartitions: includeSamplePartitions ? generateSamplePartitions(n, 24) : [],
    lengthDistribution: partitionLengthDistribution(n),
    source: 'local-exact-engine',
  };
}

export async function computeBoundedPartitions(
  n: number,
  maxParts: number | null,
  maxPartSize: number | null
): Promise<BoundedPartitionResult> {
  try {
    const res = await fetch(`${API_BASE_URL}/math/bounded`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n, max_parts: maxParts, max_part_size: maxPartSize }),
    });
    if (res.ok) {
      const json = await res.json();
      return {
        n: json.n,
        maxParts: json.max_parts,
        maxPartSize: json.max_part_size,
        count: json.count,
        source: 'backend-api',
      };
    }
  } catch {
    // Offline exact fallback
  }
  return {
    n,
    maxParts,
    maxPartSize,
    count: boundedPartitionCount(n, maxParts, maxPartSize).toString(),
    source: 'local-exact-engine',
  };
}

export async function computePackagingConfigurations(
  quantityKg: number,
  allowedSizesKg: number[],
  maxPackages: number | null
): Promise<PackagingConfigResult> {
  try {
    const res = await fetch(`${API_BASE_URL}/math/packaging`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quantity_kg: quantityKg,
        allowed_sizes_kg: allowedSizesKg,
        max_packages: maxPackages,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      return {
        quantityKg: json.quantity_kg,
        allowedSizesKg: json.allowed_sizes_kg,
        maxPackages: json.max_packages,
        configurationCount: json.configuration_count,
        sampleConfigurations: json.sample_configurations,
        structuredConfigurations: (json.structured_configurations ?? []).map(
          (k: {
            id: string;
            package_counts: Record<string, number>;
            total_weight_kg: number;
            package_count: number;
            remaining_kg: number;
            feasible: boolean;
            feasibility_note: string;
          }) => ({
            id: k.id,
            packageCounts: k.package_counts,
            totalWeightKg: k.total_weight_kg,
            packageCount: k.package_count,
            remainingKg: k.remaining_kg,
            feasible: k.feasible,
            feasibilityNote: k.feasibility_note,
          })
        ),
        infeasibleReason: json.infeasible_reason,
        explanatoryNote: json.explanatory_note,
        source: 'backend-api',
      };
    }
  } catch {
    // Offline exact fallback
  }
  const structured = generateStructuredKitConfigurations(
    quantityKg,
    allowedSizesKg,
    maxPackages
  );
  return {
    quantityKg,
    allowedSizesKg: Array.from(new Set(allowedSizesKg)).sort((a, b) => a - b),
    maxPackages,
    configurationCount: countPackagingConfigurations(
      quantityKg,
      allowedSizesKg,
      maxPackages
    ).toString(),
    sampleConfigurations: generatePackagingConfigurations(
      quantityKg,
      allowedSizesKg,
      maxPackages,
      24
    ),
    structuredConfigurations: structured.configurations,
    infeasibleReason: structured.infeasibleReason,
    explanatoryNote:
      'Partition theory enumerates valid discrete packaging configurations for the given quantity and package sizes. It does not independently select the optimal humanitarian allocation.',
    source: 'local-exact-engine',
  };
}

export interface AnalyticsOverviewData {
  generated_at: string;
  summary: {
    total_centres: number;
    total_families: number;
    total_vulnerable_members: number;
    total_supply_kg: number;
    total_reserved_kg: number;
    total_demand_kg: number;
    total_allocated_kg: number;
    total_unmet_kg: number;
    latest_fairness_index: number;
    latest_run_code: string | null;
    latest_objective: string | null;
    solver_status: string;
  };
  centre_allocations: Array<{
    centre_id: number;
    centre_code: string;
    centre_name: string;
    region: string;
    affected_families: number;
    vulnerable_members: number;
    demand_kg: number;
    allocated_kg: number;
    unmet_kg: number;
    satisfaction_percent: number;
    status: string;
  }>;
  historical_trends: Array<{
    run_code: string;
    objective: string;
    total_allocated_kg: number;
    fairness_index: number;
    created_at: string;
  }>;
  scenario_comparisons: Array<{
    id: number;
    name: string;
    supply_shock_pct: number;
    demand_surge_pct: number;
    baseline_fairness: number;
    simulated_fairness: number;
  }>;
}

export interface AiConversationItem {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AiChatMessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  model_used?: string | null;
  used_gemini?: boolean;
  tokens_used?: number;
  tools_called?: string[];
  created_at: string;
}

export async function fetchAiConversations(): Promise<AiConversationItem[] | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/conversations`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json()) as AiConversationItem[];
  } catch {
    return null;
  }
}

export async function createAiConversation(title = 'New Humanitarian Session'): Promise<AiConversationItem | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/conversations`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ title }),
    });
    if (!res.ok) return null;
    return (await res.json()) as AiConversationItem;
  } catch {
    return null;
  }
}

export async function deleteAiConversation(convId: number): Promise<boolean> {
  if (!getAuthToken()) return false;
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/conversations/${convId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAiMessages(convId: number): Promise<AiChatMessageItem[] | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/conversations/${convId}/messages`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json()) as AiChatMessageItem[];
  } catch {
    return null;
  }
}

export async function sendAiChatMessage(
  convId: number,
  message: string
): Promise<{ ok: boolean; reply?: AiChatMessageItem; error?: string }> {
  if (!getAuthToken()) return { ok: false, error: 'Not authenticated' };
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/ai/conversations/${convId}/chat`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ message }),
    }, 30000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.detail || `HTTP ${res.status}` };
    return { ok: true, reply: data.assistant_message as AiChatMessageItem };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function explainDecisionWithApi(question: string): Promise<{
  ok: boolean;
  answer?: string;
  usedGemini?: boolean;
  model?: string;
  error?: string;
}> {
  if (!getAuthToken()) {
    return {
      ok: false,
      error: 'Sign in via Operator Login to query the verified Gemini Decision Assistant.',
    };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/ai/explain`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ question }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data.detail || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      answer: data.answer,
      usedGemini: data.used_gemini,
      model: data.model,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Backend unreachable' };
  }
}

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverviewData | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/overview`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json()) as AnalyticsOverviewData;
  } catch {
    return null;
  }
}

export interface SavedAllocationRun {
  id: number;
  run_code: string;
  objective: string;
  total_available_kg: number;
  total_allocated_kg: number;
  fairness_index: number;
  status: string;
  created_at: string;
}

export async function fetchAllocationRunsFromApi(): Promise<SavedAllocationRun[] | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/allocations`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json()) as SavedAllocationRun[];
  } catch {
    return null;
  }
}

export async function createAllocationRunInApi(payload: {
  available_kg: number;
  objective: 'equal' | 'max-min' | 'proportional' | 'jain-index';
  idempotency_key?: string;
}): Promise<{
  ok: boolean;
  run_code?: string;
  fairness_index?: number;
  error?: string;
}> {
  if (!getAuthToken()) {
    return { ok: false, error: 'Not authenticated' };
  }
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/allocations`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.detail || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      run_code: data.run_code,
      fairness_index: data.fairness_index,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export interface MultiCommodityLine {
  centre_id: number;
  centre_code: string;
  centre_name: string;
  resource_id: number;
  sku: string;
  item_name: string;
  category: string;
  allocated_kg: number;
  expiry_window_days: number;
  kcal_provided: number;
  protein_g_provided: number;
  packaging_config_count: string;
  sample_kit_breakdown: Record<string, number>;
  rationale: string;
}

export interface CentreNutritionalOutcome {
  centre_id: number;
  centre_code: string;
  centre_name: string;
  demand_kg: number;
  allocated_kg: number;
  satisfaction_percent: number;
  kcal_provided: number;
  kcal_target: number;
  kcal_coverage_percent: number;
  protein_g_provided: number;
  protein_target_g: number;
  protein_coverage_percent: number;
  rationale: string;
}

export interface MultiCommodityAllocationResult {
  id: number;
  run_code: string;
  solver_status: string;
  used_ortools: boolean;
  enforce_fefo: boolean;
  total_available_kg: number;
  total_allocated_kg: number;
  total_demand_kg: number;
  fairness_index: number;
  category_totals_kg: Record<string, number>;
  warnings: string[];
  explanation_summary: string;
  centre_outcomes: CentreNutritionalOutcome[];
  commodity_lines: MultiCommodityLine[];
  created_at: string;
}

export async function createMultiCommodityAllocationInApi(payload: {
  resource_ids?: number[];
  centre_ids?: number[];
  min_kcal_per_family?: number;
  min_protein_g_per_family?: number;
  enforce_fefo?: boolean;
  idempotency_key?: string;
}): Promise<{ ok: boolean; result?: MultiCommodityAllocationResult; error?: string }> {
  if (!getAuthToken()) {
    return { ok: false, error: 'Not authenticated' };
  }
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/allocations/multicommodity`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.detail || `HTTP ${res.status}` };
    }
    return { ok: true, result: data as MultiCommodityAllocationResult };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export interface PulseCentreStatus {
  centre_id: number;
  centre_code: string;
  centre_name: string;
  daily_demand_kg: number;
  current_stock_kg: number;
  stock_deficit_kg: number;
  transferable_surplus_kg: number;
  satisfaction_ratio: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'STABLE' | 'SURPLUS';
  urgency_score: number;
}

export interface PulseTransfer {
  id: number;
  transfer_code: string;
  source_centre_id: number;
  source_centre_name: string;
  dest_centre_id: number;
  dest_centre_name: string;
  quantity_kg: number;
  status: 'PROPOSED' | 'APPROVED' | 'DISPATCHED' | 'RECEIVED' | 'REJECTED' | 'CANCELLED' | 'FAILED';
  reason: string;
  expected_shortage_reduction_kg: number;
  dispatched_at: string | null;
  received_at: string | null;
  created_at: string;
}

export interface ReliefPulseOverview {
  synced_at: string;
  centres: PulseCentreStatus[];
  total_unmet_demand_kg: number;
  total_transferable_surplus_kg: number;
  transfers: PulseTransfer[];
  recent_events: Array<{
    id: number;
    centre_id: number;
    centre_name: string;
    event_type: string;
    delta_stock_kg: number;
    delta_families: number;
    notes: string;
    created_at: string;
  }>;
}

export async function fetchReliefPulseOverview(): Promise<{
  ok: boolean;
  data?: ReliefPulseOverview;
  error?: string;
}> {
  if (!getAuthToken()) return { ok: false, error: 'Not authenticated' };
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/relief-pulse/overview`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.detail || `HTTP ${res.status}` };
    }
    return { ok: true, data: (await res.json()) as ReliefPulseOverview };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function recordPulseEventInApi(payload: {
  centre_id: number;
  event_type: string;
  delta_stock_kg: number;
  delta_families: number;
  notes: string;
  idempotency_key: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/relief-pulse/events`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.detail || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function optimizeReliefPulseInApi(propose = true): Promise<{
  ok: boolean;
  plan?: {
    recommendations: Array<{
      source_centre_name: string;
      dest_centre_name: string;
      quantity_kg: number;
      reason: string;
    }>;
    warnings: string[];
    expected_shortage_reduction_kg: number;
  };
  error?: string;
}> {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/relief-pulse/optimize?propose=${propose}`, {
      method: 'POST',
      headers: authHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json.detail || `HTTP ${res.status}` };
    return { ok: true, plan: json.plan };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function transitionPulseTransferInApi(
  transferId: number,
  action: 'approve' | 'reject' | 'dispatch' | 'receive' | 'cancel' | 'fail'
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/relief-pulse/transfers/${transferId}/${action}`,
      { method: 'POST', headers: authHeaders() }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.detail || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function downloadAnalyticsReport(
  format: 'markdown' | 'json' | 'csv'
): Promise<{ ok: boolean; content?: string; filename: string; error?: string }> {
  const filename =
    format === 'json'
      ? 'anna-setu-report.json'
      : format === 'csv'
      ? 'anna-setu-report.csv'
      : 'anna-setu-report.md';
  if (!getAuthToken()) {
    return { ok: false, filename, error: 'Authentication required for live DB report.' };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/analytics/report?format=${format}`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      return { ok: false, filename, error: `HTTP ${res.status}` };
    }
    const content = await res.text();
    return { ok: true, content, filename };
  } catch (err) {
    return { ok: false, filename, error: err instanceof Error ? err.message : 'Network error' };
  }
}
