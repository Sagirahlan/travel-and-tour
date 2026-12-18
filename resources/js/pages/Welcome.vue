<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowRight,
    BadgeCheck,
    Compass,
    QrCode,
    ShieldCheck,
    Wallet,
} from '@lucide/vue';
import { dashboard, login, register } from '@/routes';
</script>

<template>
    <Head title="Steadfast Tech · Travel Operations Portal" />

    <div
        class="min-h-screen bg-[#F7F3EA] text-[#10212F] dark:bg-[#07131F] dark:text-slate-100"
    >
        <header
            class="mx-auto flex max-w-6xl items-center justify-between px-6 py-5"
        >
            <div class="flex items-center gap-3">
                <div
                    class="flex size-10 items-center justify-center rounded-xl bg-[#0D1B2A] text-[#C9A227] shadow-sm"
                >
                    <Compass class="size-5" />
                </div>
                <div>
                    <p class="text-lg font-bold tracking-tight">Steadfast Tech</p>
                    <p
                        class="text-[10px] font-semibold tracking-widest text-muted-foreground uppercase"
                    >
                        Travel Operations Desk
                    </p>
                </div>
            </div>

            <nav class="flex items-center gap-3">
                <Link
                    v-if="$page.props.auth.user"
                    :href="dashboard()"
                    class="inline-flex items-center gap-2 rounded-lg bg-[#0E6B5C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0A4C42]"
                >
                    Open Desk
                    <ArrowRight class="size-4" />
                </Link>
                <template v-else>
                    <Link
                        :href="login()"
                        class="rounded-lg border border-[#D8CEBC] bg-white px-4 py-2 text-sm font-semibold text-[#10212F] transition hover:bg-[#FBF8F2] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                        Staff Sign In
                    </Link>
                    <Link
                        :href="register()"
                        class="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1B3046]"
                    >
                        Register
                    </Link>
                </template>
            </nav>
        </header>

        <main class="mx-auto max-w-6xl px-6 py-12 lg:py-20">
            <div class="grid items-center gap-12 lg:grid-cols-12">
                <div class="space-y-6 lg:col-span-7">
                    <span
                        class="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/35 bg-[#F6EBCB] px-3 py-1 text-xs font-semibold text-[#A17F14]"
                    >
                        <ShieldCheck class="size-3.5" />
                        Nigerian Travel &amp; Pilgrimage Back-Office
                    </span>
                    <h1
                        class="text-4xl font-bold tracking-tight text-[#10212F] sm:text-5xl dark:text-white"
                    >
                        One unified desk for KYC, Naira ledgers, and manifest tags.
                    </h1>
                    <p
                        class="max-w-xl text-base leading-relaxed text-[#3A4E5E] dark:text-slate-300"
                    >
                        Built for Umrah, Hajj, Safari, Honeymoon, Holiday, and
                        Corporate operations. Enforce the mandatory 30% deposit
                        gate, verify NINs against duplicates, generate QR
                        manifest tags, and collect online or desk payments in
                        NGN.
                    </p>
                    <div class="flex flex-wrap items-center gap-3 pt-2">
                        <Link
                            :href="$page.props.auth.user ? dashboard() : login()"
                            class="inline-flex items-center gap-2 rounded-xl bg-[#0E6B5C] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0A4C42]"
                        >
                            {{
                                $page.props.auth.user
                                    ? 'Go to Operations Dashboard'
                                    : 'Sign in to Staff Portal'
                            }}
                            <ArrowRight class="size-4" />
                        </Link>
                    </div>
                </div>

                <div class="space-y-4 lg:col-span-5">
                    <div
                        class="rounded-2xl bg-[#0D1B2A] p-6 text-white shadow-xl"
                    >
                        <p
                            class="text-[11px] font-semibold tracking-widest text-[#C9A227] uppercase"
                        >
                            Enforced Gatekeeper Rules
                        </p>
                        <div class="mt-5 space-y-4">
                            <div class="flex items-start gap-3">
                                <div
                                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]"
                                >
                                    <BadgeCheck class="size-5" />
                                </div>
                                <div>
                                    <p class="text-sm font-semibold">
                                        Duplicate NIN Prevention
                                    </p>
                                    <p class="text-xs text-white/65">
                                        Live validation checks prevent duplicate
                                        registrations across active records.
                                    </p>
                                </div>
                            </div>
                            <div class="flex items-start gap-3">
                                <div
                                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]"
                                >
                                    <Wallet class="size-5" />
                                </div>
                                <div>
                                    <p class="text-sm font-semibold">
                                        Mandatory 30% Deposit Floor
                                    </p>
                                    <p class="text-xs text-white/65">
                                        Manifest tags stay locked until the
                                        initial deposit threshold clears via
                                        NABRoll or desk remittance.
                                    </p>
                                </div>
                            </div>
                            <div class="flex items-start gap-3">
                                <div
                                    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]"
                                >
                                    <QrCode class="size-5" />
                                </div>
                                <div>
                                    <p class="text-sm font-semibold">
                                        Sequence Tag &amp; Audit Ledger
                                    </p>
                                    <p class="text-xs text-white/65">
                                        Generates verified sequence codes with
                                        QR payloads, printable receipts, and
                                        staff audit stamps.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    </div>
</template>
