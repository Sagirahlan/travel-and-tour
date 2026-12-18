import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hotel,
  ImagePlus,
  Minus,
  Plane,
  Plus,
  Search,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { PackageIcon } from '@/src/components/patterns';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  DatePickerField,
  Divider,
  ErrorView,
  IconButton,
  Input,
  PageHeader,
  Screen,
  SearchBar,
  SegmentedControl,
  Skeleton,
} from '@/src/components/ui';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { ApiError, api, type UploadFile } from '@/src/lib/api';
import { formatDate, formatNaira, staffCode, titleCase } from '@/src/lib/format';
import { colors, fonts, radius, spacing, TAB_BAR_SPACE } from '@/src/theme';
import type { Client, ClientPayload, PackageType, Season, TripType } from '@/src/types';

type Step = 0 | 1 | 2;

const steps = ['KYC', 'Package', 'Review'] as const;

const seasonOptions: { label: string; value: Season }[] = [
  { label: 'Low', value: 'low' },
  { label: 'Regular', value: 'regular' },
  { label: 'High', value: 'high' },
  { label: 'Peak', value: 'peak' },
];

const tripTypeOptions: { label: string; value: TripType | 'none' }[] = [
  { label: 'Round trip', value: 'round_trip' },
  { label: 'One way', value: 'one_way' },
  { label: 'Not set', value: 'none' },
];

function seasonMultiplier(pkg: PackageType | null, season: Season): number {
  if (!pkg) return 1;
  return (
    {
      low: pkg.low_season_multiplier,
      regular: 1,
      high: pkg.high_season_multiplier,
      peak: pkg.peak_season_multiplier,
    }[season] ?? 1
  );
}

function normalizeNigerianPhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('234')) return `+${digits}`;
  if (digits.startsWith('0')) return `+234${digits.slice(1)}`;
  return digits;
}

export default function NewBookingScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [step, setStep] = useState<Step>(0);
  const [mode, setMode] = useState<'new' | 'returning'>('new');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ninStatus, setNinStatus] = useState<'idle' | 'checking' | 'available'>('idle');
  const [ninDuplicate, setNinDuplicate] = useState(false);
  const [ninOwner, setNinOwner] = useState<{
    id: number;
    name: string;
    phone: string;
    id_type: string;
  } | null>(null);
  const [passportPhoto, setPassportPhoto] = useState<UploadFile | null>(null);

  // Client (KYC) state
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientTerm, setClientTerm] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    nin: '',
    id_type: 'passport' as ClientPayload['id_type'],
    id_number: '',
    date_of_birth: '',
    gender: '' as '' | 'male' | 'female',
    address: '',
    next_of_kin_name: '',
    next_of_kin_phone: '',
    next_of_kin_relationship: '',
    next_of_kin_address: '',
  });

  // Booking state
  const [packageId, setPackageId] = useState<number | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [airlineId, setAirlineId] = useState<number | null>(null);
  const [hotelId, setHotelId] = useState<number | null>(null);
  const [tripType, setTripType] = useState<TripType | null>(null);
  const [travellers, setTravellers] = useState(2);
  const [season, setSeason] = useState<Season>('regular');
  const [departure, setDeparture] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setClientTerm(clientSearch.trim()), 350);
    return () => clearTimeout(timer);
  }, [clientSearch]);

  // NIN duplicate check: the NIN is the primary identifier and cannot be registered twice.
  useEffect(() => {
    if (form.nin.trim().length < 5) {
      setNinStatus('idle');
      setNinDuplicate(false);
      setNinOwner(null);
      return;
    }
    const value = form.nin.trim().toUpperCase();
    setNinStatus('checking');
    setNinDuplicate(false);
    const timer = setTimeout(async () => {
      try {
        const result = await api.clients.checkId(value);
        if (result.exists) {
          setNinOwner(result.client);
          setNinDuplicate(true);
          setNinStatus('idle');
        } else {
          setNinOwner(null);
          setNinDuplicate(false);
          setNinStatus('available');
        }
      } catch {
        setNinStatus('idle');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [form.nin]);

  const pickPassportPhoto = async (useCamera: boolean) => {
    try {
      const permission = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.showToast('Permission is required to attach the passport picture.', 'error');
        return;
      }
      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
          });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPassportPhoto({
        uri: asset.uri,
        name: asset.fileName ?? `passport-${Date.now()}.${asset.mimeType?.split('/')[1] ?? 'jpg'}`,
        mimeType: asset.mimeType ?? 'image/jpeg',
        file: (asset as any).file,
      });
    } catch {
      toast.showToast('Could not attach the passport picture.', 'error');
    }
  };

  const packages = useQuery({ queryKey: ['package-types'], queryFn: api.packageTypes.list });
  const airlines = useQuery({ queryKey: ['airlines'], queryFn: () => api.airlines.list() });
  const hotels = useQuery({ queryKey: ['hotels'], queryFn: () => api.hotels.list() });
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings.get });
  const clientQuery = useQuery({
    queryKey: ['clients', 'picker', clientTerm],
    queryFn: () => api.clients.list({ search: clientTerm || undefined }),
    enabled: mode === 'returning',
  });

  const countries = useMemo(
    () => Array.from(new Set((packages.data ?? []).map((pkg) => pkg.country))),
    [packages.data],
  );
  const filteredPackages = useMemo(
    () => (packages.data ?? []).filter((pkg) => !country || pkg.country === country),
    [packages.data, country],
  );
  const selectedPackage = useMemo(
    () => packages.data?.find((pkg) => pkg.id === packageId) ?? null,
    [packages.data, packageId],
  );
  const selectedAirline =
    airlines.data?.find((airline) => airline.id === airlineId) ??
    (selectedPackage?.airline_id === airlineId ? selectedPackage.airline : null);
  const selectedHotel =
    hotels.data?.find((hotel) => hotel.id === hotelId) ??
    (selectedPackage?.hotel_id === hotelId ? selectedPackage.hotel : null);
  const tripTypeLabel =
    tripType === 'round_trip' ? 'Round trip' : tripType === 'one_way' ? 'One way' : 'Not set';

  const depositPercent = settings.data?.deposit_percent ?? 30;
  const multiplier = seasonMultiplier(selectedPackage, season);
  const perPerson = Math.round((selectedPackage?.base_price ?? 0) * multiplier);
  const total = perPerson * travellers;
  const minimumDeposit = Math.round((total * depositPercent) / 100);
  const slotsLeft = selectedPackage?.slots_remaining ?? 0;

  const update = (field: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const validateStepOne = (): boolean => {
    if (mode === 'returning') {
      if (!selectedClient) {
        setErrors({ client: 'Choose an existing client to continue.' });
        return false;
      }
      setErrors({});
      return true;
    }

    const next: Record<string, string> = {};
    if (!form.name.trim() || form.name.trim().split(/\s+/).length < 2) {
      next.name = 'Enter the full name exactly as it appears on the passport.';
    }
    const phone = normalizeNigerianPhone(form.phone);
    if (phone.replace(/\D/g, '').length < 13) {
      next.phone = 'Enter a valid Nigerian phone number, e.g. 0803 000 0000.';
    }
    if (!form.nin.trim()) {
      next.nin = 'The NIN is required.';
    } else if (ninStatus === 'checking') {
      next.nin = 'Verifying the NIN — try again in a moment.';
    } else if (ninDuplicate) {
      next.nin = 'This NIN is already registered. The same person cannot register twice.';
    }
    if (!form.id_number.trim()) {
      next.id_number = 'The passport number is required for KYC.';
    }
    if (!passportPhoto) {
      next.passport_photo = 'Attach a picture of the passport data page.';
    }
    if (!form.next_of_kin_name.trim()) next.next_of_kin_name = 'Next of kin name is required.';
    if (normalizeNigerianPhone(form.next_of_kin_phone).replace(/\D/g, '').length < 13) {
      next.next_of_kin_phone = 'Enter a valid next of kin phone number.';
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address or leave it blank.';
    }
    if (form.date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(form.date_of_birth)) {
      next.date_of_birth = 'Use the format YYYY-MM-DD.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateStepTwo = (): boolean => {
    const next: Record<string, string> = {};
    if (!selectedPackage) next.package = 'Select a travel package to continue.';
    if (selectedPackage && travellers > selectedPackage.slots_remaining) {
      next.travellers = `Only ${selectedPackage.slots_remaining} slot(s) remain.`;
    }
    if (departure && returnDate && returnDate < departure) {
      next.returnDate = 'Return date must be after departure.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (step === 0 && !validateStepOne()) return;
    if (step === 1 && !validateStepTwo()) return;
    setErrors({});
    setStep((current) => (current === 0 ? 1 : 2));
  };

  const submit = async () => {
    if (!selectedPackage) return;
    setSubmitting(true);
    setErrors({});
    try {
      let clientId = selectedClient?.id;

      if (!clientId) {
        const payload: ClientPayload = {
          name: form.name.trim(),
          phone: normalizeNigerianPhone(form.phone),
          email: form.email.trim() || null,
          nin: form.nin.trim().toUpperCase(),
          id_type: 'passport',
          id_number: form.id_number.trim().toUpperCase(),
          date_of_birth: form.date_of_birth || null,
          gender: form.gender || null,
          address: form.address.trim() || null,
          next_of_kin_name: form.next_of_kin_name.trim(),
          next_of_kin_phone: normalizeNigerianPhone(form.next_of_kin_phone),
          next_of_kin_relationship: form.next_of_kin_relationship.trim() || null,
          next_of_kin_address: form.next_of_kin_address.trim() || null,
        };
        const created = await api.clients.create(payload);
        clientId = created.id;

        if (passportPhoto) {
          try {
            await api.documents.upload(clientId, passportPhoto, 'passport');
          } catch {
            toast.showToast(
              'Client created, but the passport picture upload failed. Add it from the client page.',
              'error',
            );
          }
        }
      }

      const booking = await api.bookings.create({
        client_id: clientId,
        package_type_id: selectedPackage.id,
        airline_id: airlineId,
        hotel_id: hotelId,
        trip_type: tripType,
        travellers_count: travellers,
        season,
        departure_date: departure || null,
        return_date: returnDate || null,
        notes: notes.trim() || null,
      });

      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      await queryClient.invalidateQueries({ queryKey: ['package-types'] });

      toast.showToast(`Booking ${booking.reference} created. Collect the deposit to issue a tag.`, 'success');
      router.replace(`/booking/${booking.id}/payment`);
    } catch (error) {
      const apiError = error as ApiError;
      if (apiError.errors) {
        const mapped: Record<string, string> = {};
        Object.entries(apiError.errors).forEach(([field, messages]) => {
          mapped[field] = messages[0];
        });
        setErrors(mapped);
        if (mapped.name || mapped.phone || mapped.nin || mapped.id_number || mapped.next_of_kin_name) {
          setStep(0);
        } else if (
          mapped.package_type_id ||
          mapped.travellers_count ||
          mapped.airline_id ||
          mapped.hotel_id ||
          mapped.trip_type
        ) {
          setStep(1);
        }
      }
      toast.showToast(apiError.firstError() ?? apiError.message ?? 'Could not create the booking.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      keyboard
      bottomSpace={spacing.xxxl}
      refreshControl={undefined}>
      <PageHeader
        title="Register client"
        eyebrow="New booking"
        subtitle="Client, package, deposit."
        onBack={() => (step === 0 ? router.back() : setStep((current) => (current === 1 ? 0 : 1)))}
      />

      <View style={styles.stepRow}>
        {steps.map((label, index) => {
          const active = index === step;
          const done = index < step;
          return (
            <View key={label} style={styles.stepItem}>
              <View
                style={[
                  styles.stepDot,
                  active && { backgroundColor: colors.navy, borderColor: colors.navy },
                  done && { backgroundColor: colors.emerald, borderColor: colors.emerald },
                ]}>
                {done ? (
                  <CheckCircle2 size={12} color={colors.white} strokeWidth={3} />
                ) : (
                  <AppText
                    variant="label"
                    color={active ? colors.white : colors.muted}
                    style={{ fontSize: 10 }}>
                    {index + 1}
                  </AppText>
                )}
              </View>
              <AppText
                variant="label"
                color={active ? colors.ink : colors.muted}
                style={{ fontSize: 11 }}>
                {label}
              </AppText>
              {index < steps.length - 1 ? <View style={styles.stepLine} /> : null}
            </View>
          );
        })}
      </View>

      {step === 0 ? (
        <View style={{ gap: spacing.lg }}>
          <SegmentedControl
            options={[
              { label: 'New client', value: 'new' },
              { label: 'Existing client', value: 'returning' },
            ]}
            value={mode}
            onChange={(value) => {
              setMode(value);
              setErrors({});
            }}
          />

          {mode === 'returning' ? (
            <View style={{ gap: spacing.md }}>
              <SearchBar
                value={clientSearch}
                onChangeText={setClientSearch}
                placeholder="Search name, tag or phone…"
              />
              {clientQuery.isLoading ? (
                <Skeleton height={64} radius={radius.md} />
              ) : (clientQuery.data?.data.length ?? 0) === 0 ? (
                <Card>
                  <AppText variant="small" color={colors.muted}>
                    No client matches that search. Switch to “New client” to complete KYC.
                  </AppText>
                </Card>
              ) : (
                clientQuery.data!.data.map((client) => (
                  <Pressable
                    key={client.id}
                    onPress={() => setSelectedClient(client)}
                    style={({ pressed }) => [
                      styles.clientPick,
                      selectedClient?.id === client.id && styles.clientPickSelected,
                      pressed && { opacity: 0.85 },
                    ]}>
                    <Avatar name={client.name} size={40} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyStrong" style={{ fontSize: 14 }}>
                        {client.name}
                      </AppText>
                      <AppText variant="caption">
                        {client.phone}
                        {client.latest_booking ? ` · ${client.latest_booking.package.name}` : ''}
                      </AppText>
                    </View>
                    {client.latest_booking?.tag_number ? (
                      <Badge label={client.latest_booking.tag_number} tone="gold" mono size="sm" />
                    ) : null}
                  </Pressable>
                ))
              )}
              {errors.client ? (
                <AppText variant="caption" color={colors.coral}>
                  {errors.client}
                </AppText>
              ) : null}
            </View>
          ) : (
            <Card style={{ gap: spacing.md }}>
              <View style={styles.cardHead}>
                <Avatar name={form.name || 'New client'} size={42} />
                <View style={{ flex: 1 }}>
                  <AppText variant="h3">Client demographics</AppText>
                  <AppText variant="caption">
                    Passport details.
                  </AppText>
                </View>
                <Badge label="Active ledger" tone="emerald" size="sm" />
              </View>
              <View style={{ gap: 6 }}>
                <AppText variant="label">
                  NIN (National Identification Number) <AppText color={colors.coral}>*</AppText>
                </AppText>
                <Input
                  value={form.nin}
                  onChangeText={(value) => update('nin', value)}
                  placeholder="e.g. 88392011234"
                  keyboardType="number-pad"
                  autoCapitalize="characters"
                  error={errors.nin}
                />
                {ninStatus === 'checking' ? (
                  <AppText variant="caption" color={colors.navy}>
                    Verifying the NIN against the ledger…
                  </AppText>
                ) : null}
                {ninStatus === 'available' && !ninDuplicate ? (
                  <AppText variant="caption" color={colors.emerald}>
                    NIN is clear — no existing dossier uses it.
                  </AppText>
                ) : null}
                {ninDuplicate ? (
                  <View style={styles.duplicateBox}>
                    <ShieldAlert size={14} color={colors.coral} />
                    <AppText variant="caption" color={colors.coral} style={{ flex: 1 }}>
                      This NIN is already registered{ninOwner ? ` to ${ninOwner.name}` : ''}. The
                      same person cannot register twice — use “Existing client” if they are
                      booking again.
                    </AppText>
                  </View>
                ) : null}

                <AppText variant="label">
                  Passport number <AppText color={colors.coral}>*</AppText>
                </AppText>
                <Input
                  value={form.id_number}
                  onChangeText={(value) => update('id_number', value)}
                  placeholder="e.g. A09876543"
                  autoCapitalize="characters"
                  error={errors.id_number}
                />

                <View style={{ gap: 6 }}>
                  <AppText variant="label">
                    Passport picture <AppText color={colors.coral}>*</AppText>
                  </AppText>
                  {passportPhoto ? (
                    <View style={styles.photoRow}>
                      <Image source={{ uri: passportPhoto.uri }} style={styles.photoThumb} />
                      <AppText variant="caption" style={{ flex: 1 }} numberOfLines={1}>
                        {passportPhoto.name}
                      </AppText>
                      <Chip
                        label="Replace"
                        selected={false}
                        onPress={() => void pickPassportPhoto(false)}
                      />
                      <Chip
                        label="Remove"
                        selected={false}
                        onPress={() => setPassportPhoto(null)}
                      />
                    </View>
                  ) : (
                    <View style={styles.wrapRow}>
                      <Chip
                        label="Take photo"
                        selected={false}
                        onPress={() => void pickPassportPhoto(true)}
                      />
                      <Chip
                        label="Choose from gallery"
                        selected={false}
                        onPress={() => void pickPassportPhoto(false)}
                      />
                    </View>
                  )}
                  {errors.passport_photo ? (
                    <AppText variant="caption" color={colors.coral}>
                      {errors.passport_photo}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.policyBox}>
                  <ShieldAlert size={14} color={colors.inkSoft} />
                  <AppText variant="caption" color={colors.inkSoft} style={{ flex: 1 }}>
                    Duplicates are blocked.
                  </AppText>
                </View>
              </View>

              <Input
                label="Name as in international passport"
                required
                value={form.name}
                onChangeText={(value) => update('name', value)}
                placeholder="Surname First-name Middle-name"
                autoCapitalize="words"
                error={errors.name}
              />
              <Input
                label="Phone number"
                required
                value={form.phone}
                onChangeText={(value) => update('phone', value)}
                placeholder="0803 000 0000"
                keyboardType="phone-pad"
                prefix="🇳🇬 +234"
                hint="Nigerian mobile number; the 0 prefix is converted automatically."
                error={errors.phone}
              />
              <Input
                label="Email address"
                value={form.email}
                onChangeText={(value) => update('email', value)}
                placeholder="traveller@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
              />

              <View style={styles.twoCol}>
                <DatePickerField
                  label="Date of birth"
                  containerStyle={{ flex: 1 }}
                  value={form.date_of_birth}
                  onChange={(value) => update('date_of_birth', value)}
                  maximumDate={new Date()}
                  error={errors.date_of_birth}
                />
                <View style={{ flex: 1, gap: 6 }}>
                  <AppText variant="label">Gender</AppText>
                  <View style={styles.wrapRow}>
                    {(['male', 'female'] as const).map((gender) => (
                      <Chip
                        key={gender}
                        label={titleCase(gender)}
                        selected={form.gender === gender}
                        onPress={() => update('gender', form.gender === gender ? '' : gender)}
                      />
                    ))}
                  </View>
                </View>
              </View>

              <Input
                label="Residential address"
                value={form.address}
                onChangeText={(value) => update('address', value)}
                placeholder="Street, city, state"
                multiline
              />
            </Card>
          )}

          {mode === 'new' ? (
            <Card style={{ gap: spacing.md }}>
              <View style={styles.cardHead}>
                <View style={styles.cardIcon}>
                  <Users size={17} color={colors.emerald} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="h3">Next of kin</AppText>
                  <AppText variant="caption">Emergency contact kept on the manifest.</AppText>
                </View>
              </View>
              <Input
                label="Full name"
                required
                value={form.next_of_kin_name}
                onChangeText={(value) => update('next_of_kin_name', value)}
                placeholder="Contact full name"
                error={errors.next_of_kin_name}
              />
              <Input
                label="Phone number"
                required
                value={form.next_of_kin_phone}
                onChangeText={(value) => update('next_of_kin_phone', value)}
                placeholder="0803 000 0000"
                keyboardType="phone-pad"
                prefix="🇳🇬 +234"
                error={errors.next_of_kin_phone}
              />
              <Input
                label="Relationship"
                value={form.next_of_kin_relationship}
                onChangeText={(value) => update('next_of_kin_relationship', value)}
                placeholder="Sister, spouse, brother…"
              />
              <Input
                label="Address"
                value={form.next_of_kin_address}
                onChangeText={(value) => update('next_of_kin_address', value)}
                placeholder="Contact address"
                maxLength={255}
                multiline
              />
            </Card>
          ) : null}

          <Button label="Continue to packages" iconRight={ArrowRight} onPress={goNext} />
        </View>
      ) : null}

      {step === 1 ? (
        <View style={{ gap: spacing.lg }}>
          {packages.isError ? (
            <ErrorView
              message={(packages.error as Error)?.message ?? 'Could not load packages.'}
              onRetry={() => void packages.refetch()}
            />
          ) : packages.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={92} radius={radius.lg} />
              <Skeleton height={92} radius={radius.lg} />
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              <View style={styles.pkgSectionHead}>
                <View>
                  <AppText variant="h3">Select itinerary package</AppText>
                  <AppText variant="caption">Live rates & remaining slot quotas</AppText>
                </View>
                <Badge label={`${filteredPackages.length} Packages`} tone="gold" size="sm" />
              </View>
              {countries.length > 1 ? (
                <View style={styles.wrapRow}>
                  <Chip
                    label="All countries"
                    selected={country === null}
                    onPress={() => {
                      setCountry(null);
                      setErrors({});
                    }}
                  />
                  {countries.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      selected={country === item}
                      onPress={() => {
                        setCountry(item);
                        setErrors({});
                      }}
                    />
                  ))}
                </View>
              ) : null}
              <View style={styles.pkgGrid}>
                {filteredPackages.map((pkg) => {
                  const selected = packageId === pkg.id;
                  return (
                    <Pressable
                      key={pkg.id}
                      onPress={() => {
                        setPackageId(pkg.id);
                        setAirlineId(pkg.airline_id);
                        setHotelId(pkg.hotel_id);
                        setTripType(pkg.trip_type);
                        setTravellers((current) =>
                          Math.min(Math.max(current, 1), Math.max(pkg.slots_remaining, 1)),
                        );
                        setErrors({});
                      }}
                      style={({ pressed }) => [
                        styles.pkgGridCard,
                        selected && styles.pkgGridCardSelected,
                        pressed && { opacity: 0.88 },
                      ]}>
                      <View style={styles.pkgGridTop}>
                        <View
                          style={[
                            styles.pkgGridIcon,
                            selected && { backgroundColor: 'rgba(255,255,255,0.14)' },
                          ]}>
                          <PackageIcon
                            code={pkg.code}
                            size={18}
                            color={selected ? colors.gold : pkg.accent_color || colors.emerald}
                          />
                        </View>
                        <Badge
                          label={selected ? 'Selected' : `${pkg.slots_remaining} left`}
                          tone={selected ? 'gold' : pkg.slots_remaining <= 5 ? 'coral' : 'neutral'}
                          size="sm"
                        />
                      </View>
                      <AppText
                        variant="bodyStrong"
                        color={selected ? colors.white : colors.ink}
                        numberOfLines={1}>
                        {pkg.name}
                      </AppText>
                      <AppText
                        variant="bodyStrong"
                        color={selected ? colors.gold : colors.emeraldDeep}
                        style={{ fontSize: 15 }}>
                        {formatNaira(pkg.base_price)}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={selected ? 'rgba(255,255,255,0.7)' : colors.muted}
                        numberOfLines={1}>
                        per traveller · {pkg.duration_days}d
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              {errors.package ? (
                <AppText variant="caption" color={colors.coral}>
                  {errors.package}
                </AppText>
              ) : null}
            </View>
          )}

          {selectedPackage ? (
            <Card style={{ gap: spacing.lg }}>
              <View style={styles.cardHead}>
                <View style={styles.cardIcon}>
                  <Plane size={17} color={colors.emerald} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="h3">Airline, hotel & trip</AppText>
                  <AppText variant="caption">
                    Choose for this customer. {selectedPackage.name} defaults are pre-selected;
                    tap a choice again to clear it.
                  </AppText>
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <AppText variant="label">Trip type</AppText>
                <SegmentedControl
                  options={tripTypeOptions}
                  value={tripType ?? 'none'}
                  onChange={(value) => setTripType(value === 'none' ? null : value)}
                />
              </View>

              <View style={{ gap: 6 }}>
                <View style={styles.travelLabelRow}>
                  <Plane size={14} color={colors.emerald} />
                  <AppText variant="label">Airline</AppText>
                </View>
                {airlines.isLoading ? (
                  <AppText variant="caption">Loading airlines…</AppText>
                ) : airlines.isError ? (
                  <AppText variant="caption" color={colors.coral}>
                    Could not load airlines.
                  </AppText>
                ) : (airlines.data ?? []).length === 0 ? (
                  <AppText variant="caption">No active airlines registered yet.</AppText>
                ) : (
                  <View style={styles.wrapRow}>
                    {(airlines.data ?? []).map((airline) => (
                      <Chip
                        key={airline.id}
                        label={airline.name}
                        selected={airlineId === airline.id}
                        onPress={() => setAirlineId(airlineId === airline.id ? null : airline.id)}
                      />
                    ))}
                  </View>
                )}
              </View>

              <View style={{ gap: 6 }}>
                <View style={styles.travelLabelRow}>
                  <Hotel size={14} color={colors.emerald} />
                  <AppText variant="label">Hotel</AppText>
                </View>
                {hotels.isLoading ? (
                  <AppText variant="caption">Loading hotels…</AppText>
                ) : hotels.isError ? (
                  <AppText variant="caption" color={colors.coral}>
                    Could not load hotels.
                  </AppText>
                ) : (hotels.data ?? []).length === 0 ? (
                  <AppText variant="caption">No active hotels registered yet.</AppText>
                ) : (
                  <View style={styles.wrapRow}>
                    {(hotels.data ?? []).map((hotel) => (
                      <Chip
                        key={hotel.id}
                        label={hotel.city ? `${hotel.name} · ${hotel.city}` : hotel.name}
                        selected={hotelId === hotel.id}
                        onPress={() => setHotelId(hotelId === hotel.id ? null : hotel.id)}
                      />
                    ))}
                  </View>
                )}
              </View>
            </Card>
          ) : null}

          <Card style={{ gap: spacing.lg }}>
            <View style={styles.counterRow}>
              <View style={{ flex: 1 }}>
                <AppText variant="h3">Group cohort</AppText>
                <AppText variant="caption">
                  {selectedPackage
                    ? `${slotsLeft} slot(s) remaining on ${selectedPackage.name}`
                    : 'Choose a package first'}
                </AppText>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  accessibilityLabel="Remove a traveller"
                  onPress={() => setTravellers((value) => Math.max(1, value - 1))}
                  style={styles.stepperButton}>
                  <Minus size={15} color={colors.ink} strokeWidth={2.6} />
                </Pressable>
                <AppText variant="h3" style={styles.stepperValue}>
                  {travellers}
                </AppText>
                <Pressable
                  accessibilityLabel="Add a traveller"
                  onPress={() =>
                    setTravellers((value) =>
                      Math.min(value + 1, Math.max(slotsLeft || 1, 1), 100),
                    )
                  }
                  style={styles.stepperButton}>
                  <Plus size={15} color={colors.ink} strokeWidth={2.6} />
                </Pressable>
              </View>
            </View>
            {errors.travellers ? (
              <AppText variant="caption" color={colors.coral}>
                {errors.travellers}
              </AppText>
            ) : null}

            <View style={{ gap: 6 }}>
              <AppText variant="label">Travel season</AppText>
              <SegmentedControl options={seasonOptions} value={season} onChange={setSeason} />
              <AppText variant="caption">
                {selectedPackage
                  ? `Rate adjusted to ${multiplier.toFixed(2)}× the base price.`
                  : 'Season pricing applies once a package is selected.'}
              </AppText>
            </View>

            <View style={styles.twoCol}>
              <DatePickerField
                label="Departure"
                containerStyle={{ flex: 1 }}
                value={departure}
                onChange={setDeparture}
                error={errors.departure}
              />
              <DatePickerField
                label="Return"
                containerStyle={{ flex: 1 }}
                value={returnDate}
                onChange={setReturnDate}
                minimumDate={departure ? new Date(`${departure}T00:00:00`) : undefined}
                error={errors.returnDate}
              />
            </View>
          </Card>

          <LedgerSummary
            pkg={selectedPackage}
            perPerson={perPerson}
            travellers={travellers}
            total={total}
            minimumDeposit={minimumDeposit}
            depositPercent={depositPercent}
            season={season}
          />

          <Card style={styles.billingStrip}>
            <View style={{ flex: 1 }}>
              <AppText variant="eyebrow" style={{ fontSize: 9 }}>
                Ready for billing
              </AppText>
              <AppText variant="bodyStrong" color={colors.emeraldDeep}>
                {formatNaira(minimumDeposit)} ({depositPercent}% Dep.)
              </AppText>
              <AppText variant="caption">
                Agent: {user?.name ?? 'Desk Staff'} ({staffCode(user?.id)})
              </AppText>
            </View>
            <Button
              label="Review"
              iconRight={ArrowRight}
              onPress={goNext}
            />
          </Card>

          <View style={styles.footerRow}>
            <Button
              label="Back"
              variant="secondary"
              icon={ArrowLeft}
              onPress={() => setStep(0)}
              style={{ flex: 1 }}
            />
            <Button
              label="Proceed to deposit review"
              iconRight={ArrowRight}
              onPress={goNext}
              style={{ flex: 1.6 }}
            />
          </View>
        </View>
      ) : null}

      {step === 2 && selectedPackage ? (
        <View style={{ gap: spacing.lg }}>
          <Card style={{ gap: spacing.md }}>
            <View style={styles.cardHead}>
              <Avatar name={selectedClient?.name ?? form.name} size={44} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">
                  {selectedClient?.name ?? form.name}
                </AppText>
                <AppText variant="caption">
                  {(selectedClient?.phone ?? normalizeNigerianPhone(form.phone))} ·{' '}
                  {selectedClient
                    ? `${selectedClient.booking_count} prior booking(s)`
                    : `NIN ${form.nin || '—'} · Passport ${form.id_number || '—'}`}
                </AppText>
              </View>
              <Badge label={selectedClient ? 'Returning' : 'New KYC'} tone={selectedClient ? 'blue' : 'emerald'} size="sm" />
            </View>
            <Divider />
            <View style={styles.reviewRow}>
              <View style={styles.reviewPackageIcon}>
                <PackageIcon code={selectedPackage.code} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{selectedPackage.name}</AppText>
                <AppText variant="caption">
                  {travellers} traveller{travellers === 1 ? '' : 's'} · {titleCase(season)} season ·{' '}
                  {selectedPackage.duration_days} days
                </AppText>
                <AppText variant="caption">
                  {departure ? formatDate(departure, 'long') : 'Departure date pending'}
                  {returnDate ? ` → ${formatDate(returnDate, 'long')}` : ''}
                </AppText>
                <AppText variant="caption" style={{ marginTop: 4 }}>
                  {selectedAirline?.name ?? 'Airline not set'} ·{' '}
                  {selectedHotel?.name ?? 'Hotel not set'} · {tripTypeLabel}
                </AppText>
              </View>
              <AppText variant="amountSmall">{formatNaira(total)}</AppText>
            </View>
          </Card>

          <LedgerSummary
            pkg={selectedPackage}
            perPerson={perPerson}
            travellers={travellers}
            total={total}
            minimumDeposit={minimumDeposit}
            depositPercent={depositPercent}
            season={season}
          />

          <Card style={{ gap: spacing.md }}>
            <View style={styles.bannerRow}>
              <ShieldAlert size={17} color={colors.goldDeep} strokeWidth={2.2} />
              <AppText variant="small" color={colors.goldDeep} style={{ flex: 1 }}>
                A deposit of at least {formatNaira(minimumDeposit)} must be posted at the desk
                before the official sequence tag is generated. The client stays untagged below
                this floor.
              </AppText>
            </View>
            <Input
              label="Desk notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Seat preference, visa notes, corporate approver…"
              multiline
            />
          </Card>

          <View style={styles.footerRow}>
            <Button
              label="Back"
              variant="secondary"
              icon={ArrowLeft}
              onPress={() => setStep(1)}
              style={{ flex: 1 }}
            />
            <Button
              label="Create & collect deposit"
              icon={Wallet}
              loading={submitting}
              onPress={() => void submit()}
              style={{ flex: 1.6 }}
            />
          </View>

          <View style={styles.confidenceRow}>
            <BadgeCheck size={13} color={colors.muted} strokeWidth={2.2} />
            <AppText variant="caption">
              Audit logged.
            </AppText>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function LedgerSummary({
  pkg,
  perPerson,
  travellers,
  total,
  minimumDeposit,
  depositPercent,
  season,
}: {
  pkg: PackageType | null;
  perPerson: number;
  travellers: number;
  total: number;
  minimumDeposit: number;
  depositPercent: number;
  season: Season;
}) {
  return (
    <View style={styles.ledger}>
      <View style={styles.ledgerHeader}>
        <AppText variant="eyebrow" color="rgba(255,255,255,0.6)">
          Live ledger
        </AppText>
        <AppText variant="caption" color="rgba(255,255,255,0.6)">
          {pkg ? `${titleCase(season)} season` : 'Awaiting package'}
        </AppText>
      </View>
      <View style={styles.ledgerRow}>
        <AppText variant="small" color="rgba(255,255,255,0.62)">
          {pkg ? `${pkg.name} rate per person` : 'Rate per person'}
        </AppText>
        <AppText variant="bodyStrong" color={colors.white}>
          {formatNaira(perPerson)}
        </AppText>
      </View>
      <View style={styles.ledgerRow}>
        <AppText variant="small" color="rgba(255,255,255,0.62)">
          Cohort size
        </AppText>
        <AppText variant="bodyStrong" color={colors.white}>
          × {travellers}
        </AppText>
      </View>
      <View style={styles.ledgerRule} />
      <View style={styles.ledgerRow}>
        <AppText variant="bodyStrong" color={colors.white}>
          Contracted total
        </AppText>
        <AppText variant="amountSmall" color={colors.white}>
          {formatNaira(total)}
        </AppText>
      </View>
      <View style={styles.depositPill}>
        <View style={styles.depositSeal}>
          <Wallet size={15} color={colors.navy} strokeWidth={2.3} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="caption" color="rgba(255,255,255,0.62)">
            Mandatory {depositPercent}% minimum deposit
          </AppText>
          <AppText variant="h2" color={colors.gold}>
            {formatNaira(minimumDeposit)}
          </AppText>
        </View>
        <Badge label="Tag gate" tone="gold" size="sm" mono />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { flex: 1, height: 1, backgroundColor: colors.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  travelLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  duplicateBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.coral,
    backgroundColor: 'rgba(239,68,68,0.08)',
    padding: spacing.md,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm,
  },
  photoThumb: { width: 44, height: 44, borderRadius: radius.sm },
  twoCol: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  clientPick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  clientPickSelected: { borderColor: colors.emerald, backgroundColor: colors.emeraldFaint },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.xs,
  },
  stepperButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: { minWidth: 22, textAlign: 'center' },
  ledger: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  ledgerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  ledgerRule: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: spacing.sm },
  depositPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(201,162,39,0.28)',
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  depositSeal: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  reviewPackageIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.goldSoft,
    padding: spacing.md,
  },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  confidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  policyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.blueSoft,
    padding: spacing.sm + 2,
  },
  pkgSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  pkgGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pkgGridCard: {
    width: '48.5%',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: 4,
  },
  pkgGridCardSelected: {
    backgroundColor: colors.emeraldDeep,
    borderColor: colors.emeraldDeep,
  },
  pkgGridTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: 4,
  },
  pkgGridIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceAlt,
  },
});
