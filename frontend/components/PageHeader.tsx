"use client"

import { Button } from "@/components/ui/button"
import { User, LogOut, Menu, ArrowLeft, Plus } from "lucide-react"

interface PageHeaderProps {
  sidebarOpen: boolean
  onToggleSidebar: () => void
  userData?: { name: string; email?: string; role?: string } | null
  onLogout: () => void
  title?: string
  showBackButton?: boolean
  onBack?: () => void
  showMenuButton?: boolean
  showNewQuestionButton?: boolean
  onNewQuestion?: () => void
}

export default function PageHeader({
  sidebarOpen,
  onToggleSidebar,
  userData,
  onLogout,
  title,
  showBackButton = false,
  onBack,
  showMenuButton = true,
  showNewQuestionButton = false,
  onNewQuestion
}: PageHeaderProps) {
  return (
    <header
      className={`border-b border-gray-200 bg-white fixed top-0 right-0 z-10 transition-all duration-300 ${
        sidebarOpen ? "left-80" : "left-0"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {!sidebarOpen && showMenuButton && (
            <Button variant="ghost" size="icon" onClick={onToggleSidebar}>
              <Menu className="w-5 h-5" />
            </Button>
          )}
          {showBackButton && onBack && (
            <Button variant="ghost" onClick={onBack} className="text-gray-600">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}
          {title && (
            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          )}
        </div>
        <div className="flex items-center gap-3">
          {showNewQuestionButton && onNewQuestion && userData?.role === 'requester' && (
            <Button
              onClick={onNewQuestion}
              className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white px-4 py-2"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle Question
            </Button>
          )}
          {userData && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <User className="w-4 h-4" />
              <span>{userData.name || 'User'}</span>
            </div>
          )}
          <Button variant="ghost" size="icon" onClick={onLogout}>
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  )
}
