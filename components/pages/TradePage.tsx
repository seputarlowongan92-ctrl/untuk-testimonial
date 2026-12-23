import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTransactions } from '../../context/TransactionContext';
import {
  getTradeOrders,
  saveTradeOrder,
  updateTradeOrderSettlement,
  TradeOrderRecord,
} from '../../services/transactionService';
import {
  ChevronDownIcon,
  ClockIcon,
  HomeIcon,
  ChevronRightIcon,
  ArrowUpCircleIcon,
  ArrowDownCircleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

interface MarketConfig {
  label: string;
  tvSymbol: string;
  binanceSymbol?: string;
  quoteUnit: string;
  decimals: number;
  fallbackPrice: number;
  volatility: number;
}

interface DurationOption {
  label: string;
  seconds: number;
  payoutPct: number;
}

export type TradeOrder = TradeOrderRecord;

const MARKETS: MarketConfig[] = [
  { label: 'ETH/BTC', tvSymbol: 'BINANCE:ETHBTC', binanceSymbol: 'ETHBTC', quoteUnit: 'BTC', decimals: 8, fallbackPrice: 0.03415, volatility: 0.00018 },
  { label: 'BTC/USDT', tvSymbol: 'BINANCE:BTCUSDT', binanceSymbol: 'BTCUSDT', quoteUnit: 'USDT', decimals: 2, fallbackPrice: 97450.0, volatility: 85.0 },
  { label: 'ETH/USDT', tvSymbol: 'BINANCE:ETHUSDT', binanceSymbol: 'ETHUSDT', quoteUnit: 'USDT', decimals: 2, fallbackPrice: 3328.5, volatility: 4.5 },
  { label: 'BNB/USDT', tvSymbol: 'BINANCE:BNBUSDT', binanceSymbol: 'BNBUSDT', quoteUnit: 'USDT', decimals: 2, fallbackPrice: 685.2, volatility: 1.2 },
  { label: 'SOL/USDT', tvSymbol: 'BINANCE:SOLUSDT', binanceSymbol: 'SOLUSDT', quoteUnit: 'USDT', decimals: 2, fallbackPrice: 215.4, volatility: 0.65 },
  { label: 'XRP/USDT', tvSymbol: 'BINANCE:XRPUSDT', binanceSymbol: 'XRPUSDT', quoteUnit: 'USDT', decimals: 4, fallbackPrice: 2.385, volatility: 0.008 },
  { label: 'DOGE/USDT', tvSymbol: 'BINANCE:DOGEUSDT', binanceSymbol: 'DOGEUSDT', quoteUnit: 'USDT', decimals: 5, fallbackPrice: 0.3421, volatility: 0.0012 },
  { label: 'LTC/USDT', tvSymbol: 'BINANCE:LTCUSDT', binanceSymbol: 'LTCUSDT', quoteUnit: 'USDT', decimals: 2, fallbackPrice: 108.4, volatility: 0.35 },
  { label: 'EUR/USD', tvSymbol: 'FX:EURUSD', quoteUnit: 'USD', decimals: 5, fallbackPrice: 1.0524, volatility: 0.0003 },
  { label: 'XAU/USD', tvSymbol: 'OANDA:XAUUSD', quoteUnit: 'USD', decimals: 2, fallbackPrice: 2648.5, volatility: 1.8 },
];

const DURATION_OPTIONS: DurationOption[] = [
  { label: '10 Second', seconds: 10, payoutPct: 100 },
  { label: '30 Second', seconds: 30, payoutPct: 100 },
  { label: '1 Minute', seconds: 60, payoutPct: 100 },
  { label: '5 Minute', seconds: 300, payoutPct: 100 },
  { label: '15 Minute', seconds: 900, payoutPct: 100 },
  { label: '1 Hour', seconds: 3600, payoutPct: 100 },
  { label: '3 Hour', seconds: 10800, payoutPct: 100 },
];


const generateStakeId = (): string => {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 8; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `IT${yy}${rand}`;
};

const formatFullTimestamp = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${days[d.getDay()]}, ${pad(d.getDate())}-${months[d.getMonth()]}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const formatRupiah = (amount: number): string => {
  return `Rp ${Math.round(amount).toLocaleString('en-US')}`;
};

const formatRate = (rate: number | null, decimals: number, quoteUnit: string): string => {
  if (rate === null || Number.isNaN(rate)) return '---';
  return `${rate.toFixed(decimals)} ${quoteUnit}`;
};

const parseStakeAmount = (raw: string): number => {
  const digitsOnly = raw.replace(/[^0-9]/g, '');
  if (!digitsOnly) return 0;
  return parseInt(digitsOnly, 10);
};


const TradingViewChartWidget: React.FC<{ symbol: string }> = ({ symbol }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    const widgetContainer = document.createElement('div');
    widgetContainer.className = 'tradingview-widget-container__widget';
    widgetContainer.style.height = '100%';
    widgetContainer.style.width = '100%';
    container.appendChild(widgetContainer);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval: 'D',
      timezone: 'Etc/UTC',
      theme: 'light',
      style: '1',
      locale: 'en',
      enable_publishing: false,
      allow_symbol_change: true,
      hide_top_toolbar: false,
      hide_side_toolbar: true,
      hide_legend: false,
      save_image: true,
      withdateranges: false,
      calendar: false,
      studies: ['STD;Bollinger_Bands'],
      support_host: 'https://www.tradingview.com',
    });
    container.appendChild(script);

    return () => {
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [symbol]);

  return (
    <div
      className="tradingview-widget-container w-full h-full"
      ref={containerRef}
    />
  );
};

const TradePage: React.FC = () => {
  const { user } = useAuth();
  const { balance, accountMode, applyTradeBalanceDelta, addNotification } = useTransactions();

  const [selectedMarket, setSelectedMarket] = useState<MarketConfig>(MARKETS[0]);
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(DURATION_OPTIONS[0]);
  const [stakeInput, setStakeInput] = useState<string>('');
  const [livePrice, setLivePrice] = useState<number>(MARKETS[0].fallbackPrice);
  const [priceSource, setPriceSource] = useState<'binance' | 'estimated'>('estimated');
  const [orders, setOrders] = useState<TradeOrder[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'PENDING' | 'WIN' | 'LOSS'>('ALL');
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [isPlacing, setIsPlacing] = useState<boolean>(false);

  const livePriceRef = useRef<number>(MARKETS[0].fallbackPrice);
  const ordersRef = useRef<TradeOrder[]>([]);
  const settledIdsRef = useRef<Set<string>>(new Set());
  const stakeCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    livePriceRef.current = livePrice;
  }, [livePrice]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  // Load persisted trade orders from Supabase & local cache for the signed-in user
  useEffect(() => {
    let active = true;
    getTradeOrders(user?.id).then((initialOrders) => {
      if (!active) return;
      setOrders(initialOrders);
      if (initialOrders.length > 0) {
        setActiveOrderId(prev => prev && initialOrders.some(o => o.id === prev) ? prev : initialOrders[0].id);
      } else {
        setActiveOrderId(null);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Live price polling (Binance public ticker with smooth fallback)
  useEffect(() => {
    let cancelled = false;
    setLivePrice(selectedMarket.fallbackPrice);
    setPriceSource('estimated');

    const fetchLiveRate = async () => {
      if (!selectedMarket.binanceSymbol) {
        if (!cancelled) {
          setPriceSource('estimated');
          setLivePrice(prev => {
            const base = prev > 0 ? prev : selectedMarket.fallbackPrice;
            const step = (Math.random() - 0.5) * selectedMarket.volatility * 0.4;
            return Math.max(selectedMarket.fallbackPrice * 0.8, Number((base + step).toFixed(selectedMarket.decimals)));
          });
        }
        return;
      }

      try {
        const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${selectedMarket.binanceSymbol}`);
        if (!res.ok) throw new Error('ticker error');
        const data = await res.json();
        const parsed = parseFloat(data?.price);
        if (!cancelled && Number.isFinite(parsed) && parsed > 0) {
          setLivePrice(parsed);
          setPriceSource('binance');
          return;
        }
      } catch {
        // Fallback smoothly when external network API is unavailable
      }

      if (!cancelled) {
        setPriceSource('estimated');
        setLivePrice(prev => {
          const base = prev > 0 ? prev : selectedMarket.fallbackPrice;
          const step = (Math.random() - 0.5) * selectedMarket.volatility * 0.4;
          return Math.max(selectedMarket.fallbackPrice * 0.8, Number((base + step).toFixed(selectedMarket.decimals)));
        });
      }
    };

    fetchLiveRate();
    const interval = setInterval(fetchLiveRate, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedMarket]);

  // Settle any pending trade whose timer has elapsed
  const settleOrder = useCallback(async (order: TradeOrder) => {
    if (settledIdsRef.current.has(order.id)) return;
    settledIdsRef.current.add(order.id);

    const currentMarketPrice =
      order.tvSymbol === selectedMarket.tvSymbol
        ? livePriceRef.current
        : order.rateStake;

    // Derive slight realistic settlement movement if price stayed identical during short ticks
    const drift =
      currentMarketPrice === order.rateStake
        ? (Math.random() - 0.48) * (order.rateStake * 0.0012)
        : 0;
    const rawEndRate = currentMarketPrice + drift;
    const rateEnd = Number(rawEndRate.toFixed(order.decimals));

    const isWin =
      order.direction === 'BUY'
        ? rateEnd >= order.rateStake
        : rateEnd <= order.rateStake;
    const finalStatus: 'WIN' | 'LOSS' = isWin ? 'WIN' : 'LOSS';
    const totalReturn = order.amount + Math.round((order.amount * order.payoutPct) / 100);

    setOrders(prev => {
      const target = prev.find(item => item.id === order.id);
      if (!target || target.status !== 'PENDING') return prev;
      return prev.map(item =>
        item.id === order.id
          ? { ...item, rateEnd, status: finalStatus }
          : item
      );
    });
    void updateTradeOrderSettlement(user?.id, order.id, rateEnd, finalStatus);

    if (isWin) {
      await applyTradeBalanceDelta(totalReturn);
      addNotification(
        `Trade WIN [${order.id}] ${order.market} (${order.direction} ${order.durationLabel}): Profit ${formatRupiah(totalReturn)} (${order.payoutPct + 100}%) telah ditambahkan ke saldo Anda.`
      );
    } else {
      addNotification(
        `Trade LOSS [${order.id}] ${order.market} (${order.direction} ${order.durationLabel}): Stake ${formatRupiah(order.amount)} tidak mencapai target rate.`
      );
    }
  }, [selectedMarket.tvSymbol, user?.id, applyTradeBalanceDelta, addNotification]);

  // Countdown tick & automatic settlement checker
  useEffect(() => {
    const hasPending = orders.some(o => o.status === 'PENDING');
    if (!hasPending) return;

    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      const readyToSettle = ordersRef.current.filter(
        o => o.status === 'PENDING' && current >= o.endTimestamp
      );
      readyToSettle.forEach(order => {
        settleOrder(order);
      });
    }, 500);

    return () => clearInterval(timer);
  }, [orders, settleOrder]);

  const handleStakeInputChange = (value: string) => {
    const digitsOnly = value.replace(/[^0-9]/g, '');
    if (!digitsOnly) {
      setStakeInput('');
      return;
    }
    const numeric = parseInt(digitsOnly, 10);
    setStakeInput(numeric.toLocaleString('en-US'));
    if (feedback) setFeedback(null);
  };

  const handlePlaceOrder = async (direction: 'BUY' | 'SELL') => {
    if (isPlacing) return;
    setFeedback(null);

    if (accountMode === 'demo') {
      setFeedback({ type: 'error', text: 'Trading dinonaktifkan pada mode Demo. Klik saldo di header untuk beralih ke mode Real.' });
      return;
    }
    if (!user) {
      setFeedback({ type: 'error', text: 'Silakan login terlebih dahulu untuk melakukan trading.' });
      return;
    }
    if (!user.isVerified) {
      setFeedback({ type: 'error', text: 'Akun Anda belum terverifikasi. Silakan selesaikan verifikasi untuk mulai trading.' });
      return;
    }

    const amount = parseStakeAmount(stakeInput);
    if (!amount || amount <= 0) {
      setFeedback({ type: 'error', text: 'Masukkan jumlah Stake Amount terlebih dahulu.' });
      return;
    }
    if (amount > balance) {
      setFeedback({ type: 'error', text: `Saldo tidak mencukupi. Saldo Anda saat ini ${formatRupiah(balance)}.` });
      return;
    }

    setIsPlacing(true);
    try {
      const now = Date.now();
      const endTimestamp = now + selectedDuration.seconds * 1000;
      const newOrder: TradeOrder = {
        id: generateStakeId(),
        stakeDateIso: new Date(now).toISOString(),
        dateEndIso: new Date(endTimestamp).toISOString(),
        endTimestamp,
        market: selectedMarket.label,
        tvSymbol: selectedMarket.tvSymbol,
        quoteUnit: selectedMarket.quoteUnit,
        decimals: selectedMarket.decimals,
        direction,
        durationLabel: selectedDuration.label,
        durationSeconds: selectedDuration.seconds,
        payoutPct: selectedDuration.payoutPct,
        amount,
        rateStake: Number(livePriceRef.current.toFixed(selectedMarket.decimals)),
        rateEnd: null,
        status: 'PENDING',
      };

      await applyTradeBalanceDelta(-amount);

      const updatedOrders = [newOrder, ...ordersRef.current];
      setOrders(updatedOrders);
      void saveTradeOrder(user.id, newOrder);
      setActiveOrderId(newOrder.id);
      setNowMs(now);

      setTimeout(() => {
        stakeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    } finally {
      setIsPlacing(false);
    }
  };

  const activeOrder = useMemo(
    () => orders.find(o => o.id === activeOrderId) || null,
    [orders, activeOrderId]
  );

  const filteredOrders = useMemo(() => {
    if (historyFilter === 'ALL') return orders;
    return orders.filter(o => o.status === historyFilter);
  }, [orders, historyFilter]);

  const activeRemainingSec = activeOrder
    ? Math.max(0, Math.ceil((activeOrder.endTimestamp - nowMs) / 1000))
    : 0;

  const activeProgressPct = activeOrder
    ? Math.min(
        100,
        Math.max(
          0,
          ((activeOrder.durationSeconds * 1000 - (activeOrder.endTimestamp - nowMs)) /
            (activeOrder.durationSeconds * 1000)) *
            100
        )
      )
    : 0;

  return (
    <div className="w-full max-w-[1280px] mx-auto flex flex-col gap-5 pb-10">
      {/* Page Title & Breadcrumb */}
      <div className="bg-white border border-gray-200 rounded-lg px-5 py-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-[#3B4A54] tracking-tight">Trade</h1>
          <div className="text-xs text-[#7B8A94] tabular-nums">
            Saldo Real:{' '}
            <span className="font-semibold text-[#3B4A54]">{formatRupiah(balance)}</span>
          </div>
        </div>
        <nav aria-label="Breadcrumb" className="bg-[#F4F7FA] border border-gray-100 rounded-md px-3.5 py-2 flex items-center gap-2 text-xs text-[#6B7A85]">
          <Link to="/" className="flex items-center gap-1.5 hover:text-[#08B9ED] transition-colors whitespace-nowrap shrink-0">
            <HomeIcon className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <ChevronRightIcon className="w-3 h-3 text-[#9AA6B0] shrink-0" />
          <span className="text-[#3B4A54] font-medium whitespace-nowrap shrink-0">Trade</span>
        </nav>
      </div>

      {/* TradingView Terminal Card */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {/* Market Selector Row */}
        <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="relative flex-1 min-w-[180px]">
            <select
              aria-label="Pilih Market Trading"
              value={selectedMarket.tvSymbol}
              onChange={(e) => {
                const found = MARKETS.find(m => m.tvSymbol === e.target.value);
                if (found) setSelectedMarket(found);
              }}
              className="w-full appearance-none bg-white pr-9 pl-1 py-1 text-sm font-semibold text-[#3B4A54] focus:outline-none cursor-pointer"
            >
              {MARKETS.map(m => (
                <option key={m.tvSymbol} value={m.tvSymbol}>
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="w-4 h-4 text-[#7B8A94] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>

          <div className="flex items-center gap-2 text-xs text-[#7B8A94] whitespace-nowrap shrink-0">
            <span className="font-mono font-semibold text-[#3B4A54] tabular-nums">
              {formatRate(livePrice, selectedMarket.decimals, selectedMarket.quoteUnit)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{priceSource === 'binance' ? 'Live Feed' : 'Market Estimate'}</span>
          </div>
        </div>

        {/* Live TradingView Advanced Chart */}
        <div className="relative w-full h-[420px] sm:h-[470px] lg:h-[520px] bg-white">
          <TradingViewChartWidget key={selectedMarket.tvSymbol} symbol={selectedMarket.tvSymbol} />
        </div>

        {/* Bottom Order Control Bar */}
        <div className="p-4 bg-white border-t border-gray-200">
          {feedback && (
            <div
              className={`mb-3 px-3.5 py-2.5 rounded-md text-xs font-medium flex items-center gap-2 border ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-cyan-50 border-cyan-200 text-cyan-800'
              }`}
            >
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap lg:flex-nowrap items-stretch gap-2.5">
            {/* Stake Amount Input */}
            <div className="flex items-center bg-white border border-gray-200 rounded-md overflow-hidden w-full sm:w-auto sm:flex-1 lg:max-w-[240px] focus-within:border-[#08B9ED] transition-colors">
              <span className="px-3 py-2.5 text-xs font-medium text-[#6B7A85] bg-[#F8FAFC] border-r border-gray-200 select-none">
                IDR
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={stakeInput}
                onChange={(e) => handleStakeInputChange(e.target.value)}
                placeholder="Stake Amount"
                className="w-full px-3 py-2.5 text-sm text-[#3B4A54] placeholder:text-[#9AA6B0] bg-white focus:outline-none tabular-nums"
              />
            </div>

            {/* Duration Selector */}
            <div className="relative flex items-center bg-white border border-gray-200 rounded-md overflow-hidden w-full sm:w-auto sm:min-w-[165px] focus-within:border-[#08B9ED] transition-colors">
              <ClockIcon className="w-4 h-4 text-[#8B97A2] ml-3 shrink-0 pointer-events-none" />
              <select
                aria-label="Durasi Trading"
                value={selectedDuration.seconds}
                onChange={(e) => {
                  const found = DURATION_OPTIONS.find(d => d.seconds === Number(e.target.value));
                  if (found) setSelectedDuration(found);
                }}
                className="w-full appearance-none bg-transparent pl-2 pr-8 py-2.5 text-sm text-[#3B4A54] font-medium focus:outline-none cursor-pointer"
              >
                {DURATION_OPTIONS.map(d => (
                  <option key={d.seconds} value={d.seconds}>
                    {d.label}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[#8B97A2] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Buy 100% Button */}
            <button
              type="button"
              onClick={() => handlePlaceOrder('BUY')}
              disabled={isPlacing}
              className="flex-1 min-w-[140px] bg-[#00CE8C] hover:bg-[#00B87C] active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-md flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowUpCircleIcon className="w-5 h-5 stroke-[2] shrink-0" />
              <span>Buy {selectedDuration.payoutPct}%</span>
            </button>

            {/* Sell 100% Button */}
            <button
              type="button"
              onClick={() => handlePlaceOrder('SELL')}
              disabled={isPlacing}
              className="flex-1 min-w-[140px] bg-[#F48A6C] hover:bg-[#EA7656] active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-md flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowDownCircleIcon className="w-5 h-5 stroke-[2] shrink-0" />
              <span>Sell {selectedDuration.payoutPct}%</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active / Selected Stake Detail Card (matching reference screenshot) */}
      {activeOrder && (() => {
        const totalReturn = activeOrder.amount + Math.round((activeOrder.amount * activeOrder.payoutPct) / 100);
        const totalReturnPct = activeOrder.payoutPct + 100;
        const isPending = activeOrder.status === 'PENDING';
        const isWin = activeOrder.status === 'WIN';

        return (
          <div
            ref={stakeCardRef}
            className="bg-white border border-gray-200 rounded-lg overflow-hidden"
          >
            {/* Header with Stake ID & Close Button */}
            <div className="px-5 py-4 flex items-center gap-3">
              <h2 className="text-xl font-medium text-[#3B4A54] tracking-tight tabular-nums">
                Stake [{activeOrder.id}]
              </h2>
              <button
                type="button"
                onClick={() => setActiveOrderId(null)}
                className="bg-[#F48A6C] hover:bg-[#EA7656] text-white text-xs font-semibold px-3 py-1 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Close
              </button>
            </div>

            {/* Outcome / Potential Return Banner */}
            <div className="px-5 pb-3">
              {isWin ? (
                <div className="w-full bg-[#00CE8C] text-white font-semibold text-center text-sm sm:text-base py-2.5 px-4 rounded-sm tabular-nums">
                  You WIN {formatRupiah(totalReturn)} ({totalReturnPct}%)
                </div>
              ) : isPending ? (
                <div className="w-full bg-[#00CE8C] text-white font-semibold text-center text-sm sm:text-base py-2.5 px-4 rounded-sm tabular-nums relative overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-black/15 transition-all duration-300"
                    style={{ width: `${activeProgressPct}%` }}
                  />
                  <span className="relative z-10">
                    Potential WIN {formatRupiah(totalReturn)} ({totalReturnPct}%) · {activeRemainingSec}s left
                  </span>
                </div>
              ) : (
                <div className="w-full bg-[#EF5350] text-white font-semibold text-center text-sm sm:text-base py-2.5 px-4 rounded-sm tabular-nums">
                  You LOSS {formatRupiah(activeOrder.amount)} (0%)
                </div>
              )}
            </div>

            {/* Detail Rows */}
            <div className="px-5 pb-4 text-sm">
              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Stake date :</span>
                <span className="text-[#3B4A54] font-medium tabular-nums text-right">
                  {formatFullTimestamp(activeOrder.stakeDateIso)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Market :</span>
                <span className="text-[#3B4A54] font-medium text-right">{activeOrder.market}</span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Amount Stake :</span>
                <span className="text-[#3B4A54] font-medium tabular-nums text-right">
                  {formatRupiah(activeOrder.amount)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Type :</span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wide text-white whitespace-nowrap ${
                    activeOrder.direction === 'BUY' ? 'bg-[#00CE8C]' : 'bg-[#F48A6C]'
                  }`}
                >
                  {activeOrder.direction} {activeOrder.durationLabel.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Date End :</span>
                <span className="text-[#3B4A54] font-medium tabular-nums text-right">
                  {formatFullTimestamp(activeOrder.dateEndIso)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Rate Stake :</span>
                <span className="text-[#3B4A54] font-mono font-medium tabular-nums text-right">
                  {formatRate(activeOrder.rateStake, activeOrder.decimals, activeOrder.quoteUnit)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Rate End :</span>
                <span className="text-[#3B4A54] font-mono font-medium tabular-nums text-right">
                  {formatRate(activeOrder.rateEnd, activeOrder.decimals, activeOrder.quoteUnit)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b border-gray-100">
                <span className="text-[#5C6B75]">Status :</span>
                {isPending ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wide bg-[#FFC107] text-white whitespace-nowrap">
                    <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>PENDING</span>
                  </span>
                ) : isWin ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wide bg-[#00CE8C] text-white whitespace-nowrap">
                    <CheckCircleIcon className="w-3.5 h-3.5" />
                    <span>WIN</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wide bg-[#EF5350] text-white whitespace-nowrap">
                    <XCircleIcon className="w-3.5 h-3.5" />
                    <span>LOSS</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 pb-1">
                <span className="text-[#5C6B75]">Win/Loss :</span>
                <span className={`font-semibold tabular-nums text-right ${isWin || isPending ? 'text-[#3B4A54]' : 'text-[#EF5350]'}`}>
                  {isWin || isPending
                    ? `${formatRupiah(totalReturn)} (${totalReturnPct}%)`
                    : `-${formatRupiah(activeOrder.amount)} (0%)`}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Trade History Card */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#3B4A54]">Riwayat Perdagangan</h2>
          <div className="flex items-center gap-1 p-1 bg-[#F4F7FA] rounded-md">
            {(['ALL', 'PENDING', 'WIN', 'LOSS'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setHistoryFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  historyFilter === status
                    ? 'bg-white text-[#3B4A54] shadow-xs'
                    : 'text-[#6B7A85] hover:text-[#3B4A54]'
                }`}
              >
                {status === 'ALL' ? 'Semua' : status}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-gray-200 text-[#6B7A85] text-xs font-semibold">
                <th className="px-5 py-3">Stake ID</th>
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-5 py-3">Market</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Rate Stake</th>
                <th className="px-5 py-3 text-right">Rate End</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs text-[#3B4A54]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-[#7B8A94] text-sm">
                    Belum ada riwayat transaksi perdagangan. Masukkan Stake Amount lalu klik Buy atau Sell untuk memulai.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((item) => {
                  const isSelected = item.id === activeOrderId;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setActiveOrderId(item.id);
                        setTimeout(() => {
                          stakeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }, 50);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#08B9ED]/5' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-[#08B9ED] whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="px-5 py-3 text-[#6B7A85] tabular-nums whitespace-nowrap">
                        {formatFullTimestamp(item.stakeDateIso)}
                      </td>
                      <td className="px-5 py-3 font-semibold whitespace-nowrap">{item.market}</td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            item.direction === 'BUY' ? 'text-[#00A870]' : 'text-[#E16647]'
                          }`}
                        >
                          {item.direction} {item.durationLabel}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRate(item.rateStake, item.decimals, item.quoteUnit)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRate(item.rateEnd, item.decimals, item.quoteUnit)}
                      </td>
                      <td className="px-5 py-3 text-center whitespace-nowrap">
                        <span
                          className={`font-bold uppercase tracking-wide ${
                            item.status === 'WIN'
                              ? 'text-[#00A870]'
                              : item.status === 'LOSS'
                              ? 'text-[#E53935]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TradePage;