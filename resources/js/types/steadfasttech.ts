export type StaffRole = 'admin' | 'manager' | 'agent' | 'accountant';
export type TripType = 'one_way' | 'round_trip';

export interface StaffMember {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    role: StaffRole;
    is_active: boolean;
    last_login_at: string | null;
    created_at?: string;
}

export interface PackageType {
    id: number;
    code: string;
    name: string;
    slug: string;
    country: string;
    tagline: string;
    description: string;
    base_price: number;
    low_season_multiplier: number;
    high_season_multiplier: number;
    peak_season_multiplier: number;
    slot_limit: number;
    slots_taken: number;
    slots_remaining: number;
    duration_days: number;
    icon: string;
    accent_color: string;
    is_active: boolean;
    airline_id: number | null;
    airline: { id: number; name: string; iata_code: string } | null;
    hotel_id: number | null;
    hotel: { id: number; name: string; city: string } | null;
    trip_type: TripType | null;
}

export interface PackageTypePayload {
    code: string;
    name: string;
    country: string;
    tagline: string;
    description: string;
    base_price: number;
    low_season_multiplier?: number;
    high_season_multiplier?: number;
    peak_season_multiplier?: number;
    slot_limit: number;
    duration_days: number;
    icon?: string;
    accent_color?: string;
    is_active?: boolean;
    airline_id?: number | null;
    hotel_id?: number | null;
    trip_type?: TripType | null;
}

export type HotelFeeType = 'per_night' | 'per_booking' | 'percentage';
export type AirlineFeeType = 'per_passenger' | 'per_booking' | 'percentage';

export type RoomType = 'single' | 'double' | 'twin' | 'deluxe' | 'suite';

export interface HotelRoomTypeFee {
    type: RoomType;
    label: string;
    fee_amount: number | null;
}

export interface Hotel {
    id: number;
    name: string;
    city: string;
    country: string;
    star_rating: number;
    fee_type: HotelFeeType;
    fee_label: string;
    fee_amount: number;
    room_types: HotelRoomTypeFee[];
    contact_phone: string | null;
    is_active: boolean;
}

export interface HotelPayload {
    name: string;
    city: string;
    country: string;
    star_rating?: number;
    fee_type?: HotelFeeType;
    fee_amount: number;
    room_types?: { type: RoomType; fee_amount: number | null }[];
    contact_phone?: string | null;
    is_active?: boolean;
}

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export interface AirlineClassFee {
    class: CabinClass;
    label: string;
    fee_amount: number | null;
}

export interface Airline {
    id: number;
    name: string;
    iata_code: string;
    country: string;
    fee_type: AirlineFeeType;
    fee_label: string;
    fee_amount: number;
    classes: AirlineClassFee[];
    is_active: boolean;
}

export interface AirlinePayload {
    name: string;
    iata_code: string;
    country: string;
    fee_type?: AirlineFeeType;
    fee_amount: number;
    classes?: { class: CabinClass; fee_amount: number | null }[];
    is_active?: boolean;
}

export interface StaffSummary {
    id: number;
    name: string;
    role?: StaffRole;
}

export type BookingStatus =
    | 'awaiting_deposit'
    | 'active'
    | 'paid'
    | 'cancelled'
    | 'refunded';

export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'pos' | 'ussd';
export type PaymentType = 'deposit' | 'instalment' | 'refund';
export type Season = 'low' | 'regular' | 'high' | 'peak';
export type TravelStatus =
    | 'pending'
    | 'submitted'
    | 'approved'
    | 'rejected'
    | 'booked'
    | 'ticketed'
    | 'flown'
    | 'reserved'
    | 'confirmed';

export interface Payment {
    id: number;
    receipt_number: string | null;
    type: PaymentType;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    paid_at: string;
    notes: string | null;
    booking_id: number;
    client_id: number;
    staff: StaffSummary | null;
    client?: Pick<Client, 'id' | 'name' | 'phone'>;
    booking?: Pick<Booking, 'id' | 'reference' | 'tag_number'> & {
        package?: Pick<PackageType, 'name' | 'code'>;
    };
    created_at: string;
}

export interface ClientDocument {
    id: number;
    type: 'passport' | 'photo' | 'other';
    original_name: string;
    mime_type: string;
    size: number;
    download_url: string;
    uploaded_by: StaffSummary | null;
    created_at: string;
}

export interface Reminder {
    id: number;
    channel: 'sms' | 'whatsapp';
    message: string;
    status: 'queued' | 'sent' | 'failed';
    sent_at: string | null;
    share_url: string;
    client: Pick<Client, 'id' | 'name' | 'phone'>;
    booking: {
        id: number;
        tag_number: string | null;
        reference?: string;
    } | null;
    created_by: StaffSummary | null;
    created_at: string;
}

export interface TravelUpdate {
    id: number;
    type: 'visa' | 'flight' | 'hotel';
    status: TravelStatus;
    notes: string | null;
    updated_by: StaffSummary | null;
    created_at: string;
}

export interface Client {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    nin: string | null;
    id_type: 'NIN' | 'passport' | 'drivers_license';
    id_number: string;
    date_of_birth: string | null;
    gender: 'male' | 'female' | null;
    address: string | null;
    next_of_kin: {
        name: string;
        phone: string;
        relationship: string | null;
        address: string | null;
    };
    notes: string | null;
    booking_count: number;
    total_spent: number;
    outstanding: number;
    latest_booking: Booking | null;
    bookings?: Booking[];
    documents?: ClientDocument[];
    staff: StaffSummary | null;
    qr_payload: string;
    created_at: string;
}

export interface Booking {
    id: number;
    reference: string;
    tag_number: string | null;
    tag_issued_at: string | null;
    status: BookingStatus;
    status_label: string;
    client: Client;
    package: PackageType;
    airline_id: number | null;
    airline: { id: number; name: string; iata_code: string } | null;
    hotel_id: number | null;
    hotel: { id: number; name: string; city: string } | null;
    trip_type: TripType | null;
    cabin_class: CabinClass | null;
    cabin_class_label: string | null;
    room_type: RoomType | null;
    room_type_label: string | null;
    qr_payload: string;
    staff: StaffSummary | null;
    travellers_count: number;
    per_person_price: number;
    season: Season;
    season_multiplier: number;
    total_amount: number;
    amount_paid: number;
    balance: number;
    deposit_percent: number;
    minimum_deposit: number;
    deposit_paid: boolean;
    progress_percent: number;
    refunded_amount?: number;
    departure_date: string | null;
    return_date: string | null;
    visa_status: TravelStatus;
    flight_status: TravelStatus;
    hotel_status: TravelStatus;
    cancellation_reason?: string | null;
    cancelled_at?: string | null;
    notes: string | null;
    payments?: Payment[];
    documents?: ClientDocument[];
    reminders?: Reminder[];
    travel_updates?: TravelUpdate[];
    created_at: string;
}

export interface AgencySettings {
    company_name: string;
    company_address: string;
    company_phone: string;
    company_email: string;
    whatsapp_number: string;
    deposit_percent: number;
    currency: string;
}

export interface DashboardStats {
    clients_count: number;
    clients_this_month: number;
    bookings_count: number;
    active_bookings: number;
    deposits_collected: number;
    total_collected: number;
    outstanding_balances: number;
    refunds_total: number;
    collected_this_month: number;
    payments_this_month: number;
}

export interface PackageBreakdown {
    package: PackageType;
    bookings: number;
    travellers: number;
    total: number;
    collected: number;
    outstanding: number;
}

export interface DashboardData {
    stats: DashboardStats;
    recent_clients: Client[];
    recent_payments: Payment[];
    package_breakdown: PackageBreakdown[];
    collection_series: { month: string; label: string; collected: number }[];
    settings: AgencySettings;
}

export interface ReportSummary {
    clients: number;
    bookings: number;
    travellers: number;
    contracted: number;
    collected: number;
    deposits: number;
    instalments: number;
    refunds: number;
    outstanding: number;
}

export interface ReportPackageRow {
    package: Pick<PackageType, 'id' | 'code' | 'name' | 'accent_color'>;
    bookings: number;
    travellers: number;
    contracted: number;
    collected: number;
    outstanding: number;
}

export interface ReportStaffRow {
    staff: StaffSummary;
    clients: number;
    bookings: number;
    payments: number;
    collected: number;
}

export interface ReportData {
    range: { from: string; to: string };
    summary: ReportSummary;
    by_package: ReportPackageRow[];
    by_staff: ReportStaffRow[];
    monthly: {
        month: string;
        label: string;
        collected: number;
        refunds: number;
    }[];
}

export interface AuditLog {
    id: number;
    action: string;
    description: string;
    auditable_type: string | null;
    auditable_id: number | null;
    meta: Record<string, unknown> | null;
    user: StaffSummary | null;
    ip_address: string | null;
    created_at: string;
}

export interface ReceiptData {
    receipt_number: string;
    issued_at: string;
    company: {
        name: string;
        address: string;
        phone: string;
        email: string;
        whatsapp_number: string;
    };
    client: { id: number; name: string; phone: string };
    booking: {
        reference: string;
        tag_number: string | null;
        package: string;
        travellers_count: number;
        total_amount: number;
    };
    payment: Payment;
    staff: StaffSummary | null;
    summary: {
        total_amount: number;
        amount_paid: number;
        balance: number;
        deposit_percent: number;
    };
    qr_payload: string;
    share_text: string;
    whatsapp_url: string;
}

export interface Paginated<T> {
    data: T[];
    links?: {
        first?: string;
        last?: string;
        prev?: string | null;
        next?: string | null;
    };
    meta?: {
        current_page: number;
        from: number | null;
        last_page: number;
        per_page: number;
        to: number | null;
        total: number;
    };
}

export interface PaymentResponse {
    data: Payment;
    booking: Booking;
    tag?: { tag_number: string; qr_payload: string };
}

export interface ClientPayload {
    name: string;
    phone: string;
    email?: string | null;
    nin: string;
    id_type: 'NIN' | 'passport' | 'drivers_license';
    id_number: string;
    date_of_birth?: string | null;
    gender?: 'male' | 'female' | null;
    address?: string | null;
    next_of_kin_name: string;
    next_of_kin_phone: string;
    next_of_kin_relationship?: string | null;
    next_of_kin_address?: string | null;
    notes?: string | null;
}

export interface BookingPayload {
    client_id: number;
    package_type_id: number;
    airline_id?: number | null;
    hotel_id?: number | null;
    trip_type?: TripType | null;
    cabin_class?: CabinClass | null;
    room_type?: RoomType | null;
    travellers_count: number;
    season: Season;
    per_person_price?: number;
    departure_date?: string | null;
    return_date?: string | null;
    notes?: string | null;
}

export type QrResolveResult =
    | { type: 'client'; data: Client }
    | { type: 'booking'; data: Booking };

export interface PaymentPayload {
    amount: number;
    method: PaymentMethod;
    reference?: string | null;
    paid_at?: string | null;
    notes?: string | null;
}

export interface NabrollInitiatePayload {
    amount: number;
    response_url?: string;
    description?: string;
}

export interface NabrollTransaction {
    id: number;
    booking_id: number;
    client_id: number;
    payer_ref: string;
    amount: number;
    transaction_ref: string | null;
    payment_code: string | null;
    payment_url: string | null;
    status: 'initiated' | 'successful' | 'failed';
    payment_id: number | null;
    paid_at: string | null;
}

export interface NabrollVerifyResult {
    transaction: NabrollTransaction;
    payment: Payment | null;
}
