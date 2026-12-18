<?php

namespace App\Console\Commands;

use App\Models\NabrollTransaction;
use App\Services\NabrollApiV2;
use Illuminate\Console\Command;

class NabrollReconcileCommand extends Command
{
    /**
     * Status mapping: NABRoll v2 status => local NabrollTransaction status.
     */
    private const STATUS_MAP = [
        'SUCCESSFUL' => NabrollTransaction::STATUS_SUCCESSFUL,
        'COMPLETED' => NabrollTransaction::STATUS_SUCCESSFUL,
        'PENDING' => NabrollTransaction::STATUS_INITIATED,
        'FAILED' => NabrollTransaction::STATUS_FAILED,
        'INVALID' => NabrollTransaction::STATUS_FAILED,
    ];

    protected $signature = 'nabroll:reconcile
        {--from= : Start date (Y-m-d), defaults to 7 days ago}
        {--to= : End date (Y-m-d), defaults to today}
        {--pages=10 : Max collection pages to pull (100 per page)}';

    protected $description = 'Compare NABRoll v2 collections against the local nabroll_transactions ledger';

    public function handle(NabrollApiV2 $nabroll): int
    {
        if (! config('services.nabroll.api_key') || ! config('services.nabroll.api_secret')) {
            $this->error('NABRoll v2 credentials not configured — set NABROLL_API_KEY and NABROLL_API_SECRET.');

            return self::FAILURE;
        }

        $from = $this->option('from') ?? now()->subDays(7)->toDateString();
        $to = $this->option('to') ?? now()->toDateString();
        $maxPages = max(1, (int) $this->option('pages'));

        $login = $nabroll->loginM2M();
        if (! ($login['success'] ?? false)) {
            $this->error('M2M login failed: '.($login['message'] ?? 'unknown error'));

            return self::FAILURE;
        }
        $this->info("Authenticated (m2m). Reconciling {$from} → {$to}");

        // ── Pull gateway collections ──────────────────────────────────────
        $collections = [];
        for ($page = 1; $page <= $maxPages; $page++) {
            $res = $nabroll->listCollections(['from' => $from, 'to' => $to], $page, 100);

            if (! ($res['success'] ?? false)) {
                $this->error('listCollections failed (page '.$page.'): '.($res['message'] ?? 'unknown error'));

                return self::FAILURE;
            }

            $items = $res['data']['items'] ?? $res['data'] ?? [];

            if (! is_array($items) || $items === []) {
                break;
            }

            foreach ($items as $item) {
                $collections[] = $item;
            }

            if (count($items) < 100) {
                break;
            }
        }
        $this->info('Gateway collections pulled: '.count($collections));

        // ── Index local ledger by reference ───────────────────────────────
        $local = NabrollTransaction::query()
            ->whereBetween('created_at', [$from.' 00:00:00', $to.' 23:59:59'])
            ->get()
            ->mapWithKeys(fn (NabrollTransaction $t) => array_fill_keys(
                array_filter([$t->payer_ref, $t->transaction_ref]),
                $t,
            ));

        $issues = 0;

        // ── Gateway → ledger ──────────────────────────────────────────────
        foreach ($collections as $item) {
            $ref = $item['pay_ref'] ?? $item['payment_ref'] ?? $item['reference'] ?? $item['payer_ref'] ?? null;

            if ($ref === null) {
                continue;
            }

            $tx = $local[$ref] ?? null;

            if ($tx === null) {
                $this->warn("UNREPORTED  {$ref}  ".($item['status'] ?? '?').'  '.($item['amount'] ?? '?').'  (not in local ledger)');
                $issues++;

                continue;
            }

            $gwStatus = self::STATUS_MAP[strtoupper((string) ($item['status'] ?? ''))] ?? null;
            $gwAmount = (float) ($item['amount'] ?? 0);
            $amountDelta = abs($gwAmount - (float) $tx->amount);

            if ($gwStatus !== null && $gwStatus !== $tx->status) {
                $this->warn("STATUS      {$ref}  gateway={$gwStatus} local={$tx->status}");
                $issues++;
            } elseif ($amountDelta > 0.01) {
                $this->warn("AMOUNT      {$ref}  gateway={$gwAmount} local={$tx->amount}");
                $issues++;
            }
        }

        // ── Ledger → gateway (initiated locally, never seen by gateway) ──
        $gatewayRefs = collect($collections)
            ->map(fn ($item) => $item['pay_ref'] ?? $item['payment_ref'] ?? $item['reference'] ?? $item['payer_ref'] ?? null)
            ->filter()
            ->all();

        foreach ($local as $tx) {
            $known = in_array($tx->payer_ref, $gatewayRefs, true)
                || in_array($tx->transaction_ref, $gatewayRefs, true);

            if (! $known && $tx->status === NabrollTransaction::STATUS_SUCCESSFUL) {
                $this->warn("LOCAL_ONLY  {$tx->transaction_ref}  successful locally, not in gateway collections");
                $issues++;
            }
        }

        if ($issues === 0) {
            $this->info('Reconciliation clean — no discrepancies found.');
        } else {
            $this->error("{$issues} discrepancy(ies) found.");
        }

        return $issues === 0 ? self::SUCCESS : self::FAILURE;
    }
}
