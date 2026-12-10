import React from 'react';
import Link from 'next/link';
import { Mail, Phone, MessageSquare } from 'lucide-react';

const WHATSAPP_URL = 'https://wa.me/8801625256699';
const FACEBOOK_URL = 'https://www.facebook.com/share/1MKoAwEjZp/';
const INSTAGRAM_URL = 'https://www.instagram.com/figbrickss?dmpr=ZG42dHQ3dDVtOHgx';

export default function Footer() {
  return (
    <>
      <footer className="w-full bg-[#d91e18] text-white pt-12 pb-8 mt-16">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand info */}
          <div>
            <h3 className="text-xl font-bold uppercase tracking-wider mb-3">Figbricks</h3>
            <p className="text-xs leading-relaxed text-red-100">
              Providing collectible minifigs of fictional characters.
            </p>
            <div className="flex gap-3 mt-4">
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Figbricks on Facebook"
                title="Facebook"
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Figbricks on Instagram"
                title="Instagram"
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.55 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                </svg>
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Figbricks on WhatsApp"
                title="WhatsApp (01625256699)"
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.82 14.12c-.25.7-1.44 1.34-1.99 1.42-.51.08-1.15.11-1.85-.11-.42-.14-.97-.32-1.67-.62-2.94-1.27-4.86-4.24-5.01-4.44-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.78-.37.2 0 .39 0 .56.01.18.01.42-.07.66.5.25.59.84 2.05.91 2.2.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.31.39-.44.52-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.12 1.35 2.42 1.5.3.15.47.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.96.3.15.5.22.57.34.08.13.08.73-.17 1.43z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Contact Us */}
          <div>
            <h4 className="text-base font-semibold mb-3">Contact Us</h4>
            <div className="space-y-2 text-xs text-red-100">
              <a href="mailto:figbrickss@gmail.com" className="flex items-center gap-2 hover:underline">
                <Mail className="w-3.5 h-3.5" />
                <span>figbrickss@gmail.com</span>
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>01625256699 (WhatsApp)</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-base font-semibold mb-3">Quick Links</h4>
            <ul className="space-y-2 text-xs text-red-100">
              <li>
                <Link href="/policy" className="hover:underline">
                  Return & Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:underline">
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:underline">
                  About us
                </Link>
              </li>
            </ul>
          </div>

          {/* Useful Links */}
          <div>
            <h4 className="text-base font-semibold mb-3">Useful Links</h4>
            <ul className="space-y-2 text-xs text-red-100">
              <li>
                <Link href="/why-shop" className="hover:underline">
                  Why Shop Online with Us
                </Link>
              </li>
              <li>
                <Link href="/payment-methods" className="hover:underline">
                  Online Payment Methods
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:underline">
                  After Sales Support
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:underline">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-red-500/50 mt-10 pt-4 text-center text-xs text-red-200">
          Copyright © 2026 www.figbricks.com
        </div>
      </footer>

      {/* Floating Red WhatsApp Chat Button */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-6 right-6 w-12 h-12 bg-[#d91e18] text-white rounded-full shadow-lg flex items-center justify-center hover:scale-110 active:scale-95 transition z-40"
        aria-label="Contact via WhatsApp (01625256699)"
        title="Chat on WhatsApp: 01625256699"
      >
        <MessageSquare className="w-6 h-6 fill-white" />
      </a>
    </>
  );
}
