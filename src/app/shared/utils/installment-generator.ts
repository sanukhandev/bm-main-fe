import { uaeDateInput } from './uae-formatters';
import { PaymentMode } from '../models/agreement.models';

export interface GeneratedInstallmentInput {
  totalAmount: number;
  startDate: string;
  endDate: string;
  paymentCount: number;
  paymentFrequency: 'monthly' | 'quarterly' | 'semi_annually' | 'annually' | string;
  paymentMode: PaymentMode;
}

export interface GeneratedInstallment {
  installment_no: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  balance: number;
  status: 'pending' | 'partially_paid' | 'paid' | 'defaulted';
  payment_mode: PaymentMode;
}

export function formatPaymentFrequency(frequency?: string | null): string {
  const labels: Record<string, string> = {
    every_two_months: 'Every 2 months',
    three_per_year: '3 payments per year',
    four_per_year: '4 payments per year',
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    semi_annually: 'Semi-Annually',
    'semi-annually': 'Semi-Annually',
    annually: 'Annually',
  };

  return frequency ? labels[frequency.toLowerCase()] || frequency.replace(/_/g, ' ') : '—';
}

/**
 * Generate a precise, rounded payment schedule for owner & tenant agreements.
 */
export function generateInstallmentSchedule(
  input: GeneratedInstallmentInput,
): GeneratedInstallment[] {
  const count = Math.max(1, input.paymentCount || 1);
  const total = Math.max(0, input.totalAmount || 0);

  // Equal division rounded to 2 decimal places
  const baseAmount = Math.floor((total / count) * 100) / 100;
  // Remainder added to last installment to prevent rounding drift
  const remainder = Math.round((total - baseAmount * count) * 100) / 100;

  const start = input.startDate
    ? new Date(`${input.startDate}T12:00:00Z`)
    : new Date(`${uaeDateInput()}T12:00:00Z`);
  const end = input.endDate ? new Date(`${input.endDate}T12:00:00Z`) : null;
  const monthStepMap: Record<string, number> = {
    every_two_months: 2,
    three_per_year: 4,
    four_per_year: 3,
    monthly: 1,
    quarterly: 3,
    semi_annually: 6,
    'semi-annually': 6,
    annually: 12,
  };
  const stepMonths = monthStepMap[input.paymentFrequency?.toLowerCase()] || 1;

  const schedule: GeneratedInstallment[] = [];

  for (let i = 0; i < count; i++) {
    const dueDate = new Date(start);
    dueDate.setUTCMonth(start.getUTCMonth() + i * stepMonths);
    if (end && dueDate > end) dueDate.setTime(end.getTime());

    const isLast = i === count - 1;
    const installmentAmount = isLast
      ? Math.round((baseAmount + remainder) * 100) / 100
      : baseAmount;

    schedule.push({
      installment_no: i + 1,
      due_date: uaeDateInput(dueDate),
      amount: installmentAmount,
      paid_amount: 0,
      balance: installmentAmount,
      status: 'pending',
      payment_mode: input.paymentMode || 'cheque',
    });
  }

  return schedule;
}
