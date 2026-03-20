const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function getAssetUrl(path?: string | null): string | null {
  if (!path) {
    return null;
  }

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  address?: string;
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN';
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface Vehicle {
  id: number;
  userId: number;
  vehicleNumber: string;
  manufacturer: string;
  model: string;
  year: number;
  vehicleType: string;
  user?: User;
  createdAt: string;
  updatedAt: string;
}

export interface Policy {
  id: number;
  policyNumber: string;
  userId: number;
  vehicleId: number;
  premiumAmount: number;
  coverageAmount: number;
  idvAmount: number;
  noClaimBonusPercent: number;
  registrationZone: 'A' | 'B' | 'C';
  addOnsJson?: string;
  deductibleAmount: number;
  policyTenureYears: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  vehicle?: Vehicle;
  user?: User;
}

export type PolicyAddOn =
  | 'ZERO_DEP'
  | 'ENGINE_PROTECT'
  | 'ROAD_ASSIST'
  | 'CONSUMABLES'
  | 'KEY_REPLACEMENT'
  | 'RETURN_TO_INVOICE';

export interface PolicyQuoteRequest {
  vehicleId: number;
  idv?: number;
  registrationZone?: 'A' | 'B' | 'C';
  noClaimBonusPercent?: number;
  addOns?: PolicyAddOn[];
  deductible?: number;
  policyTenureYears?: number;
  driverAge?: number;
}

export interface PolicyQuoteResponse {
  vehicleId: number;
  premiumAmount: number;
  coverageAmount: number;
  factors: {
    market: string;
    currency: string;
    segment: 'PRIVATE_CAR' | 'TWO_WHEELER' | 'COMMERCIAL';
    idv: number;
    estimatedIdv: number;
    baseOdRate: number;
    ageFactor: number;
    zoneFactor: number;
    vehicleTypeFactor: number;
    driverAgeFactor: number;
    ncbPercent: number;
    ncbAppliedPercent: number;
    deductibleAmount: number;
    tenureYears: number;
    registrationZone: 'A' | 'B' | 'C';
    addOns: PolicyAddOn[];
  };
  breakdown: {
    ownDamageBase: number;
    ownDamageAfterLoadings: number;
    noClaimBonusDiscount: number;
    deductibleDiscount: number;
    ownDamageNet: number;
    thirdPartyPremium: number;
    personalAccidentCover: number;
    addOnsPremium: number;
    longTermDiscount: number;
    taxablePremium: number;
    gst: number;
  };
}

export interface AIReport {
  id: number;
  claimId: number;
  damageType: string;
  severity: 'MINOR' | 'MODERATE' | 'SEVERE';
  estimatedRepairCost: number;
  confidenceScore: number;
  modelUsed: string;
  rawResultJson: string;
  analyzedAt: string;
}

export interface FraudAssessment {
  id: number;
  claimId: number;
  riskScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  triggeredRulesJson: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIJob {
  id: number;
  claimId: number;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  attempts: number;
  maxAttempts: number;
  runAt: string;
  lockedAt?: string | null;
  finishedAt?: string | null;
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimFile {
  id: number;
  claimId: number;
  fileType: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  storagePath: string;
  publicUrl?: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number;
  createdAt: string;
}

export interface Claim {
  id: number;
  claimNumber: string;
  userId: number;
  vehicleId: number;
  policyId: number;
  accidentAt: string;
  accidentLocation: string;
  description: string;
  status:
    | 'CREATED'
    | 'AI_PROCESSING'
    | 'AI_COMPLETED'
    | 'AI_FAILED'
    | 'STAFF_REVIEW'
    | 'APPROVED'
    | 'BANK_DETAILS_PENDING'
    | 'BANK_DETAILS_SUBMITTED'
    | 'REJECTED'
    | 'COMPLETED';
  aiEstimatedAmount?: number;
  finalAmount?: number;
  staffDecisionNote?: string;
  bankAccountHolder?: string;
  bankName?: string;
  bankIfscCode?: string;
  bankAccountNumberMasked?: string;
  bankDetailsSubmittedAt?: string;
  createdAt: string;
  updatedAt: string;
  vehicle?: Vehicle;
  policy?: Policy;
  user?: User;
  aiReport?: AIReport;
  fraudAssessment?: FraudAssessment;
  files?: ClaimFile[];
}

export interface Notification {
  id: number;
  userId: number;
  channel: 'IN_APP' | 'EMAIL' | 'SMS';
  eventType: string;
  message: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  isRead: boolean;
  sentAt?: string;
  createdAt: string;
}

export interface AdminMetrics {
  totalUsers: number;
  totalPolicies: number;
  activePolicies: number;
  totalClaims: number;
  aiCompletedClaims: number;
  pendingReviewClaims: number;
  approvedClaims: number;
  rejectedClaims: number;
  completedClaims: number;
  averageSettlement: number;
  highRiskClaims: number;
}

export interface AdminPolicyRatingConfig {
  id: number;
  market: string;
  currency: string;
  version: number;
  isActive: boolean;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface LoginResponse {
  user: User;
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
}

interface RegisterData {
  name: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
}

class ApiClient {
  private readonly authTokenKey = 'auth_token';
  private readonly refreshTokenKey = 'refresh_token';

  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.authTokenKey);
  }

  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.refreshTokenKey);
  }

  private setSessionTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(this.authTokenKey, accessToken);
    localStorage.setItem(this.refreshTokenKey, refreshToken);
  }

  setToken(token: string): void {
    localStorage.setItem(this.authTokenKey, token);
  }

  clearToken(): void {
    localStorage.removeItem(this.authTokenKey);
    localStorage.removeItem(this.refreshTokenKey);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    allowRetry = true,
  ): Promise<T> {
    const token = this.getToken();
    const bodyIsFormData = options.body instanceof FormData;
    const method = (options.method ?? 'GET').toUpperCase();

    const headers: Record<string, string> = {
      ...((options.headers as Record<string, string>) || {}),
    };

    if (!bodyIsFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      method,
      headers,
      cache: options.cache ?? (method === 'GET' ? 'no-store' : undefined),
    });

    if (response.status === 401 && allowRetry && this.canUseRefreshFlow(endpoint)) {
      const refreshed = await this.tryRefreshAccessToken();
      if (refreshed) {
        return this.request<T>(endpoint, options, false);
      }
    }

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: `Request failed (${response.status})` }));
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const data = await this.request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setSessionTokens(data.access_token, data.refresh_token);
    return data;
  }

  async register(userData: RegisterData): Promise<LoginResponse> {
    const data = await this.request<LoginResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    this.setSessionTokens(data.access_token, data.refresh_token);
    return data;
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      try {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // Ignore logout network errors and clear local session regardless.
      }
    }

    this.clearToken();
  }

  private async tryRefreshAccessToken(): Promise<boolean> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.clearToken();
      return false;
    }

    try {
      const response = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        this.clearToken();
        return false;
      }

      const data = (await response.json()) as LoginResponse;
      if (!data.access_token || !data.refresh_token) {
        this.clearToken();
        return false;
      }

      this.setSessionTokens(data.access_token, data.refresh_token);
      return true;
    } catch {
      this.clearToken();
      return false;
    }
  }

  private canUseRefreshFlow(endpoint: string): boolean {
    return ![
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/refresh',
      '/api/auth/logout',
    ].some((path) => endpoint.startsWith(path));
  }

  async getMe(): Promise<User> {
    return this.request<User>('/api/auth/me');
  }

  async getUsers(): Promise<User[]> {
    return this.request<User[]>('/api/users');
  }

  async getUser(id: number): Promise<User> {
    return this.request<User>(`/api/users/${id}`);
  }

  async updateMe(payload: {
    name?: string;
    phone?: string;
    address?: string;
  }): Promise<User> {
    return this.request<User>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getVehicles(): Promise<Vehicle[]> {
    return this.request<Vehicle[]>('/api/vehicles');
  }

  async createVehicle(payload: {
    userId?: number;
    vehicleNumber: string;
    manufacturer: string;
    model: string;
    year: number;
    vehicleType: string;
  }): Promise<Vehicle> {
    return this.request<Vehicle>('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateVehicle(
    id: number,
    payload: Partial<{
      vehicleNumber: string;
      manufacturer: string;
      model: string;
      year: number;
      vehicleType: string;
    }>,
  ): Promise<Vehicle> {
    return this.request<Vehicle>(`/api/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getPolicyQuote(payload: PolicyQuoteRequest): Promise<PolicyQuoteResponse> {
    return this.request('/api/policies/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async createPolicy(payload: {
    vehicleId: number;
    idv?: number;
    registrationZone?: 'A' | 'B' | 'C';
    noClaimBonusPercent?: number;
    addOns?: PolicyAddOn[];
    deductible?: number;
    policyTenureYears?: number;
    driverAge?: number;
    startDate?: string;
  }): Promise<Policy> {
    return this.request<Policy>('/api/policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPolicies(): Promise<Policy[]> {
    return this.request<Policy[]>('/api/policies');
  }

  async getPolicy(id: number): Promise<Policy> {
    return this.request<Policy>(`/api/policies/${id}`);
  }

  async createClaim(payload: {
    vehicleId?: number;
    policyId?: number;
    registrationNumber?: string;
    accidentAt: string;
    accidentLocation: string;
    description: string;
  }): Promise<Claim> {
    return this.request<Claim>('/api/claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async uploadClaimFiles(
    claimId: number,
    files: File[],
    autoAnalyze = true,
  ): Promise<{
    claim: Claim;
    files: ClaimFile[];
    aiReport?: AIReport;
    aiJob?: AIJob;
    fraudAssessment?: FraudAssessment;
  }> {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));

    return this.request(`/api/claims/${claimId}/files?autoAnalyze=${autoAnalyze}`, {
      method: 'POST',
      body: formData,
    });
  }

  async getClaims(): Promise<Claim[]> {
    return this.request<Claim[]>('/api/claims');
  }

  async getClaim(id: number): Promise<Claim> {
    return this.request<Claim>(`/api/claims/${id}`);
  }

  async getReviewQueue(): Promise<Claim[]> {
    return this.request<Claim[]>('/api/claims/review-queue');
  }

  async runAiAnalysis(claimId: number): Promise<AIJob> {
    return this.request<AIJob>(`/api/claims/${claimId}/ai-analyze`, {
      method: 'POST',
    });
  }

  async getAiJobStatus(claimId: number): Promise<AIJob | null> {
    return this.request<AIJob | null>(`/api/claims/${claimId}/ai-job`);
  }

  async submitClaimDecision(
    claimId: number,
    decision: 'APPROVED' | 'REJECTED',
    note?: string,
  ): Promise<Claim> {
    return this.request<Claim>(`/api/claims/${claimId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    });
  }

  async settleClaim(claimId: number): Promise<Claim> {
    return this.request<Claim>(`/api/claims/${claimId}/settle`, {
      method: 'POST',
    });
  }

  async submitClaimBankDetails(
    claimId: number,
    payload: {
      accountHolderName: string;
      bankName: string;
      ifscCode: string;
      accountNumber: string;
    },
  ): Promise<Claim> {
    return this.request<Claim>(`/api/claims/${claimId}/bank-details`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getNotifications(): Promise<Notification[]> {
    return this.request<Notification[]>('/api/notifications');
  }

  async markNotificationRead(id: number): Promise<Notification> {
    return this.request<Notification>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    });
  }

  async getAdminMetrics(): Promise<AdminMetrics> {
    return this.request<AdminMetrics>('/api/admin/metrics');
  }

  async getAdminUsers(): Promise<User[]> {
    return this.request<User[]>('/api/admin/users');
  }

  async createAdminUser(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    address?: string;
    role?: User['role'];
  }): Promise<User> {
    return this.request<User>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getAdminPolicies(): Promise<Policy[]> {
    return this.request<Policy[]>('/api/admin/policies');
  }

  async getAdminClaims(): Promise<Claim[]> {
    return this.request<Claim[]>('/api/admin/claims');
  }

  async getAdminAIReports(): Promise<AIReport[]> {
    return this.request<AIReport[]>('/api/admin/ai-reports');
  }

  async getAdminFraudAssessments(): Promise<FraudAssessment[]> {
    return this.request<FraudAssessment[]>('/api/admin/fraud-assessments');
  }

  async getAdminRatingConfig(): Promise<AdminPolicyRatingConfig> {
    return this.request<AdminPolicyRatingConfig>('/api/admin/rating-config');
  }

  async updateAdminRatingConfig(payload: {
    market?: string;
    currency?: string;
    config?: Record<string, unknown>;
  }): Promise<AdminPolicyRatingConfig> {
    return this.request<AdminPolicyRatingConfig>('/api/admin/rating-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
}

export const api = new ApiClient();
