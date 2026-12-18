import type {
  Airline,
  AirlinePayload,
  AuditLog,
  Booking,
  BookingPayload,
  Hotel,
  HotelPayload,
  Client,
  ClientPayload,
  DashboardData,
  Document,
  LoginResponse,
  NabrollInitiatePayload,
  NabrollTransaction,
  NabrollVerifyResult,
  PackageType,
  PackageTypePayload,
  Paginated,
  Payment,
  PaymentPayload,
  PaymentResponse,
  QrResolveResult,
  ReceiptData,
  Reminder,
  ReportData,
  Settings,
  StaffRole,
  User,
} from '@/src/types';
import {
  getStoredApiUrl,
  getStoredToken,
  setStoredApiUrl,
  setStoredToken,
} from '@/src/lib/storage';

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://travel-agency-demo.sft.com.ng/api';

let apiBaseUrl = DEFAULT_API_URL;
let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  payload?: any;

  constructor(message: string, status = 0, errors?: Record<string, string[]>, payload?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }

  firstError(): string | null {
    if (!this.errors) return null;
    const first = Object.values(this.errors)[0];
    return first?.[0] ?? null;
  }
}

export function normalizeBaseUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, '');
  if (!url) return DEFAULT_API_URL;
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  url = url.replace(/\/api$/i, '');
  return `${url}/api`;
}

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function setApiToken(token: string | null): void {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function initApiBaseUrl(): Promise<string> {
  const saved = await getStoredApiUrl();
  if (saved) apiBaseUrl = normalizeBaseUrl(saved);
  return apiBaseUrl;
}

export async function configureApiBaseUrl(value: string): Promise<string> {
  apiBaseUrl = normalizeBaseUrl(value);
  await setStoredApiUrl(apiBaseUrl);
  return apiBaseUrl;
}

function buildQuery(params?: Record<string, any>): string {
  if (!params) return '';
  const pairs = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return pairs.length ? `?${pairs.join('&')}` : '';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: any;
  signal?: AbortSignal;
  formData?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let body: any = options.body;
  if (options.body !== undefined && !options.formData) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: options.signal,
    });
  } catch (error: any) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(
      'Could not reach the Steadfast Tech server. Check the API URL and your connection.',
      0,
    );
  }

  const text = await response.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      unauthorizedHandler?.();
    }
    throw new ApiError(
      payload?.message ?? `Request failed (${response.status}).`,
      response.status,
      payload?.errors,
      payload,
    );
  }

  return payload as T;
}

export interface ClientListParams {
  search?: string;
  status?: string;
  package_id?: number;
  page?: number;
}

export interface BookingListParams {
  search?: string;
  status?: string;
  package_id?: number;
  client_id?: number;
  page?: number;
}

export interface PaymentListParams {
  booking_id?: number;
  type?: string;
  method?: string;
  from?: string;
  to?: string;
  page?: number;
}

export interface ReminderListParams {
  status?: string;
  channel?: string;
  page?: number;
}

export interface AuditLogParams {
  action?: string;
  user_id?: number;
  from?: string;
  to?: string;
  page?: number;
}

export interface UploadFile {
  uri: string;
  name: string;
  mimeType?: string;
  file?: unknown;
}

export const api = {
  async login(email: string, password: string, deviceName = 'Steadfast Tech Mobile'): Promise<LoginResponse> {
    const response = await request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password, device_name: deviceName },
    });
    authToken = response.token;
    await setStoredToken(response.token);
    return response;
  },

  async me(): Promise<User> {
    const response = await request<{ data: User }>('/auth/me');
    return response.data;
  },

  async restoreSession(): Promise<User | null> {
    const token = await getStoredToken();
    if (!token) return null;
    authToken = token;
    try {
      return await api.me();
    } catch {
      authToken = null;
      await setStoredToken(null);
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      // The local session is cleared even when the server is unreachable.
    }
    authToken = null;
    await setStoredToken(null);
  },

  async changePassword(currentPassword: string, password: string, passwordConfirmation: string) {
    return request<{ message: string }>('/auth/password', {
      method: 'POST',
      body: {
        current_password: currentPassword,
        password,
        password_confirmation: passwordConfirmation,
      },
    });
  },

  async dashboard(): Promise<DashboardData> {
    const response = await request<{ data: DashboardData }>('/dashboard');
    return response.data;
  },

packageTypes: {
    async list(): Promise<PackageType[]> {
      const response = await request<{ data: PackageType[] }>('/package-types');
      return response.data;
    },
    async get(id: number): Promise<PackageType> {
      const response = await request<{ data: PackageType }>(`/package-types/${id}`);
      return response.data;
    },
    async create(payload: PackageTypePayload): Promise<PackageType> {
      const response = await request<{ data: PackageType }>('/package-types', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(id: number, payload: Partial<PackageTypePayload>): Promise<PackageType> {
      const response = await request<{ data: PackageType }>(`/package-types/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async remove(id: number): Promise<void> {
      await request(`/package-types/${id}`, { method: 'DELETE' });
    },
  },

  hotels: {
    async list(): Promise<Hotel[]> {
      const response = await request<{ data: Hotel[] }>('/hotels');
      return response.data;
    },
    async create(payload: HotelPayload): Promise<Hotel> {
      const response = await request<{ data: Hotel }>('/hotels', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(id: number, payload: Partial<HotelPayload>): Promise<Hotel> {
      const response = await request<{ data: Hotel }>(`/hotels/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async remove(id: number): Promise<void> {
      await request(`/hotels/${id}`, { method: 'DELETE' });
    },
  },

  airlines: {
    async list(): Promise<Airline[]> {
      const response = await request<{ data: Airline[] }>('/airlines');
      return response.data;
    },
    async create(payload: AirlinePayload): Promise<Airline> {
      const response = await request<{ data: Airline }>('/airlines', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(id: number, payload: Partial<AirlinePayload>): Promise<Airline> {
      const response = await request<{ data: Airline }>(`/airlines/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async remove(id: number): Promise<void> {
      await request(`/airlines/${id}`, { method: 'DELETE' });
    },
  },

  clients: {
    async list(params: ClientListParams = {}): Promise<Paginated<Client>> {
      return request<Paginated<Client>>(`/clients${buildQuery(params)}`);
    },
    async checkId(idNumber: string): Promise<{
      exists: boolean;
      client: Pick<Client, 'id' | 'name' | 'phone' | 'id_type' | 'id_number'> | null;
    }> {
      const response = await request<{
        data: {
          exists: boolean;
          client: Pick<Client, 'id' | 'name' | 'phone' | 'id_type' | 'id_number'> | null;
        };
      }>(`/clients/check-id${buildQuery({ id_number: idNumber })}`);
      return response.data;
    },
    async get(id: number): Promise<Client> {
      const response = await request<{ data: Client }>(`/clients/${id}`);
      return response.data;
    },
    async create(payload: ClientPayload): Promise<Client> {
      const response = await request<{ data: Client }>('/clients', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(id: number, payload: Partial<ClientPayload>): Promise<Client> {
      const response = await request<{ data: Client }>(`/clients/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async remove(id: number): Promise<void> {
      await request(`/clients/${id}`, { method: 'DELETE' });
    },
  },

  qr: {
    async resolve(payload: string): Promise<QrResolveResult> {
      return request<QrResolveResult>('/qr/resolve', {
        method: 'POST',
        body: { payload },
      });
    },
  },

  bookings: {
    async list(params: BookingListParams = {}): Promise<Paginated<Booking>> {
      return request<Paginated<Booking>>(`/bookings${buildQuery(params)}`);
    },
    async get(id: number): Promise<Booking> {
      const response = await request<{ data: Booking }>(`/bookings/${id}`);
      return response.data;
    },
    async create(payload: BookingPayload): Promise<Booking> {
      const response = await request<{ data: Booking }>('/bookings', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(id: number, payload: Partial<BookingPayload>): Promise<Booking> {
      const response = await request<{ data: Booking }>(`/bookings/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async pay(id: number, payload: PaymentPayload): Promise<PaymentResponse> {
      return request<PaymentResponse>(`/bookings/${id}/payments`, {
        method: 'POST',
        body: payload,
      });
    },
    async refund(
      id: number,
      payload: { amount: number; method: string; reference?: string | null; reason: string },
    ): Promise<{ data: Payment; booking: Booking }> {
      return request<{ data: Payment; booking: Booking }>(`/bookings/${id}/refund`, {
        method: 'POST',
        body: payload,
      });
    },
    async cancel(
      id: number,
      payload: {
        reason: string;
        refund_amount?: number;
        method?: string;
        reference?: string | null;
      },
    ): Promise<Booking> {
      const response = await request<{ data: Booking }>(`/bookings/${id}/cancel`, {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async updateTravel(
      id: number,
      payload: {
        visa_status?: string;
        flight_status?: string;
        hotel_status?: string;
        note?: string | null;
      },
    ): Promise<Booking> {
      const response = await request<{ data: Booking }>(`/bookings/${id}/travel`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async createReminder(
      id: number,
      payload: { channel: 'sms' | 'whatsapp'; message?: string | null },
    ): Promise<Reminder> {
      const response = await request<{ data: Reminder }>(`/bookings/${id}/reminders`, {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
  },

nabroll: {
    async initiate(bookingId: number, payload: NabrollInitiatePayload): Promise<NabrollTransaction> {
      const response = await request<{ data: NabrollTransaction }>(
        `/bookings/${bookingId}/payments/nabroll`,
        { method: 'POST', body: payload },
      );
      return response.data;
    },
    async verify(transactionRef: string): Promise<NabrollVerifyResult> {
      return request<NabrollVerifyResult>('/payments/nabroll/verify', {
        method: 'POST',
        body: { transaction_ref: transactionRef },
      });
    },
  },

  payments: {
    async list(params: PaymentListParams = {}): Promise<Paginated<Payment>> {
      return request<Paginated<Payment>>(`/payments${buildQuery(params)}`);
    },
    async receipt(id: number): Promise<ReceiptData> {
      const response = await request<{ data: ReceiptData }>(`/payments/${id}/receipt`);
      return response.data;
    },
  },

  documents: {
    async upload(
      clientId: number,
      file: UploadFile,
      type: 'passport' | 'photo' | 'other',
      bookingId?: number,
    ): Promise<Document> {
      const form = new FormData();
      if (file.file) {
        form.append('file', file.file as Blob, file.name);
      } else {
        form.append('file', {
          uri: file.uri,
          name: file.name,
          type: file.mimeType ?? 'application/octet-stream',
        } as any);
      }
      form.append('type', type);
      if (bookingId) form.append('booking_id', String(bookingId));

      const response = await request<{ data: Document }>(`/clients/${clientId}/documents`, {
        method: 'POST',
        body: form,
        formData: true,
      });
      return response.data;
    },
    async remove(id: number): Promise<void> {
      await request(`/documents/${id}`, { method: 'DELETE' });
    },
  },

  reminders: {
    async list(params: ReminderListParams = {}): Promise<Paginated<Reminder>> {
      return request<Paginated<Reminder>>(`/reminders${buildQuery(params)}`);
    },
    async update(id: number, status: 'sent' | 'failed'): Promise<Reminder> {
      const response = await request<{ data: Reminder }>(`/reminders/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      return response.data;
    },
  },

  async reports(params: { from?: string; to?: string } = {}): Promise<ReportData> {
    const response = await request<{ data: ReportData }>(`/reports${buildQuery(params)}`);
    return response.data;
  },

  async auditLogs(params: AuditLogParams = {}): Promise<Paginated<AuditLog>> {
    return request<Paginated<AuditLog>>(`/audit-logs${buildQuery(params)}`);
  },

  staff: {
    async list(): Promise<User[]> {
      const response = await request<{ data: User[] }>('/staff');
      return response.data;
    },
    async create(payload: {
      name: string;
      email: string;
      phone?: string | null;
      role: StaffRole;
      password: string;
    }): Promise<User> {
      const response = await request<{ data: User }>('/staff', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async update(
      id: number,
      payload: { name?: string; phone?: string | null; role?: StaffRole; is_active?: boolean },
    ): Promise<User> {
      const response = await request<{ data: User }>(`/staff/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
  },

  settings: {
    async get(): Promise<Settings> {
      const response = await request<{ data: Settings }>('/settings');
      return response.data;
    },
    async update(payload: Partial<Settings>): Promise<Settings> {
      const response = await request<{ data: Settings }>('/settings', {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
  },
};
