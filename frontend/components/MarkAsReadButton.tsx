// Composant réutilisable pour marquer les messages comme lus
// Utilisable dans les pages coach et trainee, pour marquage individuel ou global

"use client"

import { Button } from "@/components/ui/button"

interface MarkAsReadButtonProps {
  // Type de marquage : 'single' pour un message, 'all' pour tous les messages
  type: 'single' | 'all'

  // Nombre de messages à marquer (pour afficher dans le texte)
  count?: number

  // Fonction appelée lors du clic
  onMarkAsRead: () => void

  // État de chargement
  loading?: boolean

  // Classes CSS supplémentaires
  className?: string

  // Taille du bouton
  size?: 'sm' | 'default' | 'lg'

  // Variante du bouton
  variant?: 'default' | 'outline' | 'ghost'
}

export function MarkAsReadButton({
  type,
  count = 1,
  onMarkAsRead,
  loading = false,
  className = '',
  size = 'sm',
  variant = 'outline'
}: MarkAsReadButtonProps) {

  // Déterminer le texte du bouton selon le type et le nombre
  const getButtonText = () => {
    if (loading) {
      return type === 'single' ? 'Marquage...' : 'Marquage...'
    }

    if (type === 'single') {
      return 'Marquer comme lu'
    } else {
      return count > 1 ? `Marquer comme lus (${count})` : 'Marquer comme lu'
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={onMarkAsRead}
      disabled={loading}
      className={`text-xs ${className}`}
    >
      {getButtonText()}
    </Button>
  )
}

export default MarkAsReadButton