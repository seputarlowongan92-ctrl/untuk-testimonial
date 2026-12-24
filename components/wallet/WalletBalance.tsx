import React, { useMemo, useState } from 'react';
import { useTransactions } from '../../context/TransactionContext';
import { TransactionStatus } from '../../types';
import WalletLayout from './WalletLayout';

type SortKey = 'amount' | 'note' | 'status';
type SortDirection = 'asc' | 'desc';

interface BalanceRow {
  id: string;
  amount: number;
  note: string;
  status: TransactionStatus;
  date: string;
}

const SortArrows: React.FC<{ active: boolean; direction: SortDirection }> = ({ active, direction }) => (
  <span className="inline-flex flex-col leading-none ml-2 shrink-0" aria-hidden="true">
    <svg
      className={`w-2.5 h-2.5 -mb-1 ${active && direction === 'asc' ? 'text-[#415061]' : 'text-[#A0AAB4]'}`}
      viewBox="0 0 12 8"
      fill="currentColor"
    >
      <path d="M6 0L12 7H0L6 0Z" />
    </svg>
    <svg
      className={`w-2.5 h-2.5 ${active && direction === 'desc' ? 'text-[#415061]' : 'text-[#A0AAB4]'}`}
      viewBox="0 0 12 8"
      fill="currentColor"
    >
      <path d="M6 8L0 1H12L6 8Z" />
    </svg>
  </span>
);

const getStatusLabel = (status: TransactionStatus): string => {
  if (status === TransactionStatus.SUCCESS) return 'Done';
  if (status === TransactionStatus.PENDING) return 'Pending';
  if (
    status === TransactionStatus.REJECTED ||
    status === TransactionStatus.CANCELLED ||
    status === TransactionStatus.FAILED
  ) {
    return 'Rejected';
  }
  return status;
};

const getStatusBadgeClass = (status: TransactionStatus): string => {
  if (status === TransactionStatus.SUCCESS) return 'bg-[#00C48C] text-white';
  if (status === TransactionStatus.PENDING) return 'bg-[#EB7654] text-white';
  if (
    status === TransactionStatus.REJECTED ||
    status === TransactionStatus.CANCELLED ||
    status === TransactionStatus.FAILED
  ) {
    return 'bg-[#DC2626] text-white';
  }
  return 'bg-gray-200 text-[#5B6876]';
};

const WalletBalance: React.FC = () => {
  const { balance, depositHistory, withdrawalHistory } = useTransactions();
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const formattedBalance = balance.toLocaleString('en-US');

  const rows = useMemo<BalanceRow[]>(() => {
    const items: BalanceRow[] = [];

    depositHistory.forEach((dep) => {
      items.push({
        id: `dep-${dep.id}`,
        amount: dep.amount,
        note: '',
        status: dep.status,
        date: dep.date,
      });
    });

    withdrawalHistory.forEach((wd) => {
      items.push({
        id: `wd-${wd.id}`,
        amount: wd.amount,
        note: `Withdrawal ${wd.bankOrEwalletName || wd.method}`.trim(),
        status: wd.status,
        date: wd.date,
      });
    });

    const successfulDeposits = depositHistory
      .filter((d) => d.status === TransactionStatus.SUCCESS)
      .reduce((sum, d) => sum + d.amount, 0);
    const deductedWithdrawals = withdrawalHistory
      .filter((w) => w.status === TransactionStatus.SUCCESS || w.status === TransactionStatus.PENDING)
      .reduce((sum, w) => sum + w.amount, 0);
    const netFromHistory = successfulDeposits - deductedWithdrawals;

    if (items.length === 0) {
      if (balance > 0) {
        items.push({
          id: 'current-balance',
          amount: balance,
          note: '',
          status: TransactionStatus.SUCCESS,
          date: new Date().toISOString(),
        });
      }
    } else if (balance > 0 && Math.abs(balance - netFromHistory) > 0) {
      items.unshift({
        id: 'current-balance',
        amount: balance,
        note: '',
        status: TransactionStatus.SUCCESS,
        date: new Date().toISOString(),
      });
    }

    if (!sortKey) return items;

    return [...items].sort((a, b) => {
      let comparison = 0;
      if (sortKey === 'amount') {
        comparison = a.amount - b.amount;
      } else if (sortKey === 'note') {
        comparison = a.note.localeCompare(b.note);
      } else if (sortKey === 'status') {
        comparison = getStatusLabel(a.status).localeCompare(getStatusLabel(b.status));
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [balance, depositHistory, withdrawalHistory, sortKey, sortDirection]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  return (
    <WalletLayout>
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Card Header matching reference */}
        <div className="bg-[#415061] px-5 sm:px-6 py-4">
          <h3 className="text-white text-xl sm:text-2xl font-normal tracking-tight tabular-nums">
            Balance [Rp {formattedBalance}]
          </h3>
        </div>

        {/* Table Body */}
        <div className="px-4 sm:px-6 pt-10 sm:pt-12 pb-8">
          <div className="overflow-x-auto border border-gray-200">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-white border-b border-gray-200">
                  <th className="w-[40%] min-w-[160px] border-r border-gray-200 p-0">
                    <button
                      type="button"
                      onClick={() => handleSort('amount')}
                      className="w-full px-5 py-4 flex items-center justify-between text-[13px] font-semibold uppercase tracking-wide text-[#5B6876] hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span>AMOUNT</span>
                      <SortArrows active={sortKey === 'amount'} direction={sortDirection} />
                    </button>
                  </th>
                  <th className="w-[30%] min-w-[120px] border-r border-gray-200 p-0">
                    <button
                      type="button"
                      onClick={() => handleSort('note')}
                      className="w-full px-5 py-4 flex items-center justify-between text-[13px] font-semibold uppercase tracking-wide text-[#5B6876] hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span>NOTE</span>
                      <SortArrows active={sortKey === 'note'} direction={sortDirection} />
                    </button>
                  </th>
                  <th className="w-[30%] min-w-[130px] p-0">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="w-full px-5 py-4 flex items-center justify-between text-[13px] font-semibold uppercase tracking-wide text-[#5B6876] hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span>STATUS</span>
                      <SortArrows active={sortKey === 'status'} direction={sortDirection} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-gray-200 last:border-b-0 bg-white hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-5 py-5 text-[15px] text-[#6B7682] font-normal tabular-nums whitespace-nowrap border-r border-gray-200">
                      Rp {row.amount.toLocaleString('en-US')}
                    </td>
                    <td className="px-5 py-5 text-sm text-[#6B7682] border-r border-gray-200">
                      {row.note}
                    </td>
                    <td className="px-5 py-5 text-center">
                      <span
                        className={`inline-block px-4 py-1.5 rounded-md text-[13px] font-medium ${getStatusBadgeClass(
                          row.status
                        )}`}
                      >
                        {getStatusLabel(row.status)}
                      </span>
                    </td>
                  </tr>
                ))}

                {rows.length === 0 && (
                  <tr className="bg-white">
                    <td colSpan={3} className="px-5 py-8 text-center text-sm text-[#89939D]">
                      No balance history yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </WalletLayout>
  );
};

export default WalletBalance;