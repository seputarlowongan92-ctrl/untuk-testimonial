-- ====================================================================
-- SKEMA LENGKAP DATABASE DUPOIN (PostgreSQL / Supabase)
-- ====================================================================
-- Jalankan seluruh kode ini di Supabase -> SQL Editor -> New Query -> Run
--
-- Isi skrip:
-- 1. Tabel `profiles` (semua data user & admin + saldo + rekening tersimpan)
-- 2. Tabel `transactions` (deposit, withdrawal, transfer)
-- 3. Tabel `trade_orders` (riwayat perdagangan Trade / TradingView)
-- 4. Tabel `notifications` (notifikasi member & admin)
-- 5. Tabel `company_bank_info` (rekening deposit perusahaan)
-- 6. Trigger otomatis `updated_at`
-- 7. Row Level Security (RLS) & Realtime Publication lintas perangkat
-- 8. Seed akun awal (Admin & Demo) + Rekening Perusahaan
-- 9. Template query SQL untuk menambah akun Admin pribadi Anda
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- --------------------------------------------------------------------
-- 1. TABEL PROFILES (Semua Data User & Admin)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id TEXT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    username VARCHAR(100),
    phone_number VARCHAR(50),
    is_admin BOOLEAN DEFAULT FALSE,
    is_verified BOOLEAN DEFAULT TRUE,
    balance NUMERIC(18, 2) DEFAULT 0.00,
    saved_bank_accounts JSONB DEFAULT '[]'::jsonb,
    profile_picture_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pastikan kolom tambahan tersedia jika tabel sudah dibuat sebelumnya
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username VARCHAR(100);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number VARCHAR(50);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT TRUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS balance NUMERIC(18, 2) DEFAULT 0.00;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS saved_bank_accounts JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_picture_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles(phone_number);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(LOWER(username));
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON public.profiles(is_admin);

-- --------------------------------------------------------------------
-- 2. TABEL TRANSACTIONS (Deposit, Withdrawal, Transfer)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('DEPOSIT', 'WITHDRAWAL', 'TRANSFER')),
    amount NUMERIC(18, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING', -- 'PENDING', 'SUCCESS', 'FAILED', 'REJECTED', 'CANCELLED'
    date TIMESTAMPTZ DEFAULT NOW(),
    method VARCHAR(50),
    bank_or_ewallet_name VARCHAR(100),
    account_number VARCHAR(100),
    account_holder_name VARCHAR(150),
    recipient_email VARCHAR(255),
    proof_image_url TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(date DESC);

-- --------------------------------------------------------------------
-- 3. TABEL TRADE_ORDERS (Riwayat Trade / Stake TradingView Lintas Perangkat)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trade_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    market VARCHAR(30) NOT NULL,
    tv_symbol VARCHAR(60) NOT NULL,
    quote_unit VARCHAR(20) NOT NULL,
    decimals INTEGER DEFAULT 8,
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('BUY', 'SELL')),
    duration_label VARCHAR(30) NOT NULL,
    duration_seconds INTEGER NOT NULL,
    payout_pct NUMERIC(6, 2) DEFAULT 100.00,
    amount NUMERIC(18, 2) NOT NULL,
    rate_stake NUMERIC(20, 8) NOT NULL,
    rate_end NUMERIC(20, 8),
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'WIN', 'LOSS')),
    stake_date TIMESTAMPTZ NOT NULL,
    date_end TIMESTAMPTZ NOT NULL,
    end_timestamp BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trade_orders_user_id ON public.trade_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_trade_orders_status ON public.trade_orders(status);
CREATE INDEX IF NOT EXISTS idx_trade_orders_created_at ON public.trade_orders(created_at DESC);

-- --------------------------------------------------------------------
-- 4. TABEL NOTIFICATIONS (Notifikasi User & Admin)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id TEXT NOT NULL,
    message TEXT NOT NULL,
    date TIMESTAMPTZ DEFAULT NOW(),
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_date ON public.notifications(date DESC);

-- --------------------------------------------------------------------
-- 5. TABEL COMPANY_BANK_INFO (Rekening Deposit Perusahaan)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_bank_info (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    bank_name VARCHAR(100) NOT NULL,
    account_number VARCHAR(100) NOT NULL,
    account_holder_name VARCHAR(150) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------
-- 6. TRIGGER OTOMATIS UPDATED_AT
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_trade_orders_updated_at ON public.trade_orders;
CREATE TRIGGER trigger_trade_orders_updated_at
BEFORE UPDATE ON public.trade_orders
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- --------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) & REALTIME LINTAS PERANGKAT
-- Catatan Keamanan: Policy terbuka di bawah dipakai agar sinkronisasi
-- frontend langsung berjalan tanpa backend tambahan. Sebelum rilis
-- produksi/publik, disarankan migrasi ke Supabase Auth + hash password
-- dan membatasi policy per auth.uid() serta role admin.
-- --------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.profiles TO anon, authenticated;
GRANT ALL ON TABLE public.transactions TO anon, authenticated;
GRANT ALL ON TABLE public.trade_orders TO anon, authenticated;
GRANT ALL ON TABLE public.notifications TO anon, authenticated;
GRANT ALL ON TABLE public.company_bank_info TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_bank_info ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname, tablename
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('profiles', 'transactions', 'trade_orders', 'notifications', 'company_bank_info')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
    END LOOP;
END $$;

CREATE POLICY "Public access for profiles" ON public.profiles
FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public access for transactions" ON public.transactions
FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public access for trade_orders" ON public.trade_orders
FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public access for notifications" ON public.notifications
FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public access for company_bank_info" ON public.company_bank_info
FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Aktifkan Supabase Realtime agar perubahan saldo/transaksi/user otomatis
-- sinkron ke semua perangkat yang sedang membuka aplikasi
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'transactions'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'trade_orders'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.trade_orders;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'company_bank_info'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.company_bank_info;
        END IF;
    END IF;
END $$;

-- --------------------------------------------------------------------
-- 8. DATA AWAL (SEED ADMIN, USER DEMO, & REKENING PERUSAHAAN)
-- --------------------------------------------------------------------
INSERT INTO public.profiles (
    id, email, password, full_name, username, phone_number, is_admin, is_verified, balance, saved_bank_accounts
) VALUES
(
    'admin-dupoin-001',
    'admin@dupoin.com',
    'admin123',
    'Admin Dupoin Pro',
    'admin_dupoin',
    '+62 811-9876-5432',
    TRUE,
    TRUE,
    100000000.00,
    '[]'::jsonb
),
(
    'user-demo-001',
    'user@dupoin.com',
    'password123',
    'Trader Dupoin',
    'trader_dupoin',
    '+62 812-3456-7890',
    FALSE,
    TRUE,
    15000000.00,
    '[]'::jsonb
),
(
    'user-demo-002',
    'demo@dupoin.com',
    'password123',
    'Demo Trader',
    'demotrader',
    '+62 812-8888-9999',
    FALSE,
    TRUE,
    15000000.00,
    '[]'::jsonb
),
(
    'user-beta-003',
    'betat5713@gmail.com',
    'password123',
    'Beta Trader',
    'betatrader',
    '+62 813-7777-6666',
    FALSE,
    TRUE,
    25000000.00,
    '[]'::jsonb
)
ON CONFLICT (email) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    is_admin = EXCLUDED.is_admin,
    is_verified = EXCLUDED.is_verified;

-- Rekening Perusahaan Awal
INSERT INTO public.company_bank_info (id, bank_name, account_number, account_holder_name, is_active)
VALUES
('bank-bca-01', 'BCA', '8830192811', 'PT DUPOIN BERJAYA INDONESIA', TRUE),
('bank-mandiri-02', 'MANDIRI', '1270019283741', 'PT DUPOIN BERJAYA INDONESIA', TRUE),
('bank-bri-03', 'BRI', '034101002938301', 'PT DUPOIN BERJAYA INDONESIA', TRUE)
ON CONFLICT (id) DO NOTHING;

-- --------------------------------------------------------------------
-- 9. OPSIONAL: TAMBAHKAN AKUN ADMIN PRIBADI ANDA
-- Ganti <PASSWORD_ADMIN_ANDA> dengan password pilihan Anda lalu jalankan
-- --------------------------------------------------------------------
-- INSERT INTO public.profiles (
--     id, email, password, full_name, username, phone_number, is_admin, is_verified, balance, saved_bank_accounts
-- ) VALUES (
--     'admin-owner-001',
--     'seputarlowongan92@gmail.com',
--     '<PASSWORD_ADMIN_ANDA>',
--     'Owner Admin Dupoin',
--     'seputarlowongan92',
--     '',
--     TRUE,
--     TRUE,
--     100000000.00,
--     '[]'::jsonb
-- )
-- ON CONFLICT (email) DO UPDATE SET
--     is_admin = TRUE,
--     is_verified = TRUE,
--     password = EXCLUDED.password;

-- --------------------------------------------------------------------
-- 10. QUERY CEK DATA USER & ADMIN
-- --------------------------------------------------------------------
-- SELECT id, full_name, email, phone_number, is_admin, is_verified, balance, created_at
-- FROM public.profiles
-- ORDER BY is_admin DESC, created_at DESC;
