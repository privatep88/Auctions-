import type { BidIncrementTier, FeeRule, AuctionType } from './types';

/**
 * Exact integer fils accounting (100 fils = 1 AED).
 * Eliminates floating-point precision drift across bidding, invoicing, and executive reporting.
 */
export function aedToFils(aed: number): number {
  return Math.round(aed * 100);
}

export function filsToAed(fils: number): number {
  return fils / 100;
}

/**
 * Always renders Western digits (0-9) with clear AED formatting in both Arabic and English UI.
 */
export function formatAED(fils: number, showDecimals = false): string {
  const aed = fils / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(aed);
  return `${formatted} AED`;
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-US').format(val);
}

export function getMinIncrementFils(currentBidFils: number, tiers: BidIncrementTier[]): number {
  for (const tier of tiers) {
    if (tier.upToFils === 0 || currentBidFils < tier.upToFils) {
      return tier.incrementFils;
    }
  }
  return aedToFils(1000);
}

export function selectApplicableFeeRule(
  feeRules: FeeRule[],
  categorySlug: string,
  auctionType: AuctionType
): FeeRule {
  const exact = feeRules.find(
    (r) => r.categorySlug === categorySlug && r.auctionType === auctionType
  );
  if (exact) return exact;
  const byCategory = feeRules.find(
    (r) => r.categorySlug === categorySlug && r.auctionType === 'all'
  );
  if (byCategory) return byCategory;
  const byAuction = feeRules.find(
    (r) => r.categorySlug === 'all' && r.auctionType === auctionType
  );
  if (byAuction) return byAuction;
  return (
    feeRules.find((r) => r.categorySlug === 'all' && r.auctionType === 'all') ||
    feeRules[0]
  );
}

export interface FeeBreakdownFils {
  hammerPriceFils: number;
  saaedCommissionFils: number;
  thirdPartyShareFils: number;
  platformFeeFils: number;
  adminFeeFils: number;
  forkliftFeeFils: number;
  transportFeeFils: number;
  additionalFeeFils: number;
  taxableFeesFils: number;
  vatFils: number;
  buyerTotalFils: number;
  netProviderPayoutFils: number;
  ruleName: { ar: string; en: string };
}

export function calculateFeeBreakdown(
  hammerPriceFils: number,
  rule: FeeRule,
  includeOptionalLogistics = false
): FeeBreakdownFils {
  const saaedCommissionFils = Math.round((hammerPriceFils * rule.saaedCommissionBps) / 10000);
  const thirdPartyShareFils = Math.round((hammerPriceFils * rule.thirdPartyShareBps) / 10000);
  const platformFeeFils = rule.platformFeeFils;
  const adminFeeFils = rule.postSaleAdminFeeFils;
  const forkliftFeeFils = includeOptionalLogistics ? rule.forkliftFeeFils : 0;
  const transportFeeFils = includeOptionalLogistics ? rule.transportFeeFils : 0;
  const additionalFeeFils = rule.additionalFeeFils;

  // UAE VAT (5%) applies to auction & service fees
  const taxableFeesFils =
    platformFeeFils +
    adminFeeFils +
    forkliftFeeFils +
    transportFeeFils +
    additionalFeeFils;
  const vatFils = Math.round((taxableFeesFils * rule.vatRateBps) / 10000);

  const buyerTotalFils = hammerPriceFils + taxableFeesFils + vatFils;
  const netProviderPayoutFils = Math.max(
    0,
    hammerPriceFils - saaedCommissionFils - thirdPartyShareFils
  );

  return {
    hammerPriceFils,
    saaedCommissionFils,
    thirdPartyShareFils,
    platformFeeFils,
    adminFeeFils,
    forkliftFeeFils,
    transportFeeFils,
    additionalFeeFils,
    taxableFeesFils,
    vatFils,
    buyerTotalFils,
    netProviderPayoutFils,
    ruleName: rule.name,
  };
}

export function formatCountdown(targetIso: string, nowMs: number): {
  text: string;
  isUrgent: boolean;
  isExpired: boolean;
  remainingSec: number;
} {
  const targetMs = new Date(targetIso).getTime();
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { text: '00:00:00', isUrgent: false, isExpired: true, remainingSec: 0 };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const text =
    days > 0
      ? `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`
      : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return {
    text,
    isUrgent: totalSec <= 180,
    isExpired: false,
    remainingSec: totalSec,
  };
}
