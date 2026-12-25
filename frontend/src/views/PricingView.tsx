import React, { useEffect, useRef, useState } from 'react';
import type { PlanInfo, PlanTier, SessionPlanResponse } from '../types/uvd';

const FALLBACK_PLANS: PlanInfo[] = [
  {
    id: 'free',
    name: 'Free',
    max_file_size_bytes: 2 * 1024 * 1024 * 1024,
    max_file_size_label: '2 GB',
    max_duration_seconds: 10800,
    max_duration_label: '3 hours',
    retention_label: '30 min',
    max_playlist_items: 5,
    price_inr: 0,
    price_usd: 0,
  },
  {
    id: 'pro',
    name: 'Pro',
    max_file_size_bytes: 3 * 1024 * 1024 * 1024,
    max_file_size_label: '3 GB',
    max_duration_seconds: 14400,
    max_duration_label: '4 hours',
    retention_label: '1 hour',
    max_playlist_items: 15,
    price_inr: 25,
    price_usd: 0.49,
  },
  {
    id: 'ultra',
    name: 'Ultra',
    max_file_size_bytes: 5 * 1024 * 1024 * 1024,
    max_file_size_label: '5 GB',
    max_duration_seconds: 21600,
    max_duration_label: '6 hours',
    retention_label: '3 hours',
    max_playlist_items: 30,
    price_inr: 50,
    price_usd: 0.99,
  },
];

export function PricingView({
  planState,
  suggestedPlan,
  limitReason,
  onSelectPlan,
  onBackToDownloader,
}: {
  planState: SessionPlanResponse | null;
  suggestedPlan?: PlanTier | null;
  limitReason?: string | null;
  onSelectPlan: (plan: PlanTier) => Promise<void>;
  onBackToDownloader: () => void;
}) {
  const plans = planState?.all_plans?.length ? planState.all_plans : FALLBACK_PLANS;
  const activePlan = planState?.active_plan || 'free';

  const [selectedCheckout, setSelectedCheckout] = useState<PlanTier | null>(
    suggestedPlan && suggestedPlan !== 'free' ? suggestedPlan : null,
  );
  const [yearly, setYearly] = useState(false);
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [activating, setActivating] = useState(false);
  const billSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (suggestedPlan && suggestedPlan !== 'free') {
      setSelectedCheckout(suggestedPlan);
    } else if (!suggestedPlan) {
      setSelectedCheckout(null);
    }
  }, [suggestedPlan]);

  const checkoutPlan = selectedCheckout
    ? plans.find((p) => p.id === selectedCheckout) || null
    : null;
  const basePrice = checkoutPlan
    ? currency === 'INR'
      ? yearly
        ? Math.round(checkoutPlan.price_inr * 12 * 0.8)
        : checkoutPlan.price_inr
      : yearly
        ? Number((checkoutPlan.price_usd * 12 * 0.8).toFixed(2))
        : checkoutPlan.price_usd
    : 0;

  const taxRate = 0.18;
  const taxAmount =
    currency === 'INR'
      ? Math.round(basePrice * taxRate)
      : Number((basePrice * taxRate).toFixed(2));
  const totalAmount =
    currency === 'INR'
      ? basePrice + taxAmount
      : Number((basePrice + taxAmount).toFixed(2));

  const handleChoosePaidPlan = (tier: PlanTier) => {
    setSelectedCheckout(tier);
    window.setTimeout(() => {
      billSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const formatMoney = (val: number) =>
    currency === 'INR' ? `₹${val.toLocaleString('en-IN')}` : `$${val.toFixed(2)}`;

  const handleActivate = async (tier: PlanTier) => {
    setActivating(true);
    try {
      await onSelectPlan(tier);
    } finally {
      setActivating(false);
    }
  };

  return (
    <section className="flex flex-col gap-gutter-lg">
      {/* Limit Upgrade Context Banner */}
      {limitReason && (
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-chart-amber/60 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-headline-md text-chart-amber shrink-0" aria-hidden="true">
              workspace_premium
            </span>
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Upgrade Required for This File Size / Playlist
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {limitReason}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToDownloader}
            className="clay-pill px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
          >
            Back to Downloader
          </button>
        </article>
      )}

      {/* Header + Billing & Currency Switchers */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              UVD Download Plans &amp; Limits
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-mono text-mono-sm uppercase">
              Active: {activePlan}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            All files up to 2 GB download free with 30 min file retention. Upgrade to Pro (3 GB) or Ultra (5 GB) for larger files, longer retention, and bigger playlists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Currency toggle */}
          <div className="inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low p-1 border border-light-outline-variant dark:border-dark-outline-variant">
            {(['INR', 'USD'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={
                  currency === c
                    ? 'px-3 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm font-label text-label-sm'
                    : 'px-3 py-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm'
                }
              >
                {c === 'INR' ? '₹ INR' : '$ USD'}
              </button>
            ))}
          </div>

          {/* Monthly / Yearly toggle */}
          <div className="inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low p-1 border border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={
                !yearly
                  ? 'px-3 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm font-label text-label-sm'
                  : 'px-3 py-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm'
              }
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={
                yearly
                  ? 'px-3 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm font-label text-label-sm'
                  : 'px-3 py-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm'
              }
            >
              Yearly (-20%)
            </button>
          </div>
        </div>
      </article>

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        {plans.map((plan) => {
          const isCurrent = activePlan === plan.id;
          const isRecommended = plan.id === 'pro';
          const isUltra = plan.id === 'ultra';
          const isSelectedForBill = selectedCheckout === plan.id;
          const displayPrice =
            currency === 'INR'
              ? yearly
                ? Math.round(plan.price_inr * 0.8)
                : plan.price_inr
              : yearly
                ? Number((plan.price_usd * 0.8).toFixed(2))
                : plan.price_usd;

          return (
            <article
              key={plan.id}
              className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-xl p-6 flex flex-col justify-between gap-5 border-2 transition-all ${
                isSelectedForBill
                  ? 'border-light-primary dark:border-dark-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`material-symbols-outlined text-title-lg ${
                        isUltra
                          ? 'text-chart-coral'
                          : isRecommended
                            ? 'text-light-primary dark:text-dark-primary'
                            : 'text-chart-emerald'
                      }`}
                      aria-hidden="true"
                    >
                      {isUltra ? 'bolt' : isRecommended ? 'workspace_premium' : 'check_circle'}
                    </span>
                    <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      {plan.name} Plan
                    </h3>
                  </div>
                  {isRecommended && (
                    <span className="px-2.5 py-0.5 rounded-full bg-chart-amber/15 text-chart-amber font-label text-label-sm">
                      Beta
                    </span>
                  )}
                  {isUltra && (
                    <span className="px-2.5 py-0.5 rounded-full bg-chart-amber/15 text-chart-amber font-label text-label-sm">
                      Beta · Max 5 GB
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-headline text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {formatMoney(displayPrice)}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {plan.price_inr === 0 ? 'forever' : '/ month'}
                  </span>
                </div>

                <ul className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                  <li className="flex items-center justify-between font-body text-body-md">
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Max File Size
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {plan.max_file_size_label}
                    </span>
                  </li>
                  <li className="flex items-center justify-between font-body text-body-md">
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Server File Retention
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {plan.retention_label}
                    </span>
                  </li>
                  <li className="flex items-center justify-between font-body text-body-md">
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Playlist Batch Limit
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {plan.max_playlist_items} videos
                    </span>
                  </li>
                  <li className="flex items-center justify-between font-body text-body-md">
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Max Video Length
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {plan.max_duration_label}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                {plan.id === 'free' ? (
                  <button
                    type="button"
                    disabled={isCurrent || activating}
                    onClick={() => handleActivate('free')}
                    className="clay-pill w-full py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg disabled:opacity-60"
                  >
                    {isCurrent ? 'Current Active Plan' : 'Switch to Free'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleChoosePaidPlan(plan.id)}
                    className={`w-full py-2.5 rounded-DEFAULT font-label text-label-lg ${
                      isSelectedForBill
                        ? 'clay-btn-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'clay-pill bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Plan (View Bill)'
                      : isSelectedForBill
                        ? `Selected ${plan.name} · Viewing Bill`
                        : `Select ${plan.name} Plan (Beta)`}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Plan Billing Summary (Beta Phase — shown only when Pro or Ultra is selected, no QR code) */}
      {checkoutPlan && (
        <article
          ref={billSectionRef}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {checkoutPlan.name} Plan — Billing Summary
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Itemized price breakdown for {checkoutPlan.name} Plan ({checkoutPlan.max_file_size_label} / {checkoutPlan.retention_label} retention)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-chart-amber/15 text-chart-amber font-label text-label-sm">
                Beta Phase
              </span>
              <button
                type="button"
                onClick={() => setSelectedCheckout(null)}
                aria-label="Close payment bill"
                className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-lg p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-2.5">
            <div className="flex items-center justify-between font-body text-body-md">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                UVD {checkoutPlan.name} Plan ({yearly ? 'Annual, -20%' : 'Monthly'})
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatMoney(basePrice)}
              </span>
            </div>
            <div className="flex items-center justify-between font-body text-body-md">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Allowance Included
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {checkoutPlan.max_file_size_label} max · {checkoutPlan.retention_label} retention · {checkoutPlan.max_playlist_items} playlist items
              </span>
            </div>
            <div className="flex items-center justify-between font-body text-body-md">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Estimated GST / Tax (18%)
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatMoney(taxAmount)}
              </span>
            </div>
            <div className="pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <span className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Total Price
              </span>
              <span className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {formatMoney(totalAmount)}
              </span>
            </div>
          </div>

          <div
            role="status"
            className="rounded-lg p-4 bg-chart-amber/10 dark:bg-chart-amber/15 border border-chart-amber/50 flex items-start gap-3"
          >
            <span className="material-symbols-outlined text-title-lg text-chart-amber shrink-0" aria-hidden="true">
              construction
            </span>
            <div className="flex flex-col gap-1">
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Pro &amp; Ultra Plans are currently in Beta Phase
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Online checkout and paid upgrades are not active yet during Beta. You can continue downloading free up to 2 GB without interruption while Pro and Ultra billing is finalized.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-body-md text-chart-amber" aria-hidden="true">
                schedule
              </span>
              <span>Purchases Coming Soon (Beta)</span>
            </span>
            <button
              type="button"
              onClick={onBackToDownloader}
              className="clay-pill px-4 py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary"
            >
              Back to Downloader
            </button>
          </div>
        </article>
      )}
    </section>
  );
}
