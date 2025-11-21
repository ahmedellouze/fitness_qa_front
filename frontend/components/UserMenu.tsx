"use client"

import React, { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { User, ChevronDown } from "lucide-react"

interface UserMenuProps {
  userData?: { name: string; email?: string; role?: string } | null
}

function UserMenu({ userData }: UserMenuProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const router = useRouter()
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  if (!userData) return null

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setUserMenuOpen(!userMenuOpen)}
        className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
      >
        <User className="w-4 h-4" />
        <span>{userData.name || 'User'}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
      </button>

      {userMenuOpen && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-50">
          <div className="py-1">
            <button
              onClick={() => {
                setUserMenuOpen(false)
                router.push('/profile')
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Voir le profil
            </button>
            <button
              onClick={() => {
                setUserMenuOpen(false)
                router.push('/profile?edit=true')
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Modifier nom et mot de passe
            </button>
            {userData?.role === 'expert' && (
              <button
                onClick={() => {
                  setUserMenuOpen(false)
                  router.push('/coach')
                }}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Aller au tableau de bord Coach
              </button>
            )}
            {userData?.role === 'requester' && (
              <button
                onClick={() => {
                  setUserMenuOpen(false)
                  router.push('/trainee')
                }}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Aller au tableau de bord Demandeur
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default React.memo(UserMenu)