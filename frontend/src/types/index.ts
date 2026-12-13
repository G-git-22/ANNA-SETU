export type CentreStatus = 'active' | 'critical' | 'standby';

export interface ReliefCentre {
  id: string;
  code: string;
  name: string;
  region: string;
  affectedFamilies: number;
  priorityWeight: number;
  allocatedKg: number;
  demandKg: number;
  status: CentreStatus;
  coordinator: string;
}

export interface FamilyDemand {
  id: string;
  centreCode: string;
  centreName: string;
  wardOrCommunity: string;
  totalFamilies: number;
  vulnerableMembers: number;
  dailyRationKg: number;
  urgencyLevel: 'high' | 'medium' | 'standard';
  lastVerified: string;
}

export interface ResourceItem {
  id: string;
  sku: string;
  name: string;
  category: 'Grains' | 'Pulses' | 'Oils' | 'Emergency Kits' | 'Infant Nutrition';
  availableKg: number;
  reservedKg: number;
  warehouse: string;
  expiryWindowDays: number;
  kcalPerKg?: number;
  proteinGPerKg?: number;
  packageSizesCsv?: string;
  isPerishable?: boolean;
}

export interface AllocationActivity {
  id: string;
  timestamp: string;
  centreName: string;
  unitsKg: number;
  fairnessScore: number;
  method: string;
  status: 'dispatched' | 'verified' | 'pending';
}

export interface CongruenceCheck {
  modulus: number;
  offset: number;
  appliesToN: boolean;
  divisible: boolean;
  expression: string;
}

export interface PartitionComputation {
  n: number;
  exactPN: string | null;
  exactFeasible: boolean;
  hardyRamanujanApprox: number | null;
  hardyRamanujanScientific: string;
  hardyRamanujanLog10: number;
  overflowedIeee754: boolean;
  relativeErrorPercent: number | null;
  asymptoticNote: string;
  congruences: CongruenceCheck[];
  samplePartitions: number[][];
  lengthDistribution: Array<{ parts: number; count: number }>;
  source: 'backend-api' | 'local-exact-engine';
}

export interface BoundedPartitionResult {
  n: number;
  maxParts: number | null;
  maxPartSize: number | null;
  count: string;
  source: 'backend-api' | 'local-exact-engine';
}

export interface StructuredKitConfig {
  id: string;
  packageCounts: Record<string, number>;
  totalWeightKg: number;
  packageCount: number;
  remainingKg: number;
  feasible: boolean;
  feasibilityNote: string;
}

export interface PackagingConfigResult {
  quantityKg: number;
  allowedSizesKg: number[];
  maxPackages: number | null;
  configurationCount: string;
  sampleConfigurations: number[][];
  structuredConfigurations: StructuredKitConfig[];
  infeasibleReason?: string | null;
  explanatoryNote: string;
  source: 'backend-api' | 'local-exact-engine';
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface AllocationRunItem {
  centreId: string;
  centreName: string;
  families: number;
  priorityWeight: number;
  demandKg: number;
  allocatedKg: number;
  satisfactionPercent: number;
}

export interface AppSettings {
  organizationName: string;
  defaultRationPerFamilyKg: number;
  fairnessObjective: 'max-min' | 'jain-index' | 'proportional';
  apiBaseUrl: string;
  autoRefreshHealth: boolean;
}
