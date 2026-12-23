import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTransactions } from '../../context/TransactionContext';
import { E_WALLET_OPTIONS, BANK_OPTIONS } from '../../constants';
import { TransactionStatus } from '../../types';
import WalletLayout from './WalletLayout';
import { XCircleIcon } from '@heroicons/react/24/solid';

const ITEMS_PER_PAGE = 5;

const getShortBankLabel = (fullName: string): string => {
  const match = fullName.match(/\(([^)]+)\)/);
  if (match && match[1]) return match[1].toUpperCase();
  return fullName
    .replace(/^Bank\s+/i, '')
    .trim()
    .toUpperCase();
};

const formatAccountSpaces = (raw: string): string => {
  const clean = raw.replace(/\s+/g, '');
  if (!clean) return '';
  return clean.replace(/(\d{4})(?=\d)/g, '$1 ');
};

const formatAccountDashes = (raw: string): string => {
  if (!raw) return '';
  const clean = raw.trim();
  if (clean.includes('-') || clean.includes(' ')) return clean;
  return clean.replace(/(\d{4})(?=\d)/g, '$1-');
};

const WalletWithdrawal: React.FC = () => {
  const { user, savedBankAccounts, addBankAccount } = useAuth();
  const { balance, withdraw, isLoadingTransactions, withdrawalHistory, accountMode } = useTransactions();

  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState<'bank' | 'e-wallet'>('bank');
  const [selectedAccountChoice, setSelectedAccountChoice] = useState<string>('');
  const [bankOrEwalletName, setBankOrEwalletName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolderName, setAccountHolderName] = useState<string>('');
  const [saveToSettings, setSaveToSettings] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [historySearch, setHistorySearch] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const isLowBalance = balance <= 0;
  const isAccountDeactivated = user ? user.isVerified === false : false;
  const isSavedSelected = selectedAccountChoice.startsWith('saved:');
  const isManualSelected = selectedAccountChoice.startsWith('bank:') || selectedAccountChoice.startsWith('ewallet:');

  // Auto-fill primary saved bank account if available
  useEffect(() => {
    if (savedBankAccounts && savedBankAccounts.length > 0) {
      const primary = savedBankAccounts.find(a => a.isPrimary) || savedBankAccounts[0];
      if (primary) {
        setSelectedAccountChoice(`saved:${primary.id}`);
        setBankOrEwalletName(primary.bankName);
        setAccountNumber(primary.accountNumber);
        setAccountHolderName(primary.accountHolderName);
        const isEwallet = E_WALLET_OPTIONS.some(e => primary.bankName.toLowerCase().includes(e.toLowerCase()));
        setMethod(isEwallet ? 'e-wallet' : 'bank');
      }
    } else {
      setSelectedAccountChoice('');
      setBankOrEwalletName('');
      setAccountNumber('');
      setAccountHolderName('');
    }
  }, [savedBankAccounts]);

  const handleAccountChoiceChange = (choice: string) => {
    setSelectedAccountChoice(choice);
    setMessage(null);

    if (choice.startsWith('saved:')) {
      const accountId = choice.replace('saved:', '');
      const found = savedBankAccounts?.find(a => a.id === accountId);
      if (found) {
        setBankOrEwalletName(found.bankName);
        setAccountNumber(found.accountNumber);
        setAccountHolderName(found.accountHolderName);
        const isEwallet = E_WALLET_OPTIONS.some(e => found.bankName.toLowerCase().includes(e.toLowerCase()));
        setMethod(isEwallet ? 'e-wallet' : 'bank');
      }
    } else if (choice.startsWith('bank:')) {
      setBankOrEwalletName(choice.replace('bank:', ''));
      setMethod('bank');
      setAccountNumber('');
      setAccountHolderName('');
    } else if (choice.startsWith('ewallet:')) {
      setBankOrEwalletName(choice.replace('ewallet:', ''));
      setMethod('e-wallet');
      setAccountNumber('');
      setAccountHolderName('');
    } else {
      setBankOrEwalletName('');
      setAccountNumber('');
      setAccountHolderName('');
    }
  };

  const handleQuickSaveToSettings = async () => {
    if (!bankOrEwalletName.trim() || !accountNumber.trim() || !accountHolderName.trim()) {
      setMessage({ type: 'error', text: 'Please complete bank name, account number, and account holder name first.' });
      return;
    }
    const ok = await addBankAccount({
      bankName: bankOrEwalletName,
      accountNumber: accountNumber.trim(),
      accountHolderName: accountHolderName.trim().toUpperCase(),
      isPrimary: !savedBankAccounts || savedBankAccounts.length === 0,
    });
    if (ok) {
      setMessage({ type: 'success', text: 'Bank account saved successfully and selected for withdrawal.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (isAccountDeactivated) {
      setMessage({ type: 'error', text: 'Akun Belum Aktif Silahkan Hubungi Admin' });
      return;
    }

    if (accountMode === 'demo') {
      setMessage({ type: 'error', text: 'Withdrawals are disabled in Demo mode.' });
      return;
    }

    if (!bankOrEwalletName.trim()) {
      setMessage({ type: 'error', text: 'Please select a withdrawal bank or e-wallet destination.' });
      return;
    }

    if (!accountNumber.trim()) {
      setMessage({ type: 'error', text: 'Account number is required.' });
      return;
    }

    if (!accountHolderName.trim()) {
      setMessage({ type: 'error', text: 'Account holder name is required.' });
      return;
    }

    const numAmount = parseFloat(amount.replace(/\D/g, ''));
    if (isNaN(numAmount) || numAmount <= 0) {
      setMessage({ type: 'error', text: 'Please enter a valid withdrawal amount.' });
      return;
    }

    if (numAmount < 10000) {
      setMessage({ type: 'error', text: 'Minimum withdrawal amount is Rp 10,000.' });
      return;
    }

    if (numAmount > balance) {
      setMessage({ type: 'error', text: 'Insufficient balance for this withdrawal.' });
      return;
    }

    if (saveToSettings && !isSavedSelected) {
      await addBankAccount({
        bankName: bankOrEwalletName,
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim().toUpperCase(),
        isPrimary: !savedBankAccounts || savedBankAccounts.length === 0,
      });
    }

    const fullMethodName = method === 'bank' ? `Bank (${bankOrEwalletName})` : `E-Wallet (${bankOrEwalletName})`;
    const result = await withdraw(numAmount, fullMethodName, bankOrEwalletName, accountNumber, accountHolderName);

    if (result.success) {
      const trxId = result.transactionId || `WD${Date.now()}`;
      setMessage({
        type: 'success',
        text: `Withdrawal IDR Balance no ${trxId} has been successfully, please wait we will process your withdrawal.`
      });
      setAmount('');
      setCurrentPage(1);
    } else {
      setMessage({ type: 'error', text: result.message || 'Withdrawal failed to process.' });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredHistory = withdrawalHistory.filter(wd => {
    if (!historySearch.trim()) return true;
    const lower = historySearch.toLowerCase();
    return (
      wd.id.toLowerCase().includes(lower) ||
      (wd.accountNumber && wd.accountNumber.toLowerCase().includes(lower)) ||
      (wd.bankOrEwalletName && wd.bankOrEwalletName.toLowerCase().includes(lower)) ||
      (wd.accountHolderName && wd.accountHolderName.toLowerCase().includes(lower)) ||
      wd.amount.toString().includes(lower)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedHistory = filteredHistory.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  return (
    <WalletLayout>
      {/* Account Deactivated Notice */}
      {isAccountDeactivated && (
        <div className="bg-[#F20D16]/10 border border-[#F20D16]/30 text-[#D10B12] p-4 rounded-xl text-sm mb-5 flex items-center gap-3">
          <XCircleIcon className="w-6 h-6 text-[#F20D16] shrink-0" />
          <div>
            <p className="font-bold text-base">Akun Belum Aktif Silahkan Hubungi Admin</p>
            <p className="text-xs text-[#6B7A85] mt-0.5">
              Akun Anda saat ini dinonaktifkan oleh administrator. Fitur penarikan dana sementara tidak dapat digunakan.
            </p>
          </div>
        </div>
      )}

      {/* ================= TOP CARD: WITHDRAWAL FORM (EXACT REFERENCE LAYOUT) ================= */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden mb-6">
        {/* Card Header */}
        <div className="px-5 sm:px-7 py-5 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-[#3F4A54] text-2xl font-medium tracking-tight">Withdrawal</h3>
          <Link
            to="/setting?tab=bank"
            className="text-xs font-medium text-[#08B9ED] hover:underline whitespace-nowrap"
          >
            Manage Bank Account
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="px-5 sm:px-7 py-6 space-y-5">
          {/* Feedback Banner inside Card (exact position from screenshot) */}
          {message && message.type === 'success' && (
            <div className="bg-[#00C48C] text-white px-5 py-4 rounded-md text-sm sm:text-[15px] leading-relaxed font-normal flex items-start justify-between gap-3">
              <span>{message.text}</span>
              <button
                type="button"
                onClick={() => setMessage(null)}
                className="text-white/80 hover:text-white font-bold text-xs shrink-0 mt-0.5 cursor-pointer"
                aria-label="Close message"
              >
                ✕
              </button>
            </div>
          )}

          {message && message.type === 'error' && (
            <div className="bg-[#EE0000] text-white px-5 py-4 rounded-md text-sm sm:text-[15px] leading-relaxed font-normal flex items-start justify-between gap-3">
              <span>{message.text}</span>
              <button
                type="button"
                onClick={() => setMessage(null)}
                className="text-white/80 hover:text-white font-bold text-xs shrink-0 mt-0.5 cursor-pointer"
                aria-label="Close message"
              >
                ✕
              </button>
            </div>
          )}

          {/* Available Balance */}
          <div>
            <label className="block text-[#7A8691] text-sm font-normal mb-2">
              Available Balance
            </label>
            <div className="flex rounded-md overflow-hidden border border-gray-300 h-[48px]">
              <div className="bg-white text-[#49545E] text-sm px-4 border-r border-gray-200 font-medium flex items-center justify-center min-w-[60px]">
                IDR
              </div>
              <div
                className={`flex-1 ${
                  isLowBalance ? 'bg-[#EE0000] text-white' : 'bg-[#00C48C] text-white'
                } text-sm sm:text-[15px] px-4 font-normal tabular-nums flex items-center`}
              >
                {isLowBalance ? 'No Balance' : `Rp ${balance.toLocaleString('en-US')}`}
              </div>
            </div>
          </div>

          {/* Withdrawal Currency */}
          <div>
            <label className="block text-[#7A8691] text-sm font-normal mb-2">
              Withdrawal Currency
            </label>
            <div className="relative">
              <select
                aria-label="Withdrawal Currency"
                value="IDR"
                disabled={isAccountDeactivated}
                onChange={() => undefined}
                className="w-full h-[48px] bg-white border border-gray-300 rounded-md px-4 pr-10 text-[#3F4A54] text-sm sm:text-[15px] appearance-none outline-none focus:border-[#08B9ED] cursor-pointer"
              >
                <option value="IDR">IDR (Indonesia Rupiah)</option>
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#A0AAB4] text-[10px]"
              >
                ▼
              </span>
            </div>
          </div>

          {/* Withdrawal To */}
          <div>
            <label className="block text-[#7A8691] text-sm font-normal mb-2">
              Withdrawal To
            </label>
            <div className="relative">
              <select
                aria-label="Withdrawal To"
                className="w-full h-[48px] bg-white border border-gray-300 rounded-md px-4 pr-10 text-[#3F4A54] text-sm sm:text-[15px] appearance-none outline-none focus:border-[#08B9ED] cursor-pointer"
                value={selectedAccountChoice}
                onChange={(e) => handleAccountChoiceChange(e.target.value)}
                disabled={isAccountDeactivated}
              >
                <option value="">Select Bank / E-Wallet</option>

                {savedBankAccounts && savedBankAccounts.length > 0 && (
                  <optgroup label="Saved Accounts">
                    {savedBankAccounts.map(acc => {
                      const isEwallet = E_WALLET_OPTIONS.some(e =>
                        acc.bankName.toLowerCase().includes(e.toLowerCase())
                      );
                      const prefix = isEwallet ? 'E-Wallet' : 'Bank';
                      const shortBank = getShortBankLabel(acc.bankName);
                      const formattedNo = formatAccountSpaces(acc.accountNumber);
                      return (
                        <option key={acc.id} value={`saved:${acc.id}`}>
                          {prefix} : {acc.accountHolderName.toUpperCase()} {shortBank} {formattedNo}
                        </option>
                      );
                    })}
                  </optgroup>
                )}

                <optgroup label="Bank Transfer (Manual)">
                  {BANK_OPTIONS.map(b => (
                    <option key={b} value={`bank:${b}`}>
                      Bank : {b}
                    </option>
                  ))}
                </optgroup>

                <optgroup label="E-Wallet (Manual)">
                  {E_WALLET_OPTIONS.map(e => (
                    <option key={e} value={`ewallet:${e}`}>
                      E-Wallet : {e}
                    </option>
                  ))}
                </optgroup>
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#A0AAB4] text-[10px]"
              >
                ▼
              </span>
            </div>

            {/* Show manual account inputs only when user picks a manual bank/e-wallet option */}
            {isManualSelected && (
              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  placeholder={method === 'bank' ? 'Account Number' : 'E-Wallet Phone Number'}
                  className="w-full h-[44px] bg-white border border-gray-300 rounded-md px-4 text-[#3F4A54] text-sm outline-none focus:border-[#08B9ED] tabular-nums placeholder:text-[#9AA5B1]"
                  value={accountNumber}
                  onChange={e => setAccountNumber(e.target.value)}
                  disabled={isAccountDeactivated}
                />
                <input
                  type="text"
                  placeholder="Account Holder Name"
                  className="w-full h-[44px] bg-white border border-gray-300 rounded-md px-4 text-[#3F4A54] text-sm outline-none focus:border-[#08B9ED] uppercase placeholder:text-[#9AA5B1]"
                  value={accountHolderName}
                  onChange={e => setAccountHolderName(e.target.value)}
                  disabled={isAccountDeactivated}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-[#5F6B76]">
                    <input
                      type="checkbox"
                      checked={saveToSettings}
                      onChange={(e) => setSaveToSettings(e.target.checked)}
                      disabled={isAccountDeactivated}
                      className="w-4 h-4 text-[#08B9ED] rounded border-gray-300 focus:ring-[#08B9ED] cursor-pointer"
                    />
                    <span>Save this account to Account Settings</span>
                  </label>
                  {accountNumber && accountHolderName && bankOrEwalletName && !isAccountDeactivated && (
                    <button
                      type="button"
                      onClick={handleQuickSaveToSettings}
                      className="text-xs bg-slate-100 hover:bg-[#08B9ED] hover:text-white text-[#45545C] px-3 py-1 rounded transition-colors font-medium cursor-pointer"
                    >
                      Save Now
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Amount Withdrawal */}
          <div>
            <label className="block text-[#7A8691] text-sm font-normal mb-2">
              Amount Withdrawal
            </label>
            <div className="flex rounded-md overflow-hidden border border-gray-300 h-[48px] focus-within:border-[#08B9ED] transition-colors">
              <div className="bg-white text-[#49545E] text-sm px-4 border-r border-gray-200 font-medium flex items-center justify-center min-w-[60px]">
                IDR
              </div>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Amount Withdrawal"
                className="flex-1 bg-white px-4 text-[#3F4A54] text-sm sm:text-[15px] outline-none tabular-nums placeholder:text-[#9AA5B1]"
                value={amount}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '');
                  if (!digitsOnly) {
                    setAmount('');
                    return;
                  }
                  setAmount(parseInt(digitsOnly, 10).toLocaleString('en-US'));
                }}
                disabled={isAccountDeactivated}
              />
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            {isAccountDeactivated ? (
              <button
                type="button"
                disabled
                className="w-full sm:w-auto bg-gray-400 text-white font-semibold py-2.5 px-6 rounded-md text-sm cursor-not-allowed opacity-80"
              >
                Akun Belum Aktif Silahkan Hubungi Admin
              </button>
            ) : (
              <button
                type="submit"
                disabled={isLoadingTransactions}
                className="w-full sm:w-auto bg-[#08B9ED] hover:bg-[#07A6D5] text-white font-semibold py-2.5 px-6 rounded-md text-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isLoadingTransactions ? 'Processing...' : 'Submit Withdrawal'}
              </button>
            )}
            <p className="text-xs text-[#7A8691] tabular-nums">
              Min Rp 10,000 · Max Rp 500,000,000 · Fee 0%
            </p>
          </div>
        </form>
      </div>

      {/* ================= BOTTOM CARD: WITHDRAWAL HISTORY ================= */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs flex flex-col">
        <div className="bg-[#38485B] px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-white text-lg font-medium tracking-wide">
            Withdrawal History
          </h3>
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            {/* PDF and Print Buttons */}
            <div className="flex space-x-2 mb-3">
              <button
                type="button"
                onClick={handlePrint}
                className="bg-[#0096EB] hover:bg-[#0084D1] text-white text-xs px-4 py-1.5 rounded font-medium transition-colors cursor-pointer"
              >
                PDF
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="bg-[#0096EB] hover:bg-[#0084D1] text-white text-xs px-4 py-1.5 rounded font-medium transition-colors cursor-pointer"
              >
                Print
              </button>
            </div>

            {/* Search Input */}
            <div className="mb-4">
              <input
                type="text"
                value={historySearch}
                onChange={(e) => {
                  setHistorySearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search history..."
                className="w-56 bg-white border border-gray-300 rounded px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#0096EB]"
              />
            </div>

            {/* History Table */}
            <div className="overflow-x-auto border border-gray-200">
              <table className="w-full text-center border-collapse border border-gray-200">
                <thead>
                  <tr className="bg-white border-b border-gray-200 text-[#5A6A7E] text-xs font-semibold">
                    <th className="p-3 border-r border-gray-200 w-24">Fee</th>
                    <th className="p-3 border-r border-gray-200 w-36">Received</th>
                    <th className="p-3 border-r border-gray-200">Berita</th>
                    <th className="p-3 w-32">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {paginatedHistory.map(wd => {
                    const isDone = wd.status === TransactionStatus.SUCCESS;
                    const isPending = wd.status === TransactionStatus.PENDING;
                    const isRejected =
                      wd.status === TransactionStatus.REJECTED ||
                      wd.status === TransactionStatus.CANCELLED ||
                      wd.status === TransactionStatus.FAILED;

                    const textColorClass = isDone ? 'text-[#2B3442]' : 'text-[#C0392B]';

                    return (
                      <tr key={wd.id} className="text-xs transition-colors hover:bg-slate-50/50">
                        <td className={`p-4 border-r border-gray-200 tabular-nums align-top ${textColorClass}`}>
                          Rp 0
                        </td>
                        <td className={`p-4 border-r border-gray-200 tabular-nums align-top ${textColorClass}`}>
                          <div>Rp</div>
                          <div className="font-medium mt-0.5">
                            {wd.amount.toLocaleString('en-US')}
                          </div>
                        </td>
                        <td className={`p-4 border-r border-gray-200 text-center leading-relaxed align-top ${textColorClass}`}>
                          <div>Withdrawal</div>
                          <div>IDR</div>
                          <div>Balance</div>
                          <div>To: Bank</div>
                          <div>Account</div>
                          <div className="uppercase">(IDR) {wd.accountHolderName}</div>
                          <div className="uppercase font-medium">{wd.bankOrEwalletName || wd.method}</div>
                          <div className="font-medium tracking-wider tabular-nums">
                            {formatAccountDashes(wd.accountNumber)}
                          </div>
                        </td>
                        <td className="p-4 align-top text-center">
                          {isDone && (
                            <span className="inline-block px-4 py-1.5 rounded-lg text-white font-medium text-xs bg-[#00BA88]">
                              Done
                            </span>
                          )}
                          {isPending && (
                            <span className="inline-block px-4 py-1.5 rounded-lg text-white font-medium text-xs bg-[#EB7654]">
                              Pending
                            </span>
                          )}
                          {isRejected && (
                            <span className="inline-block px-4 py-1.5 rounded-lg text-white font-medium text-xs bg-[#DC2626]">
                              Rejected
                            </span>
                          )}
                          {!isDone && !isPending && !isRejected && (
                            <span className="inline-block px-3 py-1 rounded text-gray-700 bg-gray-200 font-medium text-xs">
                              {wd.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-gray-400 text-xs">
                        Belum ada riwayat penarikan dana.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-center gap-3 mt-6 text-xs text-[#89939D]">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="hover:text-gray-700 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="w-6 h-6 bg-[#EBA315] text-white font-bold rounded flex items-center justify-center text-xs">
              {safePage}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="hover:text-gray-700 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </WalletLayout>
  );
};

export default WalletWithdrawal;