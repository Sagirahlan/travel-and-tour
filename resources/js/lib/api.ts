import type {
    AgencySettings,
    Airline,
    AirlinePayload,
    AuditLog,
    Booking,
    BookingPayload,
    Client,
    ClientDocument,
    ClientPayload,
    DashboardData,
    Hotel,
    HotelPayload,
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
    StaffMember,
    StaffRole,
} from '@/types/steadfasttech';

export class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;
    payload?: unknown;

    constructor(
        message: string,
        status = 0,
        errors?: Record<string, string[]>,
        payload?: unknown,
    ) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
        this.payload = payload;
    }

    firstError(): string | null {
        if (!this.errors) {
            return null;
        }
        const first = Object.values(this.errors)[0];
        return first?.[0] ?? null;
    }
}

function getCookie(name: string): string | null {
    if (typeof document === 'undefined') {
        return null;
    }
    const prefix = `${name}=`;
    const match = document.cookie
        .split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith(prefix));
    return match ? decodeURIComponent(match.slice(prefix.length)) : null;
}

function buildQuery(
    params?: Record<string, string | number | boolean | undefined | null>,
): string {
    if (!params) {
        return '';
    }
    const pairs = Object.entries(params)
        .filter(
            ([, value]) =>
                value !== undefined && value !== null && value !== '',
        )
        .map(
            ([key, value]) =>
                `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
        );
    return pairs.length ? `?${pairs.join('&')}` : '';
}

interface RequestOptions {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    formData?: boolean;
}

async function ensureCsrfCookie(): Promise<void> {
    if (!getCookie('XSRF-TOKEN')) {
        await fetch('/sanctum/csrf-cookie', { credentials: 'include' });
    }
}

async function request<T>(
    path: string,
    options: RequestOptions = {},
): Promise<T> {
    const method = options.method ?? 'GET';
    if (method !== 'GET') {
        await ensureCsrfCookie();
    }

    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };

    const xsrf = getCookie('XSRF-TOKEN');
    if (xsrf) {
        headers['X-XSRF-TOKEN'] = xsrf;
    }

    let body: BodyInit | undefined;
    if (options.body !== undefined) {
        if (options.formData) {
            body = options.body as FormData;
        } else {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(options.body);
        }
    }

    const response = await fetch(`/api${path}`, {
        method,
        headers,
        body,
        credentials: 'include',
    });

    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    if (text) {
        try {
            payload = JSON.parse(text) as Record<string, unknown>;
        } catch {
            payload = { message: text };
        }
    }

    if (!response.ok) {
        throw new ApiError(
            (payload?.message as string) ??
                `Request failed (${response.status}).`,
            response.status,
            payload?.errors as Record<string, string[]> | undefined,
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

export const api = {
    async dashboard(): Promise<DashboardData> {
        const res = await request<{ data: DashboardData }>('/dashboard');
        return res.data;
    },

    packageTypes: {
        async list(country?: string): Promise<PackageType[]> {
            const res = await request<{ data: PackageType[] }>(
                `/package-types${buildQuery({ country })}`,
            );
            return res.data;
        },
        async get(id: number): Promise<PackageType> {
            const res = await request<{ data: PackageType }>(
                `/package-types/${id}`,
            );
            return res.data;
        },
        async create(payload: PackageTypePayload): Promise<PackageType> {
            const res = await request<{ data: PackageType }>('/package-types', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: Partial<PackageTypePayload>,
        ): Promise<PackageType> {
            const res = await request<{ data: PackageType }>(
                `/package-types/${id}`,
                { method: 'PATCH', body: payload },
            );
            return res.data;
        },
        async remove(id: number): Promise<void> {
            await request(`/package-types/${id}`, { method: 'DELETE' });
        },
    },

    hotels: {
        async list(): Promise<Hotel[]> {
            const res = await request<{ data: Hotel[] }>('/hotels');
            return res.data;
        },
        async create(payload: HotelPayload): Promise<Hotel> {
            const res = await request<{ data: Hotel }>('/hotels', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: Partial<HotelPayload>,
        ): Promise<Hotel> {
            const res = await request<{ data: Hotel }>(`/hotels/${id}`, {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
        },
        async remove(id: number): Promise<void> {
            await request(`/hotels/${id}`, { method: 'DELETE' });
        },
    },

    airlines: {
        async list(): Promise<Airline[]> {
            const res = await request<{ data: Airline[] }>('/airlines');
            return res.data;
        },
        async create(payload: AirlinePayload): Promise<Airline> {
            const res = await request<{ data: Airline }>('/airlines', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: Partial<AirlinePayload>,
        ): Promise<Airline> {
            const res = await request<{ data: Airline }>(`/airlines/${id}`, {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
        },
        async remove(id: number): Promise<void> {
            await request(`/airlines/${id}`, { method: 'DELETE' });
        },
    },

    clients: {
        async list(params: ClientListParams = {}): Promise<Paginated<Client>> {
            return request<Paginated<Client>>(
                `/clients${buildQuery(params as Record<string, string | number | undefined>)}`,
            );
        },
        async checkId(idNumber: string): Promise<{
            exists: boolean;
            client: {
                id: number;
                name: string;
                phone: string;
                nin: string | null;
                id_type: string;
                id_number: string;
            } | null;
        }> {
            const res = await request<{
                data: {
                    exists: boolean;
                    client: {
                        id: number;
                        name: string;
                        phone: string;
                        nin: string | null;
                        id_type: string;
                        id_number: string;
                    } | null;
                };
            }>(`/clients/check-id${buildQuery({ id_number: idNumber })}`);
            return res.data;
        },
        async get(id: number): Promise<Client> {
            const res = await request<{ data: Client }>(`/clients/${id}`);
            return res.data;
        },
        async create(payload: ClientPayload): Promise<Client> {
            const res = await request<{ data: Client }>('/clients', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: Partial<ClientPayload>,
        ): Promise<Client> {
            const res = await request<{ data: Client }>(`/clients/${id}`, {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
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
        async list(
            params: BookingListParams = {},
        ): Promise<Paginated<Booking>> {
            return request<Paginated<Booking>>(
                `/bookings${buildQuery(params as Record<string, string | number | undefined>)}`,
            );
        },
        async get(id: number): Promise<Booking> {
            const res = await request<{ data: Booking }>(`/bookings/${id}`);
            return res.data;
        },
        async create(payload: BookingPayload): Promise<Booking> {
            const res = await request<{ data: Booking }>('/bookings', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: Partial<BookingPayload>,
        ): Promise<Booking> {
            const res = await request<{ data: Booking }>(`/bookings/${id}`, {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
        },
        async pay(
            id: number,
            payload: PaymentPayload,
        ): Promise<PaymentResponse> {
            return request<PaymentResponse>(`/bookings/${id}/payments`, {
                method: 'POST',
                body: payload,
            });
        },
        async refund(
            id: number,
            payload: {
                amount: number;
                method: string;
                reference?: string | null;
                reason: string;
            },
        ): Promise<{ data: Payment; booking: Booking }> {
            return request<{ data: Payment; booking: Booking }>(
                `/bookings/${id}/refund`,
                { method: 'POST', body: payload },
            );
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
            const res = await request<{ data: Booking }>(
                `/bookings/${id}/cancel`,
                { method: 'POST', body: payload },
            );
            return res.data;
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
            const res = await request<{ data: Booking }>(
                `/bookings/${id}/travel`,
                { method: 'PATCH', body: payload },
            );
            return res.data;
        },
        async createReminder(
            id: number,
            payload: { channel: 'sms' | 'whatsapp'; message?: string | null },
        ): Promise<Reminder> {
            const res = await request<{ data: Reminder }>(
                `/bookings/${id}/reminders`,
                { method: 'POST', body: payload },
            );
            return res.data;
        },
    },

    nabroll: {
        async initiate(
            bookingId: number,
            payload: NabrollInitiatePayload,
        ): Promise<NabrollTransaction> {
            const res = await request<{ data: NabrollTransaction }>(
                `/bookings/${bookingId}/payments/nabroll`,
                { method: 'POST', body: payload },
            );
            return res.data;
        },
        async verify(transactionRef: string): Promise<NabrollVerifyResult> {
            const res = await request<{ data: NabrollVerifyResult }>(
                '/payments/nabroll/verify',
                { method: 'POST', body: { transaction_ref: transactionRef } },
            );
            return res.data;
        },
    },

    payments: {
        async list(
            params: PaymentListParams = {},
        ): Promise<Paginated<Payment>> {
            return request<Paginated<Payment>>(
                `/payments${buildQuery(params as Record<string, string | number | undefined>)}`,
            );
        },
        async receipt(id: number): Promise<ReceiptData> {
            const res = await request<{ data: ReceiptData }>(
                `/payments/${id}/receipt`,
            );
            return res.data;
        },
    },

    documents: {
        async upload(
            clientId: number,
            file: File,
            type: 'passport' | 'photo' | 'other',
            bookingId?: number,
        ): Promise<ClientDocument> {
            const form = new FormData();
            form.append('file', file, file.name);
            form.append('type', type);
            if (bookingId) {
                form.append('booking_id', String(bookingId));
            }
            const res = await request<{ data: ClientDocument }>(
                `/clients/${clientId}/documents`,
                { method: 'POST', body: form, formData: true },
            );
            return res.data;
        },
        async remove(id: number): Promise<void> {
            await request(`/documents/${id}`, { method: 'DELETE' });
        },
    },

    reminders: {
        async list(
            params: ReminderListParams = {},
        ): Promise<Paginated<Reminder>> {
            return request<Paginated<Reminder>>(
                `/reminders${buildQuery(params as Record<string, string | number | undefined>)}`,
            );
        },
        async update(id: number, status: 'sent' | 'failed'): Promise<Reminder> {
            const res = await request<{ data: Reminder }>(`/reminders/${id}`, {
                method: 'PATCH',
                body: { status },
            });
            return res.data;
        },
    },

    async reports(
        params: { from?: string; to?: string } = {},
    ): Promise<ReportData> {
        const res = await request<{ data: ReportData }>(
            `/reports${buildQuery(params)}`,
        );
        return res.data;
    },

    async auditLogs(params: AuditLogParams = {}): Promise<Paginated<AuditLog>> {
        return request<Paginated<AuditLog>>(
            `/audit-logs${buildQuery(params as Record<string, string | number | undefined>)}`,
        );
    },

    staff: {
        async list(): Promise<StaffMember[]> {
            const res = await request<{ data: StaffMember[] }>('/staff');
            return res.data;
        },
        async create(payload: {
            name: string;
            email: string;
            phone?: string | null;
            role: StaffRole;
            password: string;
        }): Promise<StaffMember> {
            const res = await request<{ data: StaffMember }>('/staff', {
                method: 'POST',
                body: payload,
            });
            return res.data;
        },
        async update(
            id: number,
            payload: {
                name?: string;
                phone?: string | null;
                role?: StaffRole;
                is_active?: boolean;
            },
        ): Promise<StaffMember> {
            const res = await request<{ data: StaffMember }>(`/staff/${id}`, {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
        },
        async remove(id: number): Promise<void> {
            await request(`/staff/${id}`, { method: 'DELETE' });
        },
    },

    settings: {
        async get(): Promise<AgencySettings> {
            const res = await request<{ data: AgencySettings }>('/settings');
            return res.data;
        },
        async update(
            payload: Partial<AgencySettings>,
        ): Promise<AgencySettings> {
            const res = await request<{ data: AgencySettings }>('/settings', {
                method: 'PATCH',
                body: payload,
            });
            return res.data;
        },
    },
};
