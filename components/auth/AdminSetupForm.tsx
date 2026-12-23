import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  EnvelopeIcon,
  LockClosedIcon,
  PhoneIcon,
  UserIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import Input from '../common/Input';
import Button from '../common/Button';
import { useAuth } from '../../context/AuthContext';

interface AdminSetupFormProps {
  theme?: 'dark' | 'light';
  defaultEmail?: string;
  defaultFullName?: string;
  defaultPhoneNumber?: string;
}

const AdminSetupForm: React.FC<AdminSetupFormProps> = ({
  theme = 'dark',
  defaultEmail = '',
  defaultFullName = '',
  defaultPhoneNumber = '',
}) => {
  const [fullName, setFullName] = useState(defaultFullName);
  const [email, setEmail] = useState(defaultEmail);
  const [phoneNumber, setPhoneNumber] = useState(defaultPhoneNumber);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const { claimAdminAccount, hasClaimedCustomAdmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  const isDark = theme === 'dark';
  const inputClassName = isDark
    ? 'bg-slate-800/60 border-gray-700 text-white focus:border-primary'
    : 'bg-white border-gray-300 text-[#45545C]';

  const validate = () => {
    const newErrors: { [key: string]: string } = {};
    if (!fullName.trim()) newErrors.fullName = 'Nama lengkap wajib diisi.';
    if (!email.trim()) newErrors.email = 'Email Admin wajib diisi.';
    else if (!/\S+@\S+\.\S+/.test(email.trim())) newErrors.email = 'Format email tidak valid.';
    if (!password) newErrors.password = 'Password wajib diisi.';
    else if (password.length < 6) newErrors.password = 'Password minimal 6 karakter.';
    if (password !== confirmPassword) newErrors.confirmPassword = 'Konfirmasi password tidak cocok.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const result = await claimAdminAccount({
      fullName: fullName.trim(),
      email: email.trim(),
      phoneNumber: phoneNumber.trim(),
      password,
    });

    if (result.success) {
      navigate('/admin');
    } else {
      setErrors(prev => ({
        ...prev,
        api: result.error || 'Gagal membuat akun Admin Panel.',
      }));
    }
  };

  if (hasClaimedCustomAdmin) {
    return (
      <div className="text-center space-y-5 py-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
          <ShieldCheckIcon className="w-8 h-8 text-[#08B9ED]" />
        </div>
        <div>
          <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-[#45545C]'}`}>
            Akun Admin Panel Sudah Aktif
          </h2>
          <p className={`text-sm mt-2 leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#89939D]'}`}>
            Akun Admin Panel sudah pernah dibuat sebelumnya. Silakan masuk menggunakan akun Admin Anda, atau hubungi Administrator utama untuk menambahkan akun Admin baru.
          </p>
        </div>
        {isDark ? (
          <Link to="/" className="block">
            <Button fullWidth size="lg">
              Kembali ke Halaman Login
            </Button>
          </Link>
        ) : (
          <Button
            fullWidth
            size="lg"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            Keluar &amp; Login sebagai Admin
          </Button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="text-center mb-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#08B9ED]/15 border border-[#08B9ED]/30 flex items-center justify-center mb-3">
          <ShieldCheckIcon className="w-7 h-7 text-[#08B9ED]" />
        </div>
        <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-[#45545C]'}`}>
          Buat Akun Admin Panel
        </h2>
        <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-[#89939D]'}`}>
          Daftarkan akun Administrator untuk mengelola member, deposit, dan penarikan.
        </p>
      </div>

      {errors.api && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-xs text-center font-medium">
          {errors.api}
        </div>
      )}

      <div className="space-y-3.5">
        <div>
          <label htmlFor="adminFullName" className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-[#45545C]'}`}>
            Nama Lengkap Admin
          </label>
          <Input
            id="adminFullName"
            placeholder="Contoh: Admin Dupoin"
            icon={<UserIcon />}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setErrors(prev => ({ ...prev, fullName: undefined, api: undefined }));
            }}
            error={errors.fullName}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="adminEmail" className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-[#45545C]'}`}>
            Email Admin
          </label>
          <Input
            id="adminEmail"
            type="email"
            placeholder="nama@email.com"
            icon={<EnvelopeIcon />}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors(prev => ({ ...prev, email: undefined, api: undefined }));
            }}
            error={errors.email}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="adminPhone" className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-[#45545C]'}`}>
            Nomor WhatsApp / Telepon (Opsional)
          </label>
          <Input
            id="adminPhone"
            type="tel"
            placeholder="08123456789"
            icon={<PhoneIcon />}
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumber(e.target.value);
              setErrors(prev => ({ ...prev, phoneNumber: undefined, api: undefined }));
            }}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="adminPassword" className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-[#45545C]'}`}>
            Password Admin
          </label>
          <Input
            id="adminPassword"
            type="password"
            placeholder="Minimal 6 karakter"
            icon={<LockClosedIcon />}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors(prev => ({ ...prev, password: undefined, api: undefined }));
            }}
            error={errors.password}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="adminConfirmPassword" className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-[#45545C]'}`}>
            Konfirmasi Password Admin
          </label>
          <Input
            id="adminConfirmPassword"
            type="password"
            placeholder="Ulangi password"
            icon={<LockClosedIcon />}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrors(prev => ({ ...prev, confirmPassword: undefined, api: undefined }));
            }}
            error={errors.confirmPassword}
            className={inputClassName}
          />
        </div>
      </div>

      <div className="pt-2">
        <Button type="submit" fullWidth size="lg" isLoading={isLoading} disabled={isLoading}>
          Buat Akun &amp; Masuk Admin Panel
        </Button>
      </div>

      {isDark && (
        <p className="text-center text-gray-400 text-xs pt-2">
          Sudah punya akun Admin?{' '}
          <Link to="/" className="text-primary hover:text-cyan-300 font-semibold ml-1">
            Login di sini
          </Link>
        </p>
      )}
    </form>
  );
};

export default AdminSetupForm;
