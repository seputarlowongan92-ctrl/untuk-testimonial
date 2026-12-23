import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon } from '@heroicons/react/24/outline';

interface WalletLayoutProps {
  children: React.ReactNode;
}

const WalletLayout: React.FC<WalletLayoutProps> = ({ children }) => {
  return (
    <div className="container mx-auto max-w-5xl">
      <div className="mb-5 bg-white border border-gray-200 p-5 sm:p-6 rounded-xl shadow-xs">
        {/* IDR Wallet Title */}
        <h2 className="text-2xl text-[#3F4A54] font-medium tracking-tight">IDR Wallet</h2>

        {/* Full-Width Breadcrumb Bar matching reference */}
        <nav
          aria-label="Breadcrumb"
          className="bg-[#E3E7ED] py-2.5 px-4 rounded-md flex items-center text-sm text-[#5F6B76] mt-4 w-full"
        >
          <Link to="/" className="flex items-center hover:text-[#3F4A54] transition-colors whitespace-nowrap shrink-0">
            <svg
              className="w-4 h-4 mr-2 text-[#49545E] shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 3a9 9 0 0 0-9 9c0 2.75 1.24 5.21 3.19 6.86a1 1 0 0 0 1.44-.12l1.4-1.68a1 1 0 0 0-.13-1.4A5.5 5.5 0 1 1 17.5 12c0 1.38-.51 2.64-1.35 3.6a1 1 0 0 0-.1 1.38l1.34 1.66a1 1 0 0 0 1.44.14A8.97 8.97 0 0 0 21 12a9 9 0 0 0-9-9zm3.71 5.29-3.95 3.04a1.5 1.5 0 1 0 1.91 1.91l3.04-3.95a.75.75 0 0 0-1-1z" />
            </svg>
            <span>Home</span>
          </Link>
          <ChevronRightIcon className="w-3.5 h-3.5 mx-2.5 text-[#8B95A1] shrink-0" />
          <span className="text-[#49545E] whitespace-nowrap shrink-0">IDR Wallet</span>
        </nav>
      </div>

      {children}
    </div>
  );
};

export default WalletLayout;