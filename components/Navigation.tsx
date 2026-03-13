'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { useState } from 'react'

export default function Navigation() {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/conversations', label: 'Conversations' },
    { href: '/settings', label: 'Settings' },
  ]

  const isActive = (href: string) => pathname === href

  return (
    <nav className="border-b border-border bg-card sticky top-0 z-40">
      <div className="px-4 md:px-8 py-3 flex items-center justify-between max-w-7xl mx-auto w-full">
        {/* Logo Section */}
        <Link href="/dashboard" className="flex items-center gap-3 flex-shrink-0">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
            <span className="text-sm font-bold text-primary-foreground">R</span>
          </div>
          
          <div className="hidden sm:flex flex-col">
            <h1 className="text-sm font-bold text-foreground">Riverwood AI</h1>
            <p className="text-xs text-muted-foreground">Assistant</p>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden md:flex items-center gap-1 flex-1 px-8">
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`px-3 py-2 text-sm font-medium rounded transition-colors ${
                isActive(href)
                  ? 'text-primary bg-primary/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Status & Profile */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded text-xs bg-muted/50 border border-border">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            <span className="text-muted-foreground">Online</span>
          </div>

          <div className="w-8 h-8 rounded bg-muted flex items-center justify-center text-xs font-bold text-foreground hidden md:flex">
            SA
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden text-muted-foreground hover:text-foreground transition-colors p-1"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-card">
          <div className="px-4 py-3 space-y-2">
            {navItems.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2 text-sm rounded transition-colors ${
                  isActive(href)
                    ? 'text-primary bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}
