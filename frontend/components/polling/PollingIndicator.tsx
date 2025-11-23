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
 * Affiche l'intervalle actuel et l'état d'activité
 */
export function PollingIndicator({
  isActive,
  intervalSeconds,
  isVisible,
  className = ''
}: PollingIndicatorProps) {
  const getStatusColor = () => {
    if (!isVisible) return "bg-gray-500"
    if (!isActive) return "bg-red-500"
    if (intervalSeconds <= 15) return "bg-green-500" // Actif
    if (intervalSeconds <= 60) return "bg-blue-500" // Normal
    return "bg-yellow-500" // Inactif
  }

  const getStatusText = () => {
    if (!isVisible) return "Tab caché"
    if (!isActive) return "Arrêté"
    if (intervalSeconds <= 15) return "Actif"
    if (intervalSeconds <= 60) return "Normal"
    return "Éco"
  }

  const formatInterval = (seconds: number) => {
    if (seconds >= 60) {
      return `${Math.round(seconds / 60)}min`
    }
    return `${seconds}s`
  }

  return (
    <Badge
      variant="secondary"
      className={`${getStatusColor()} text-white flex items-center gap-1 text-xs ${className}`}
    >
      <RefreshCw
        className={`w-3 h-3 ${isActive && isVisible ? 'animate-spin' : ''}`}
      />
      <span>
        {getStatusText()} • {formatInterval(intervalSeconds)}
      </span>
    </Badge>
  )
}

export default PollingIndicator