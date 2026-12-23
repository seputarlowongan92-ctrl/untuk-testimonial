import { User, NotificationItem, SavedBankAccount } from '../types';
import { supabase } from './supabaseClient';

const LOCAL_STORAGE_SESSION_KEY = 'dupoin_active_session';
const LOCAL_STORAGE_USERS_KEY = 'dupoin_all_users';
const LOCAL_STORAGE_NOTIFS_KEY = 'dupoin_all_notifications';

// Default Accounts
const DEFAULT_USERS: Array<User & { password: string }> = [
  {
    id: 'user-demo-001',
    email: 'user@dupoin.com',
    fullName: 'Trader Dupoin',
    username: 'trader_dupoin',
    phoneNumber: '+62 812-3456-7890',
    isAdmin: false,
    isVerified: true,
    balance: 15000000,
    notifications: [
      {
        id: 'notif-1',
        userId: 'user-demo-001',
        message: 'Selamat datang di Platform Trading DUPOIN! Saldo akun Anda telah aktif.',
        date: new Date().toISOString(),
        read: false
      }
    ],
    password: 'password123'
  },
  {
    id: 'user-demo-002',
    email: 'demo@dupoin.com',
    fullName: 'Demo Trader',
    username: 'demotrader',
    phoneNumber: '+62 812-8888-9999',
    isAdmin: false,
    isVerified: true,
    balance: 15000000,
    notifications: [],
    password: 'password123'
  },
  {
    id: 'user-beta-003',
    email: 'betat5713@gmail.com',
    fullName: 'Beta Trader',
    username: 'betatrader',
    phoneNumber: '+62 813-7777-6666',
    isAdmin: false,
    isVerified: true,
    balance: 25000000,
    notifications: [],
    password: 'password123'
  },
  {
    id: 'admin-dupoin-001',
    email: 'admin@dupoin.com',
    fullName: 'Admin Dupoin Pro',
    username: 'admin_dupoin',
    phoneNumber: '+62 811-9876-5432',
    isAdmin: true,
    isVerified: true,
    balance: 100000000,
    notifications: [
      {
        id: 'notif-admin-1',
        userId: 'admin-dupoin-001',
        message: 'Sistem Admin Dupoin aktif dengan akses penuh ke manajemen member dan transaksi.',
        date: new Date().toISOString(),
        read: false
      }
    ],
    password: 'admin123'
  }
];

const ADMIN_CLAIMED_KEY = 'dupoin_admin_claimed';

const sanitizeUser = (user: User & { password?: string }): User => {
  const { password: _password, ...safeUser } = user;
  return safeUser;
};

const getLocalUsers = (): Array<User & { password: string }> => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_USERS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(DEFAULT_USERS));
      return DEFAULT_USERS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(DEFAULT_USERS));
      return DEFAULT_USERS;
    }
    // Ensure a default admin account is available if local storage came from an older seed
    const hasAnyAdmin = parsed.some((u: any) => u && u.isAdmin);
    if (!hasAnyAdmin) {
      const defaultAdmin = DEFAULT_USERS.find(u => u.isAdmin);
      if (defaultAdmin) {
        const merged = [...parsed, defaultAdmin];
        localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(merged));
        return merged;
      }
    }
    return parsed;
  } catch {
    return DEFAULT_USERS;
  }
};

const saveLocalUsers = (users: Array<User & { password: string }>) => {
  try {
    localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(users));
  } catch (e) {
    console.error('Failed to save local users', e);
  }
};

const getLocalSession = (): User | null => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SESSION_KEY);
    if (!raw) return null;
    return sanitizeUser(JSON.parse(raw));
  } catch {
    return null;
  }
};

const setLocalSession = (user: (User & { password?: string }) | null) => {
  try {
    if (!user) {
      localStorage.removeItem(LOCAL_STORAGE_SESSION_KEY);
    } else {
      localStorage.setItem(LOCAL_STORAGE_SESSION_KEY, JSON.stringify(sanitizeUser(user)));
    }
  } catch (e) {
    console.error('Failed to set session', e);
  }
};

const mapProfileToUser = (profile: any, authUser: any): User => {
  return {
    id: authUser?.id || profile?.id,
    email: profile.email || authUser?.email || '',
    fullName: profile.full_name || '',
    username: profile.username || (profile.email ? profile.email.split('@')[0] : 'user'),
    phoneNumber: profile.phone_number || '',
    isAdmin: profile.is_admin || false,
    isVerified: profile.is_verified ?? true,
    balance: (profile?.balance !== undefined && profile?.balance !== null) ? Number(profile.balance) : 15000000,
    notifications: [],
    profilePictureUrl: profile.profile_picture_url,
    savedBankAccounts: profile.saved_bank_accounts || profile.savedBankAccounts || [],
  };
};

const formatSupabaseWriteError = (err: any): string => {
  const code = err?.code || '';
  const message = err?.message || String(err || 'Unknown error');
  if (code === '23505' || message.toLowerCase().includes('duplicate key') || message.toLowerCase().includes('unique')) {
    return 'Email sudah terdaftar di database Supabase. Silakan gunakan email lain atau langsung Login.';
  }
  if (code === '42P01' || message.toLowerCase().includes('could not find the table') || message.toLowerCase().includes('does not exist')) {
    return 'Tabel profiles belum ada di Supabase. Jalankan kode SQL dari database.sql di Supabase SQL Editor terlebih dahulu.';
  }
  if (code === '42501' || message.toLowerCase().includes('row-level security')) {
    return 'Akses simpan ke tabel profiles ditolak oleh RLS Supabase. Pastikan policy di database.sql sudah dijalankan.';
  }
  return `Gagal menyimpan akun ke Supabase: ${message}`;
};

export const register = async (
  userData: Omit<User, 'id' | 'username' | 'isAdmin' | 'isVerified' | 'balance' | 'notifications' | 'profilePictureUrl'> & { password: string }
): Promise<{ user: User | null; error: string | null }> => {
  const cleanEmail = userData.email.trim().toLowerCase();
  const cleanName = userData.fullName.trim();
  const cleanPhone = (userData.phoneNumber || '').trim();
  const username = cleanEmail.split('@')[0];
  const nowIso = new Date().toISOString();
  const userId = 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const welcomeNotifId = 'notif-welcome-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const welcomeMsg = 'Selamat datang di DUPOIN! Akun Anda siap digunakan untuk trading.';

  // 1. Cek apakah email sudah terdaftar langsung di Supabase table `profiles`
  try {
    const { data: existingRows, error: checkError } = await supabase
      .from('profiles')
      .select('id')
      .ilike('email', cleanEmail)
      .limit(1);

    if (checkError) {
      return { user: null, error: formatSupabaseWriteError(checkError) };
    }
    if (existingRows && existingRows.length > 0) {
      return { user: null, error: 'Email sudah terdaftar di database. Silakan gunakan email lain atau langsung Login.' };
    }
  } catch (err: any) {
    return {
      user: null,
      error: `Tidak dapat terhubung ke database Supabase (${err?.message || 'periksa koneksi internet / konfigurasi Supabase'}).`
    };
  }

  // 2. Simpan langsung ke tabel Supabase `public.profiles`
  try {
    const { data: insertedProfile, error: insertError } = await supabase
      .from('profiles')
      .insert([{
        id: userId,
        email: cleanEmail,
        password: userData.password,
        full_name: cleanName,
        username,
        phone_number: cleanPhone,
        balance: 15000000,
        is_verified: true,
        is_admin: false,
        saved_bank_accounts: [],
        created_at: nowIso
      }])
      .select()
      .single();

    if (insertError) {
      return { user: null, error: formatSupabaseWriteError(insertError) };
    }

    // 3. Simpan notifikasi selamat datang ke tabel `public.notifications`
    await supabase.from('notifications').insert([{
      id: welcomeNotifId,
      user_id: insertedProfile.id,
      message: welcomeMsg,
      date: nowIso,
      read: false,
      created_at: nowIso
    }]);

    const mappedUser = mapProfileToUser(insertedProfile, null);
    mappedUser.notifications = [{
      id: welcomeNotifId,
      userId: insertedProfile.id,
      message: welcomeMsg,
      date: nowIso,
      read: false
    }];

    // 4. Sinkronkan ke cache lokal
    const localUsers = getLocalUsers().filter(u => u.email.toLowerCase() !== cleanEmail);
    localUsers.push({ ...mappedUser, password: userData.password });
    saveLocalUsers(localUsers);

    return { user: mappedUser, error: null };
  } catch (err: any) {
    return { user: null, error: formatSupabaseWriteError(err) };
  }
};

export const login = async (identifier: string, passwordAttempt: string): Promise<{ user: User | null; error: string | null }> => {
  const cleanId = identifier.trim().toLowerCase();
  const safeFilterId = cleanId.replace(/[",()]/g, '');

  // 1. Cek langsung ke tabel database `profiles`
  try {
    const { data: dbProfiles, error: dbError } = await supabase
      .from('profiles')
      .select('*')
      .or(`email.ilike."${safeFilterId}",phone_number.eq."${safeFilterId}",username.ilike."${safeFilterId}"`)
      .limit(1);

    if (!dbError && dbProfiles && dbProfiles.length > 0) {
      const dbUser = dbProfiles[0];
      if (dbUser.password) {
        if (dbUser.password === passwordAttempt) {
          const loggedInUser = mapProfileToUser(dbUser, null);
          setLocalSession(loggedInUser);

          // Sinkronisasi ke cache lokal
          const localUsers = getLocalUsers();
          const existingIdx = localUsers.findIndex(u => u.id === dbUser.id || u.email.toLowerCase() === dbUser.email?.toLowerCase());
          if (existingIdx >= 0) {
            localUsers[existingIdx] = { ...loggedInUser, password: passwordAttempt };
          } else {
            localUsers.push({ ...loggedInUser, password: passwordAttempt });
          }
          saveLocalUsers(localUsers);
          return { user: loggedInUser, error: null };
        } else {
          return { user: null, error: 'Password yang Anda masukkan salah.' };
        }
      }
    }
  } catch (err) {
    console.warn('Database profiles check fallback', err);
  }

  // 2. Coba Supabase cloud Auth jika tersedia
  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: identifier,
      password: passwordAttempt,
    });

    if (!authError && authData?.user) {
      const profileResponse = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      const loggedInUser = mapProfileToUser(profileResponse.data || { balance: 15000000 }, authData.user);
      setLocalSession(loggedInUser);
      return { user: loggedInUser, error: null };
    }
  } catch {
    // fallback
  }

  // 3. Fallback akun lokal bawaan (Demo Trader / Admin Dupoin)
  const localUsers = getLocalUsers();
  const matchedUser = localUsers.find(
    u => (u.email.toLowerCase() === cleanId || u.phoneNumber === identifier.trim() || u.username.toLowerCase() === cleanId)
  );

  if (matchedUser) {
    if (matchedUser.password === passwordAttempt) {
      const safeUser = sanitizeUser(matchedUser);
      setLocalSession(safeUser);
      return { user: safeUser, error: null };
    } else {
      return { user: null, error: 'Password yang Anda masukkan salah.' };
    }
  }

  return { user: null, error: 'Akun tidak terdaftar di database atau email/password salah.' };
};

export const logout = async (): Promise<void> => {
  setLocalSession(null);
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore
  }
};

export const getCurrentUser = async (): Promise<User | null> => {
  // Check local session first, then sync latest profile fields from Supabase
  const sessionUser = getLocalSession();
  if (sessionUser) {
    try {
      const { data: remoteProfile, error: remoteError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', sessionUser.id)
        .maybeSingle();

      if (!remoteError && remoteProfile) {
        const syncedUser = mapProfileToUser(remoteProfile, null);
        const localUsers = getLocalUsers();
        const existingIdx = localUsers.findIndex(u => u.id === syncedUser.id);
        if (existingIdx >= 0) {
          syncedUser.notifications = localUsers[existingIdx].notifications || [];
          localUsers[existingIdx] = { ...localUsers[existingIdx], ...syncedUser };
          saveLocalUsers(localUsers);
        }
        setLocalSession(syncedUser);
        return syncedUser;
      }
    } catch {
      // Fallback to local cache when offline
    }

    const localUsers = getLocalUsers();
    const updated = localUsers.find(u => u.id === sessionUser.id);
    if (updated) {
      return sanitizeUser(updated);
    }
    return sessionUser;
  }

  // Fallback to Supabase session
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session?.user) return null;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (!profileData) return null;

    const user = mapProfileToUser(profileData, session.user);
    setLocalSession(user);
    return user;
  } catch {
    return null;
  }
};

export const updateUserNotification = async (userId: string, notificationId: string, read: boolean): Promise<void> => {
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  if (u && u.notifications) {
    u.notifications = u.notifications.map(n => n.id === notificationId ? { ...n, read } : n);
    saveLocalUsers(localUsers);
    const session = getLocalSession();
    if (session && session.id === userId) {
      session.notifications = u.notifications;
      setLocalSession(session);
    }
  }

  try {
    await supabase.from('notifications').update({ read }).eq('id', notificationId).eq('user_id', userId);
  } catch {
    // local fallback handled
  }
};

export const getUserNotifications = async (userId: string): Promise<NotificationItem[]> => {
  let dbNotifs: NotificationItem[] = [];
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (!error && Array.isArray(data)) {
      dbNotifs = data.map((n: any) => ({
        id: n.id,
        userId: n.user_id,
        message: n.message,
        date: n.date,
        read: Boolean(n.read),
      }));
    }
  } catch (err) {
    console.warn('Error fetching notifications from Supabase:', err);
  }

  const localUsers = getLocalUsers();
  const u = localUsers.find(usr => usr.id === userId);
  const localNotifs = u?.notifications || [];

  const map = new Map<string, NotificationItem>();
  for (const item of localNotifs) {
    map.set(item.id, item);
  }
  for (const item of dbNotifs) {
    map.set(item.id, item);
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
};

export const addUserNotification = async (userId: string, message: string): Promise<void> => {
  const notifId = 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  const newNotif: NotificationItem = {
    id: notifId,
    userId,
    message,
    date: new Date().toISOString(),
    read: false
  };

  if (u) {
    u.notifications = [newNotif, ...(u.notifications || [])];
    saveLocalUsers(localUsers);
    const session = getLocalSession();
    if (session && session.id === userId) {
      session.notifications = u.notifications;
      setLocalSession(session);
    }
  }

  try {
    await supabase.from('notifications').insert([{ 
      id: notifId, 
      user_id: userId, 
      message, 
      date: newNotif.date, 
      read: false 
    }]);
  } catch {
    // local fallback handled
  }
};

export const updateUserBalance = async (userId: string, newBalance: number): Promise<void> => {
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  if (u) {
    u.balance = newBalance;
    saveLocalUsers(localUsers);
    const session = getLocalSession();
    if (session && session.id === userId) {
      session.balance = newBalance;
      setLocalSession(session);
    }
  }

  try {
    await supabase.from('profiles').update({ balance: newBalance }).eq('id', userId);
  } catch {
    // local fallback handled
  }
};

export const getAllUsers = async (): Promise<User[]> => {
  try {
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(profiles)) {
      return profiles.map((p: any) => mapProfileToUser(p, null));
    }
  } catch {
    // fallback to local users when offline
  }

  const localUsers = getLocalUsers();
  return localUsers.map(u => ({
    id: u.id,
    fullName: u.fullName,
    username: u.username,
    email: u.email,
    phoneNumber: u.phoneNumber,
    isAdmin: u.isAdmin,
    isVerified: u.isVerified,
    balance: u.balance,
    notifications: u.notifications || [],
    profilePictureUrl: u.profilePictureUrl,
    savedBankAccounts: u.savedBankAccounts || []
  }));
};

export const updateUserInfo = async (updatedData: Partial<User>): Promise<void> => {
  if (!updatedData.id) return;
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === updatedData.id);
  if (u) {
    if (updatedData.fullName) u.fullName = updatedData.fullName;
    if (updatedData.phoneNumber) u.phoneNumber = updatedData.phoneNumber;
    if (updatedData.profilePictureUrl) u.profilePictureUrl = updatedData.profilePictureUrl;
    if (updatedData.isVerified !== undefined) u.isVerified = updatedData.isVerified;
    if (updatedData.savedBankAccounts !== undefined) u.savedBankAccounts = updatedData.savedBankAccounts;
    saveLocalUsers(localUsers);
    const session = getLocalSession();
    if (session && session.id === updatedData.id) {
      Object.assign(session, updatedData);
      setLocalSession(session);
    }
  }

  try {
    const updates: any = {};
    if (updatedData.fullName) updates.full_name = updatedData.fullName;
    if (updatedData.phoneNumber) updates.phone_number = updatedData.phoneNumber;
    if (updatedData.profilePictureUrl) updates.profile_picture_url = updatedData.profilePictureUrl;
    if (updatedData.isVerified !== undefined) updates.is_verified = updatedData.isVerified;
    if (updatedData.savedBankAccounts !== undefined) updates.saved_bank_accounts = updatedData.savedBankAccounts;
    await supabase.from('profiles').update(updates).eq('id', updatedData.id);
  } catch {
    // handled locally
  }
};

export const addSavedBankAccount = async (
  userId: string,
  accountData: { bankName: string; accountNumber: string; accountHolderName: string; isPrimary?: boolean }
): Promise<SavedBankAccount | null> => {
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  if (!u) return null;

  const existingAccounts: SavedBankAccount[] = u.savedBankAccounts || [];
  const isFirst = existingAccounts.length === 0;
  const shouldBePrimary = isFirst ? true : Boolean(accountData.isPrimary);

  let updatedList = existingAccounts;
  if (shouldBePrimary) {
    updatedList = updatedList.map(acc => ({ ...acc, isPrimary: false }));
  }

  const newAccount: SavedBankAccount = {
    id: 'bank-acc-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    bankName: accountData.bankName.trim(),
    accountNumber: accountData.accountNumber.trim(),
    accountHolderName: accountData.accountHolderName.trim().toUpperCase(),
    isPrimary: shouldBePrimary,
    createdAt: new Date().toISOString(),
  };

  updatedList = [newAccount, ...updatedList];
  u.savedBankAccounts = updatedList;
  saveLocalUsers(localUsers);

  const session = getLocalSession();
  if (session && session.id === userId) {
    session.savedBankAccounts = updatedList;
    setLocalSession(session);
  }

  try {
    await supabase.from('profiles').update({ saved_bank_accounts: updatedList }).eq('id', userId);
  } catch {
    // handled locally
  }

  return newAccount;
};

export const removeSavedBankAccount = async (userId: string, accountId: string): Promise<boolean> => {
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  if (!u || !u.savedBankAccounts) return false;

  let updatedList = u.savedBankAccounts.filter(acc => acc.id !== accountId);
  // If the deleted account was primary, set the first remaining one as primary
  if (updatedList.length > 0 && !updatedList.some(acc => acc.isPrimary)) {
    updatedList[0] = { ...updatedList[0], isPrimary: true };
  }

  u.savedBankAccounts = updatedList;
  saveLocalUsers(localUsers);

  const session = getLocalSession();
  if (session && session.id === userId) {
    session.savedBankAccounts = updatedList;
    setLocalSession(session);
  }

  try {
    await supabase.from('profiles').update({ saved_bank_accounts: updatedList }).eq('id', userId);
  } catch {
    // handled locally
  }

  return true;
};

export const setPrimarySavedBankAccount = async (userId: string, accountId: string): Promise<boolean> => {
  const localUsers = getLocalUsers();
  const u = localUsers.find(user => user.id === userId);
  if (!u || !u.savedBankAccounts) return false;

  const updatedList = u.savedBankAccounts.map(acc => ({
    ...acc,
    isPrimary: acc.id === accountId,
  }));

  u.savedBankAccounts = updatedList;
  saveLocalUsers(localUsers);

  const session = getLocalSession();
  if (session && session.id === userId) {
    session.savedBankAccounts = updatedList;
    setLocalSession(session);
  }

  try {
    await supabase.from('profiles').update({ saved_bank_accounts: updatedList }).eq('id', userId);
  } catch {
    // handled locally
  }

  return true;
};

export const adminCreateUser = async (
  userData: Omit<User, 'id' | 'username' | 'notifications'> & { password: string }
): Promise<{ user: User | null; error: string | null }> => {
  const cleanEmail = userData.email.trim().toLowerCase();
  const cleanName = userData.fullName.trim();
  const cleanPhone = (userData.phoneNumber || '').trim();
  const userId = 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const username = cleanEmail.split('@')[0];
  const nowIso = new Date().toISOString();
  const notifId = 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const notifMsg = 'Akun Anda telah dibuat oleh Administrator.';

  // 1. Cek duplikasi email langsung di Supabase `profiles`
  try {
    const { data: existingRows, error: checkError } = await supabase
      .from('profiles')
      .select('id')
      .ilike('email', cleanEmail)
      .limit(1);

    if (checkError) {
      return { user: null, error: formatSupabaseWriteError(checkError) };
    }
    if (existingRows && existingRows.length > 0) {
      return { user: null, error: 'Email sudah terdaftar di database Supabase.' };
    }
  } catch (err: any) {
    return {
      user: null,
      error: `Tidak dapat terhubung ke database Supabase (${err?.message || 'periksa koneksi internet / konfigurasi Supabase'}).`
    };
  }

  // 2. Simpan langsung ke tabel Supabase `public.profiles`
  try {
    const { data: insertedProfile, error: dbError } = await supabase
      .from('profiles')
      .insert([
        {
          id: userId,
          email: cleanEmail,
          password: userData.password,
          full_name: cleanName,
          username,
          phone_number: cleanPhone,
          is_admin: userData.isAdmin || false,
          is_verified: userData.isVerified ?? true,
          balance: userData.balance || 0,
          saved_bank_accounts: [],
          created_at: nowIso
        }
      ])
      .select()
      .single();

    if (dbError) {
      return { user: null, error: formatSupabaseWriteError(dbError) };
    }

    // 3. Simpan notifikasi awal ke tabel `public.notifications`
    await supabase.from('notifications').insert([{
      id: notifId,
      user_id: insertedProfile.id,
      message: notifMsg,
      date: nowIso,
      read: false,
      created_at: nowIso
    }]);

    const mappedUser = mapProfileToUser(insertedProfile, null);
    mappedUser.notifications = [{
      id: notifId,
      userId: insertedProfile.id,
      message: notifMsg,
      date: nowIso,
      read: false
    }];

    // 4. Sinkronkan ke cache lokal agar langsung tersedia juga secara lokal
    const localUsers = getLocalUsers().filter(u => u.email.toLowerCase() !== cleanEmail);
    localUsers.push({ ...mappedUser, password: userData.password });
    saveLocalUsers(localUsers);

    return { user: mappedUser, error: null };
  } catch (dbErr: any) {
    return { user: null, error: formatSupabaseWriteError(dbErr) };
  }
};

export const hasClaimedCustomAdmin = (): boolean => {
  try {
    if (localStorage.getItem(ADMIN_CLAIMED_KEY) === 'true') {
      return true;
    }
    const localUsers = getLocalUsers();
    return localUsers.some(u => u.isAdmin && u.id !== 'admin-dupoin-001');
  } catch {
    return false;
  }
};

export const claimAdminAccount = async (adminData: {
  fullName: string;
  email: string;
  phoneNumber?: string;
  password: string;
}): Promise<{ user: User | null; error: string | null }> => {
  const cleanEmail = adminData.email.trim().toLowerCase();
  const cleanName = adminData.fullName.trim();
  const cleanPhone = (adminData.phoneNumber || '').trim();

  if (!cleanName || !cleanEmail || !adminData.password) {
    return { user: null, error: 'Nama lengkap, email, dan password wajib diisi.' };
  }
  if (!/\S+@\S+\.\S+/.test(cleanEmail)) {
    return { user: null, error: 'Format email tidak valid.' };
  }
  if (adminData.password.length < 6) {
    return { user: null, error: 'Password minimal 6 karakter.' };
  }

  if (hasClaimedCustomAdmin()) {
    return {
      user: null,
      error: 'Akun Admin Panel sudah pernah dibuat. Silakan login menggunakan akun Admin tersebut.'
    };
  }

  try {
    const { data: existingCloudAdmins, error: cloudCheckErr } = await supabase
      .from('profiles')
      .select('id')
      .eq('is_admin', true)
      .neq('id', 'admin-dupoin-001')
      .limit(1);

    if (!cloudCheckErr && existingCloudAdmins && existingCloudAdmins.length > 0) {
      localStorage.setItem(ADMIN_CLAIMED_KEY, 'true');
      return {
        user: null,
        error: 'Akun Admin Panel sudah terdaftar di database. Silakan login menggunakan akun Admin tersebut.'
      };
    }
  } catch {
    // Continue with local claim if cloud DB is unreachable
  }

  const localUsers = getLocalUsers();
  const existingIndex = localUsers.findIndex(u => u.email.toLowerCase() === cleanEmail);
  const nowIso = new Date().toISOString();

  let adminUserWithPwd: User & { password: string };

  if (existingIndex >= 0) {
    const existing = localUsers[existingIndex];
    adminUserWithPwd = {
      ...existing,
      fullName: cleanName,
      phoneNumber: cleanPhone || existing.phoneNumber,
      isAdmin: true,
      isVerified: true,
      password: adminData.password,
      notifications: [
        {
          id: 'notif-admin-claim-' + Date.now(),
          userId: existing.id,
          message: 'Hak akses Administrator (Admin Panel) telah diaktifkan untuk akun Anda.',
          date: nowIso,
          read: false
        },
        ...(existing.notifications || [])
      ]
    };
    localUsers[existingIndex] = adminUserWithPwd;
  } else {
    const adminId = 'admin-' + Date.now();
    adminUserWithPwd = {
      id: adminId,
      email: cleanEmail,
      fullName: cleanName,
      username: cleanEmail.split('@')[0],
      phoneNumber: cleanPhone,
      isAdmin: true,
      isVerified: true,
      balance: 100000000,
      notifications: [
        {
          id: 'notif-admin-claim-' + Date.now(),
          userId: adminId,
          message: 'Akun Admin Panel Anda berhasil dibuat dengan akses penuh.',
          date: nowIso,
          read: false
        }
      ],
      password: adminData.password,
      savedBankAccounts: []
    };
    localUsers.push(adminUserWithPwd);
  }

  try {
    const { error: upsertError } = await supabase.from('profiles').upsert({
      id: adminUserWithPwd.id,
      email: adminUserWithPwd.email,
      password: adminUserWithPwd.password,
      full_name: adminUserWithPwd.fullName,
      username: adminUserWithPwd.username,
      phone_number: adminUserWithPwd.phoneNumber,
      is_admin: true,
      is_verified: true,
      balance: adminUserWithPwd.balance,
      saved_bank_accounts: adminUserWithPwd.savedBankAccounts || [],
      created_at: nowIso
    });

    if (upsertError) {
      return { user: null, error: formatSupabaseWriteError(upsertError) };
    }

    const adminNotif = adminUserWithPwd.notifications[0];
    if (adminNotif) {
      await supabase.from('notifications').insert([{
        id: adminNotif.id,
        user_id: adminUserWithPwd.id,
        message: adminNotif.message,
        date: adminNotif.date,
        read: false,
        created_at: adminNotif.date
      }]);
    }
  } catch (err: any) {
    return {
      user: null,
      error: `Tidak dapat menyimpan akun Admin ke Supabase (${err?.message || 'periksa koneksi / tabel Supabase'}).`
    };
  }

  saveLocalUsers(localUsers);
  localStorage.setItem(ADMIN_CLAIMED_KEY, 'true');

  const safeAdmin = sanitizeUser(adminUserWithPwd);
  setLocalSession(safeAdmin);
  return { user: safeAdmin, error: null };
};

export const verifyEmail = async (email: string) => true;
