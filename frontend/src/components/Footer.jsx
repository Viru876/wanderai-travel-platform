/**
 * WanderAI — Footer
 *
 * Site footer redesigned as an airline boarding-pass / ticket: a horizontal
 * `.ticket-card` split into a DEPARTURE stub (brand mark, tagline, blurb) on
 * the left, a perforated `.ticket-divider` with punch-hole notches in the
 * middle (desktop only), and a DESTINATION stub on the right holding the
 * quick navigation links and the developer credit block attributing the
 * project to Virendra Singh. Stacks vertically on mobile. Below the ticket,
 * a plain copyright line closes out the page.
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 * Requirements: 9.1, 13.1, 13.2, 13.4
 */

import { Link } from 'react-router-dom';
import { Github, Mail } from 'lucide-react';

const GITHUB_URL = 'https://github.com/Viru876';
const CONTACT_EMAIL = 'shekhawatvirendrasingh876@gmail.com';

/** Quick navigation targets rendered in the footer. */
const QUICK_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/community', label: 'Community' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/create', label: 'Create Plan' },
];

/**
 * Application footer rendered as a boarding-pass ticket, with branding on
 * the departure stub and navigation/developer credit on the destination stub.
 * @returns {JSX.Element}
 */
export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-white/10 bg-[rgba(15,10,4,0.7)] backdrop-blur-xl">
      <div className="section-container py-12">
        <div className="ticket-card grid grid-cols-1 gap-8 p-8 md:grid-cols-[1fr_auto_1fr] md:gap-8 md:p-10">
          {/* LEFT STUB — Departure */}
          <div className="flex flex-col justify-center">
            <span className="badge-warm w-fit">Departure</span>
            <p className="mt-2 text-2xl font-extrabold text-white">Your Location</p>

            <div className="mt-6 flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">
                ✈️
              </span>
              <span className="text-lg font-extrabold tracking-tight gradient-text">
                WanderAI
              </span>
            </div>
            <p className="mt-3 text-sm font-medium text-[var(--text-warm)]">
              Plan Smarter. Travel Better. Powered by AI.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
              AI-crafted, day-by-day itineraries enriched with live weather and
              smart expense tracking, all in one premium travel workspace.
            </p>
          </div>

          {/* MIDDLE — perforated ticket divider (desktop only) */}
          <div
            className="ticket-divider hidden self-stretch md:block md:w-8"
            aria-hidden="true"
          >
            <span className="ticket-notch ticket-notch-top" />
            <span className="ticket-notch ticket-notch-bottom" />
          </div>

          {/* RIGHT STUB — Destination */}
          <div className="flex flex-col justify-center">
            <span className="badge-warm w-fit">Destination</span>
            <p className="mt-2 text-2xl font-extrabold gradient-text">Anywhere</p>

            <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2">
              {/* Quick links */}
              <nav aria-label="Footer">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-warm)]">
                  Explore
                </h2>
                <ul className="mt-4 space-y-2">
                  {QUICK_LINKS.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="text-sm text-[var(--text-secondary)] transition-colors hover:text-white"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Developer credit */}
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-warm)]">
                  Developer
                </h2>
                <p className="mt-4 text-sm font-semibold text-white">
                  Built by Virendra Singh
                  <span className="text-[var(--text-secondary)]"> · IEC2024015 · IIIT Allahabad</span>
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition-colors hover:text-white"
                    aria-label="Developer GitHub profile"
                  >
                    <Github className="h-4 w-4" aria-hidden="true" />
                    github.com/Viru876
                  </a>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="inline-flex items-center gap-2 break-all text-sm text-[var(--text-secondary)] transition-colors hover:text-white"
                    aria-label="Email the developer"
                  >
                    <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {CONTACT_EMAIL}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-10 border-t border-white/10 pt-6 text-center text-xs text-[var(--text-secondary)]">
          &copy; {year} WanderAI · Virendra Singh. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
