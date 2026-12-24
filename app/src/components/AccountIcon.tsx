import React from 'react';
import { Banknote, CreditCard, Landmark, PiggyBank, TrendingUp, Wallet, type LucideIcon } from 'lucide-react-native';
import type { Account } from '../../modules/tally-capture/src';

/** The pictures an account can wear, so banks, cards, cash and the like are told apart at a glance. */
export const ACCOUNT_ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  bank: { label: 'Bank', Icon: Landmark },
  card: { label: 'Credit card', Icon: CreditCard },
  cash: { label: 'Cash', Icon: Banknote },
  wallet: { label: 'Wallet', Icon: Wallet },
  savings: { label: 'Savings', Icon: PiggyBank },
  invest: { label: 'Investment', Icon: TrendingUp },
};

/** The icon the user chose for an account, or null when none is chosen yet. */
export const iconOf = (a: Pick<Account, 'icon'>): LucideIcon | null => (a.icon ? ACCOUNT_ICONS[a.icon]?.Icon ?? null : null);
