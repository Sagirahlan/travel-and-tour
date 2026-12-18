import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import {
  colors,
  fonts,
  radius,
  shadows,
  spacing,
  TAB_BAR_SPACE,
} from '@/src/theme';
import { formatDate } from '@/src/lib/format';

export type IconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
}>;

export type TextVariant =
  | 'display'
  | 'title'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'caption'
  | 'label'
  | 'eyebrow'
  | 'mono'
  | 'brand'
  | 'amount'
  | 'amountSmall';

const textStyles = StyleSheet.create<Record<TextVariant, TextStyle>>({
  display: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.ink },
  h1: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, color: colors.ink },
  h2: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: colors.ink },
  h3: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.inkSoft },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, color: colors.inkSoft },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  mono: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.8,
    color: colors.ink,
  },
  brand: { fontFamily: fonts.display, fontSize: 23, lineHeight: 26, color: colors.ink },
  amount: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, color: colors.ink },
  amountSmall: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 24, color: colors.ink },
});

export interface AppTextProps extends React.ComponentProps<typeof Text> {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function AppText({
  variant = 'body',
  color,
  align,
  style,
  children,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        textStyles[variant],
        color ? { color } : null,
        align ? { textAlign: align } : null,
        style,
      ]}>
      {children}
    </Text>
  );
}

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bottomSpace?: number;
  background?: string;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<React.ComponentProps<typeof RefreshControl>>;
  edges?: Edge[];
  keyboard?: boolean;
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  bottomSpace = 28,
  background = colors.canvas,
  style,
  contentContainerStyle,
  refreshControl,
  edges = ['top', 'left', 'right'],
  keyboard = false,
}: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.horizontalPadding,
        { paddingBottom: bottomSpace },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        padded && styles.horizontalPadding,
        { paddingBottom: bottomSpace },
        contentContainerStyle,
      ]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: background }, style]} edges={edges}>
      {keyboard ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  dark?: boolean;
}

export function PageHeader({ title, subtitle, eyebrow, onBack, right, dark }: PageHeaderProps) {
  return (
    <View style={styles.pageHeader}>
      <View style={styles.pageHeaderTop}>
        {onBack ? (
          <IconButton
            icon={ChevronLeft}
            onPress={onBack}
            variant={dark ? 'glass' : 'light'}
            accessibilityLabel="Go back"
          />
        ) : (
          <View style={{ width: 42 }} />
        )}
        <View style={styles.pageHeaderAction}>{right}</View>
      </View>
      {eyebrow ? (
        <AppText variant="eyebrow" color={dark ? 'rgba(255,255,255,0.62)' : colors.muted}>
          {eyebrow}
        </AppText>
      ) : null}
      <AppText variant="title" color={dark ? colors.white : colors.ink}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="small" color={dark ? 'rgba(255,255,255,0.72)' : colors.muted}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

export type ButtonVariant = 'primary' | 'dark' | 'gold' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconComponent;
  iconRight?: IconComponent;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const buttonSizes: Record<ButtonSize, { height: number; padding: number; fontSize: number }> = {
  sm: { height: 40, padding: 14, fontSize: 13 },
  md: { height: 50, padding: 18, fontSize: 14 },
  lg: { height: 56, padding: 22, fontSize: 15 },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading,
  disabled,
  fullWidth,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const palette = {
    primary: { bg: colors.emerald, fg: colors.white, border: colors.emerald },
    dark: { bg: colors.navy, fg: colors.white, border: colors.navy },
    gold: { bg: colors.gold, fg: colors.navy, border: colors.gold },
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.lineStrong },
    ghost: { bg: 'transparent', fg: colors.emerald, border: 'transparent' },
    danger: { bg: colors.coralSoft, fg: colors.coral, border: 'rgba(201,84,74,0.18)' },
  }[variant];

  const metrics = buttonSizes[size];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        {
          height: metrics.height,
          paddingHorizontal: metrics.padding,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: inactive ? 0.55 : pressed ? 0.86 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <>
          {Icon ? <Icon size={17} color={palette.fg} strokeWidth={2.4} /> : null}
          <AppText
            style={[
              styles.buttonLabel,
              { color: palette.fg, fontSize: metrics.fontSize },
              textStyle,
            ]}>
            {label}
          </AppText>
          {IconRight ? <IconRight size={17} color={palette.fg} strokeWidth={2.4} /> : null}
        </>
      )}
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconComponent;
  onPress?: () => void;
  variant?: 'light' | 'dark' | 'glass' | 'ghost' | 'gold';
  size?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon: Icon,
  onPress,
  variant = 'light',
  size = 42,
  accessibilityLabel,
  style,
}: IconButtonProps) {
  const palette = {
    light: { bg: colors.surface, fg: colors.ink, border: colors.line },
    dark: { bg: colors.navy, fg: colors.white, border: colors.navy },
    glass: { bg: 'rgba(255,255,255,0.12)', fg: colors.white, border: 'rgba(255,255,255,0.16)' },
    ghost: { bg: 'transparent', fg: colors.ink, border: 'transparent' },
    gold: { bg: colors.goldSoft, fg: colors.goldDeep, border: 'rgba(201,162,39,0.2)' },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: pressed ? 0.72 : 1,
        },
        style,
      ]}>
      <Icon size={size * 0.44} color={palette.fg} strokeWidth={2.2} />
    </Pressable>
  );
}

export interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  icon?: IconComponent;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  prefix?: string;
  required?: boolean;
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, InputProps>(function Input(
  {
    label,
    hint,
    error,
    icon: Icon,
    rightElement,
    containerStyle,
    inputStyle,
    prefix,
    required,
    secureTextEntry,
    multiline,
    style,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const secure = secureTextEntry && !reveal;

  return (
    <View style={[styles.inputContainer, containerStyle]}>
      {label ? (
        <View style={styles.inputLabelRow}>
          <AppText variant="label">
            {label}
            {required ? <AppText color={colors.coral}> *</AppText> : null}
          </AppText>
        </View>
      ) : null}
      <View
        style={[
          styles.inputShell,
          multiline && styles.inputShellMultiline,
          focused && styles.inputShellFocused,
          error && styles.inputShellError,
          props.editable === false && { backgroundColor: colors.surfaceAlt },
        ]}>
        {Icon ? <Icon size={18} color={focused ? colors.emerald : colors.muted} strokeWidth={2} /> : null}
        {prefix ? (
          <AppText variant="bodyStrong" color={colors.muted}>
            {prefix}
          </AppText>
        ) : null}
        <TextInput
          ref={ref}
          {...props}
          secureTextEntry={secure}
          multiline={multiline}
          placeholderTextColor={colors.muted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
            inputStyle,
            style,
          ]}
        />
        {secureTextEntry ? (
          <Pressable onPress={() => setReveal((value) => !value)} hitSlop={10}>
            {reveal ? (
              <EyeOff size={18} color={colors.muted} />
            ) : (
              <Eye size={18} color={colors.muted} />
            )}
          </Pressable>
        ) : (
          rightElement
        )}
      </View>
      {error ? (
        <View style={styles.inputMessageRow}>
          <AlertCircle size={13} color={colors.coral} strokeWidth={2.2} />
          <AppText variant="caption" color={colors.coral} style={styles.inputMessage}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="caption" style={styles.inputHint}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DatePickerFieldProps {
  label?: string;
  required?: boolean;
  /** ISO date string (YYYY-MM-DD) or empty string. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string | null;
  minimumDate?: Date;
  maximumDate?: Date;
  containerStyle?: StyleProp<ViewStyle>;
}

export function DatePickerField({
  label,
  required,
  value,
  onChange,
  placeholder = 'Select a date',
  hint,
  error,
  minimumDate,
  maximumDate,
  containerStyle,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Date>(() =>
    value ? new Date(`${value}T00:00:00`) : new Date(),
  );

  const labelRow = label ? (
    <View style={styles.inputLabelRow}>
      <AppText variant="label">
        {label}
        {required ? <AppText color={colors.coral}> *</AppText> : null}
      </AppText>
    </View>
  ) : null;

  const messageRow =
    hint || error ? (
      <View style={styles.inputMessageRow}>
        {error ? <AlertCircle size={12} color={colors.coral} /> : null}
        <AppText variant="caption" color={error ? colors.coral : colors.muted} style={styles.inputMessage}>
          {error ?? hint}
        </AppText>
      </View>
    ) : null;

  // Web has no native picker; fall back to the plain text input.
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.inputContainer, containerStyle]}>
        {labelRow}
        <Input
          value={value}
          onChangeText={(text) => onChange(text)}
          placeholder="YYYY-MM-DD"
          error={error ?? undefined}
        />
        {messageRow}
      </View>
    );
  }

  const DateTimePicker = require('@react-native-community/datetimepicker').default;

  return (
    <View style={[styles.inputContainer, containerStyle]}>
      {labelRow}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setTemp(value ? new Date(`${value}T00:00:00`) : new Date());
          setOpen(true);
        }}>
        <View style={[styles.inputShell, error && styles.inputShellError]}>
          <CalendarDays size={18} color={colors.muted} strokeWidth={2} />
          <AppText variant="body" color={value ? colors.ink : colors.muted} style={{ flex: 1 }}>
            {value ? formatDate(value, 'medium') : placeholder}
          </AppText>
        </View>
      </Pressable>
      {messageRow}
      {open ? (
        Platform.OS === 'ios' ? (
          <View style={{ gap: 4 }}>
            <DateTimePicker
              value={temp}
              mode="date"
              display="spinner"
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              onChange={(_event: unknown, date?: Date) => {
                if (date) setTemp(date);
              }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg }}>
              <Pressable hitSlop={8} onPress={() => setOpen(false)}>
                <AppText variant="bodyStrong" color={colors.muted}>
                  Cancel
                </AppText>
              </Pressable>
              <Pressable
                hitSlop={8}
                onPress={() => {
                  setOpen(false);
                  onChange(toISODate(temp));
                }}>
                <AppText variant="bodyStrong" color={colors.emeraldDeep}>
                  Done
                </AppText>
              </Pressable>
            </View>
          </View>
        ) : (
          <DateTimePicker
            value={temp}
            mode="date"
            display="default"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(event: { type?: string }, date?: Date) => {
              setOpen(false);
              if (event.type === 'set' && date) onChange(toISODate(date));
            }}
          />
        )
      ) : null}
    </View>
  );
}

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  background?: string;
  borderColor?: string;
}

export function Card({
  children,
  onPress,
  style,
  padded = true,
  background = colors.surface,
  borderColor = colors.line,
}: CardProps) {
  const cardStyle = [
    styles.card,
    padded && styles.cardPadding,
    { backgroundColor: background, borderColor },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.88 }]}>
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

export type BadgeTone = 'emerald' | 'gold' | 'coral' | 'navy' | 'neutral' | 'blue';

const badgePalette: Record<BadgeTone, { bg: string; fg: string }> = {
  emerald: { bg: colors.emeraldSoft, fg: colors.emeraldDeep },
  gold: { bg: colors.goldSoft, fg: colors.goldDeep },
  coral: { bg: colors.coralSoft, fg: colors.coral },
  navy: { bg: '#E7EDF2', fg: colors.navy },
  neutral: { bg: '#F1EDE4', fg: colors.inkSoft },
  blue: { bg: colors.blueSoft, fg: colors.blue },
};

export function Badge({
  label,
  tone = 'neutral',
  dot,
  icon: Icon,
  mono,
  size = 'md',
  style,
}: {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
  icon?: IconComponent;
  mono?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}) {
  const palette = badgePalette[tone];
  return (
    <View
      style={[
        styles.badge,
        size === 'sm' && styles.badgeSmall,
        { backgroundColor: palette.bg },
        style,
      ]}>
      {dot ? <View style={[styles.badgeDot, { backgroundColor: palette.fg }]} /> : null}
      {Icon ? <Icon size={size === 'sm' ? 10 : 12} color={palette.fg} strokeWidth={2.6} /> : null}
      <AppText
        variant={mono ? 'mono' : 'label'}
        color={palette.fg}
        style={[styles.badgeLabel, size === 'sm' && { fontSize: 10 }, mono && { letterSpacing: 0.5 }]}>
        {label}
      </AppText>
    </View>
  );
}

const avatarPalettes = [
  { bg: colors.emeraldSoft, fg: colors.emeraldDeep },
  { bg: colors.goldSoft, fg: colors.goldDeep },
  { bg: colors.blueSoft, fg: colors.blue },
  { bg: '#F0E6F2', fg: '#70447A' },
  { bg: colors.coralSoft, fg: colors.coral },
];

export function Avatar({
  name,
  size = 46,
  square,
  imageUrl,
  toneIndex,
}: {
  name: string;
  size?: number;
  square?: boolean;
  imageUrl?: string | null;
  toneIndex?: number;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  const index =
    toneIndex ??
    name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatarPalettes.length;
  const palette = avatarPalettes[index];

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: square ? size * 0.28 : size / 2,
          backgroundColor: palette.bg,
        },
      ]}>
      {imageUrl ? (
        <View style={styles.avatarImagePlaceholder} />
      ) : (
        <AppText
          style={{
            fontFamily: fonts.semibold,
            fontSize: size * 0.34,
            color: palette.fg,
            letterSpacing: 0.4,
          }}>
          {initials}
        </AppText>
      )}
    </View>
  );
}

export function ProgressBar({
  value,
  color = colors.emerald,
  trackColor = colors.canvasDeep,
  height = 8,
  style,
}: {
  value: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: trackColor }, style]}>
      <View
        style={{
          width: `${clamped}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'emerald',
  caption,
  dark,
  compact,
  style,
}: {
  label: string;
  value: string;
  icon: IconComponent;
  tone?: BadgeTone;
  caption?: string;
  dark?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = badgePalette[tone];
  return (
    <View
      style={[
        styles.statCard,
        compact && styles.statCardCompact,
        {
          backgroundColor: dark ? colors.navySoft : colors.surface,
          borderColor: dark ? 'rgba(255,255,255,0.08)' : colors.line,
        },
        style,
      ]}>
      <View style={[styles.statIcon, { backgroundColor: dark ? 'rgba(255,255,255,0.08)' : palette.bg }]}>
        <Icon size={compact ? 15 : 17} color={dark ? colors.gold : palette.fg} strokeWidth={2.2} />
      </View>
      <AppText
        variant={compact ? 'amountSmall' : 'h2'}
        color={dark ? colors.white : colors.ink}
        style={styles.statValue}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="caption" color={dark ? 'rgba(255,255,255,0.58)' : colors.muted}>
        {label}
      </AppText>
      {caption ? (
        <AppText variant="caption" color={dark ? colors.gold : colors.emerald} style={{ marginTop: 2 }}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search clients, tags, phone…',
  onSubmitEditing,
  autoFocus,
  style,
  rightElement,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  rightElement?: React.ReactNode;
}) {
  return (
    <View style={[styles.searchBar, style]}>
      <Search size={18} color={colors.muted} strokeWidth={2.2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        onSubmitEditing={onSubmitEditing}
        returnKeyType="search"
        autoFocus={autoFocus}
        style={[
          styles.searchInput,
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
        ]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <X size={16} color={colors.muted} />
        </Pressable>
      ) : (
        rightElement
      )}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon: Icon,
  tone = 'emerald',
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconComponent;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = badgePalette[tone];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: colors.navy, borderColor: colors.navy }
          : { backgroundColor: colors.surface, borderColor: colors.line },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {Icon ? (
        <Icon size={13} color={selected ? colors.gold : palette.fg} strokeWidth={2.4} />
      ) : null}
      <AppText
        variant="label"
        color={selected ? colors.white : colors.inkSoft}
        style={{ fontSize: 12 }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segmented, style]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}>
            <AppText
              variant="label"
              color={selected ? colors.ink : colors.muted}
              style={{ fontSize: 12 }}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({
  title,
  eyebrow,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  eyebrow?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <AppText variant="eyebrow">{eyebrow}</AppText> : null}
        <AppText variant="h3">{title}</AppText>
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} style={styles.sectionAction} hitSlop={6}>
          <AppText variant="label" color={colors.emerald}>
            {actionLabel}
          </AppText>
          <ChevronRight size={14} color={colors.emerald} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  actionLabel,
  onAction,
  compact,
}: {
  icon: IconComponent;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.emptyState, compact && { paddingVertical: spacing.xxl }]}>
      <View style={styles.emptyIcon}>
        <Icon size={24} color={colors.emerald} strokeWidth={1.9} />
      </View>
      <AppText variant="h3" align="center">
        {title}
      </AppText>
      <AppText variant="small" align="center" color={colors.muted} style={styles.emptyMessage}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} size="sm" variant="secondary" />
      ) : null}
    </View>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  scroll = true,
  footer,
  maxHeight = '88%',
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
  maxHeight?: `${number}%`;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View style={[styles.sheet, { maxHeight }]}>
          <View style={styles.sheetHandle} />
          {title ? (
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <AppText variant="h2">{title}</AppText>
                {subtitle ? (
                  <AppText variant="caption" style={{ marginTop: 2 }}>
                    {subtitle}
                  </AppText>
                ) : null}
              </View>
              <IconButton icon={X} onPress={onClose} variant="light" size={36} />
            </View>
          ) : null}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}>
            {scroll ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sheetContent}>
                {children}
              </ScrollView>
            ) : (
              <View style={[styles.sheetContent, { flex: 1 }]}>{children}</View>
            )}
          </KeyboardAvoidingView>
          {footer ? (
            <View style={[styles.sheetFooter, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
              {footer}
            </View>
          ) : (
            <View style={{ height: Math.max(insets.bottom, spacing.lg) }} />
          )}
        </View>
      </View>
    </Modal>
  );
}

export function FAB({
  onPress,
  label,
  icon: Icon = Plus,
  bottomOffset = TAB_BAR_SPACE,
}: {
  onPress: () => void;
  label?: string;
  icon?: IconComponent;
  bottomOffset?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? 'Add'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        label ? styles.fabWithLabel : styles.fabRound,
        { bottom: bottomOffset, opacity: pressed ? 0.86 : 1 },
      ]}>
      <Icon size={22} color={colors.navy} strokeWidth={2.6} />
      {label ? (
        <AppText variant="bodyStrong" color={colors.navy} style={{ fontSize: 14 }}>
          {label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

export function Logo({
  variant = 'dark',
  compact,
}: {
  variant?: 'dark' | 'light';
  compact?: boolean;
}) {
  const fg = variant === 'dark' ? colors.ink : colors.white;
  const sub = variant === 'dark' ? colors.muted : 'rgba(255,255,255,0.58)';
  return (
    <View style={styles.logo}>
      <View
        style={[
          styles.logoMark,
          {
            backgroundColor: variant === 'dark' ? colors.navy : colors.gold,
          },
        ]}>
        <Compass
          size={compact ? 18 : 21}
          color={variant === 'dark' ? colors.gold : colors.navy}
          strokeWidth={2.1}
        />
      </View>
      <View>
        <AppText variant="brand" color={fg} style={compact ? { fontSize: 20 } : null}>
          Steadfast Tech
        </AppText>
        {!compact ? (
          <AppText variant="eyebrow" color={sub} style={{ fontSize: 8, letterSpacing: 1.8 }}>
            Travel operations
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export function LoadingView({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.loadingView}>
      <ActivityIndicator size="large" color={colors.emerald} />
      <AppText variant="small" color={colors.muted}>
        {label}
      </AppText>
    </View>
  );
}

export function ErrorView({
  message,
  onRetry,
  title = 'Something went wrong',
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.coralSoft }]}>
        <AlertCircle size={24} color={colors.coral} strokeWidth={2} />
      </View>
      <AppText variant="h3" align="center">
        {title}
      </AppText>
      <AppText variant="small" align="center" color={colors.muted} style={styles.emptyMessage}>
        {message}
      </AppText>
      {onRetry ? (
        <Button label="Try again" onPress={onRetry} size="sm" variant="secondary" icon={RefreshCw} />
      ) : null}
    </View>
  );
}

export function KeyValue({
  label,
  value,
  icon: Icon,
  last,
  valueColor,
}: {
  label: string;
  value: string;
  icon?: IconComponent;
  last?: boolean;
  valueColor?: string;
}) {
  return (
    <View style={[styles.keyValue, !last && styles.keyValueBorder]}>
      <View style={styles.keyValueLabel}>
        {Icon ? <Icon size={15} color={colors.muted} strokeWidth={2} /> : null}
        <AppText variant="small" color={colors.muted}>
          {label}
        </AppText>
      </View>
      <AppText variant="bodyStrong" color={valueColor ?? colors.ink} style={styles.keyValueValue}>
        {value}
      </AppText>
    </View>
  );
}

export function Skeleton({
  width = '100%',
  height = 16,
  radius: borderRadius = radius.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.85, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius, backgroundColor: colors.canvasDeep, opacity },
        style,
      ]}
    />
  );
}

export function ChoiceRow({
  label,
  description,
  selected,
  onPress,
  icon: Icon,
  badge,
}: {
  label: string;
  description?: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconComponent;
  badge?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.choiceRow,
        selected && styles.choiceRowSelected,
        pressed && { opacity: 0.85 },
      ]}>
      {Icon ? (
        <View style={[styles.choiceIcon, selected && { backgroundColor: colors.emeraldSoft }]}>
          <Icon size={18} color={selected ? colors.emerald : colors.muted} strokeWidth={2.2} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{label}</AppText>
        {description ? (
          <AppText variant="caption" style={{ marginTop: 1 }}>
            {description}
          </AppText>
        ) : null}
      </View>
      {badge ? <Badge label={badge} tone={selected ? 'emerald' : 'neutral'} size="sm" /> : null}
      <View style={[styles.choiceCheck, selected && styles.choiceCheckSelected]}>
        {selected ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  horizontalPadding: { paddingHorizontal: spacing.xl },
  pageHeader: { paddingTop: spacing.md, paddingBottom: spacing.lg, gap: 3 },
  pageHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  pageHeaderAction: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  fullWidth: { width: '100%' },
  buttonLabel: { fontFamily: fonts.semibold, letterSpacing: 0.1 },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  inputContainer: { gap: 6 },
  inputLabelRow: { flexDirection: 'row', alignItems: 'center' },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  inputShellMultiline: { alignItems: 'flex-start', paddingVertical: spacing.md },
  inputShellFocused: { borderColor: colors.emerald, backgroundColor: colors.white },
  inputShellError: { borderColor: colors.coral, backgroundColor: '#FFFDFC' },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
    minHeight: 24,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  inputMessageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  inputMessage: { flex: 1 },
  inputHint: { marginTop: 1 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    ...shadows.card,
  },
  cardPadding: { padding: spacing.lg },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeSmall: { paddingHorizontal: 7, paddingVertical: 3 },
  badgeDot: { width: 5, height: 5, borderRadius: 3 },
  badgeLabel: { fontSize: 11, lineHeight: 14 },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImagePlaceholder: { flex: 1, width: '100%', backgroundColor: colors.canvasDeep },
  statCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: 2,
    ...shadows.soft,
  },
  statCardCompact: { padding: spacing.md, gap: 1 },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  statValue: { marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.canvasDeep,
    borderRadius: radius.md,
    padding: 3,
    gap: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  segmentSelected: { backgroundColor: colors.surface, ...shadows.soft },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 2 },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.emeraldFaint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyMessage: { maxWidth: 280, marginBottom: spacing.sm },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    overflow: 'hidden',
    ...shadows.floating,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    alignSelf: 'center',
    marginTop: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  sheetFooter: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.canvas,
  },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    ...shadows.floating,
  },
  fabRound: { width: 58, height: 58, borderRadius: 29 },
  fabWithLabel: { height: 52, borderRadius: 26, paddingHorizontal: spacing.xl },
  divider: { height: 1, backgroundColor: colors.line, width: '100%' },
  logo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logoMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingView: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.canvas,
  },
  keyValue: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  keyValueBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  keyValueLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyValueValue: { flexShrink: 1, textAlign: 'right' },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  choiceRowSelected: { borderColor: colors.emerald, backgroundColor: colors.emeraldFaint },
  choiceIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.canvasDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCheckSelected: { backgroundColor: colors.emerald, borderColor: colors.emerald },
});
