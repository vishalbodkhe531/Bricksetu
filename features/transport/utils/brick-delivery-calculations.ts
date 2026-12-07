import type { BrickRateUnit } from '../types/transport.types';

/**
 * Calculate total agreed brick delivery amount in rupees (and paise).
 * Uses integer paise rounding to keep UI preview and server persistence identical.
 */
export function calculateDecidedAmountPaise(
  totalBricks: number,
  decidedRateRupees: number,
  rateUnit: BrickRateUnit
): bigint {
  if (!Number.isFinite(totalBricks) || totalBricks <= 0) return 0n;
  if (!Number.isFinite(decidedRateRupees) || decidedRateRupees <= 0) return 0n;

  const ratePaise = Math.round(decidedRateRupees * 100);
  if (rateUnit === 'PER_1000') {
    return BigInt(Math.round((totalBricks * ratePaise) / 1000));
  }
  return BigInt(totalBricks * ratePaise);
}

export function calculateDeliveryFinancials(params: {
  totalBricks: number;
  decidedRate: number;
  rateUnit: BrickRateUnit;
  receivedAmount: number;
}) {
  const decidedPaise = calculateDecidedAmountPaise(
    params.totalBricks,
    params.decidedRate,
    params.rateUnit
  );
  const decidedAmount = Number(decidedPaise) / 100;
  const safeReceived = Number.isFinite(params.receivedAmount)
    ? Math.max(0, params.receivedAmount)
    : 0;
  const balanceAmount = Math.max(0, Number((decidedAmount - safeReceived).toFixed(2)));

  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'UNPAID';
  if (decidedAmount > 0 && safeReceived >= decidedAmount) {
    paymentStatus = 'PAID';
  } else if (safeReceived > 0) {
    paymentStatus = 'PARTIAL';
  }

  return {
    decidedAmount,
    receivedAmount: Number(safeReceived.toFixed(2)),
    balanceAmount,
    paymentStatus,
  };
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

