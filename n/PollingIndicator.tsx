"use client"

import { Badge } from "@/components/ui/badge"
import { RefreshCw } from "lucide-react"

interface PollingIndicatorProps {
  isActive: boolean
  intervalSeconds: number
  isVisible: boolean
  className?: string
}

/**
 * Composant visuel qui indique l'état du polling
 */
export function PollingIndicator({ 
  isActive, 
  intervalSeconds, 
  isVisible,
  className = "" 
}: PollingIndicatorProps) {
  
  // Déterminer la couleur selon l'état
  const getStatusColor = () => {
    if (!isVisible) return "bg-gray-500"
    if (isActive) return "bg-green-500"
    return "bg-yellow-500"
  }

  const getStatusText = () => {
    if (!isVisible) return "Onglet inactif"
    if (isActive) return "Actif"
    return "Ralenti"
  }

  return (
    <div className={`flex items-center gap-2 text-xs ${className}`}>
      <Badge variant="outline" className="flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full ${getStatusColor()} animate-pulse`} />
        <span>{getStatusText()}</span>
      </Badge>
      
      <span className="text-gray-500 flex items-center gap-1">
        <RefreshCw className="w-3 h-3" />
        {intervalSeconds}s
      </span>
    </div>
  )
}

/**
 * Version compacte pour les headers
 */
export function PollingIndicatorCompact({ 
  isActive, 
  intervalSeconds 
}: { 
  isActive: boolean
  intervalSeconds: number 
}) {
  return (
    <div className="flex items-center gap-1 text-xs text-gray-500">
      <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-yellow-500'} animate-pulse`} />
      <span>{intervalSeconds}s</span>
    </div>
  )
}
