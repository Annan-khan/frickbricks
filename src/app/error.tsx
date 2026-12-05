'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error boundary:', error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center bg-white">
      <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-gray-900">
          Something went wrong loading this page
        </h2>
        <p className="text-sm text-gray-500">
          We hit a temporary hiccup. Please try again or return to the homepage.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="bg-[#d91e18] hover:bg-[#b81410] text-white font-semibold text-sm px-5 py-2.5 rounded-md transition"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold text-sm px-5 py-2.5 rounded-md transition"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
