// Composant pour afficher un item du menu Discussion
// Adapté automatiquement selon si c'est utilisé par un coach ou un trainee

"use client"

import { MessageCircle } from "lucide-react"

interface DiscussionItemProps {
  // L'objet conversation complet
  conversation: {
    id: string
    questionId?: string
    title: string
    originalTitle?: string
    content?: string
    expert_id?: string
    answers?: Array<{
      profiles?: {
        name?: string
      }
    }>
    messageCount?: number
    created_at: string
    profiles?: {
      name?: string
    }
  }

  // Si affiché sur la page coach (true) ou trainee (false)
  isCoachPage: boolean

  // Fonction appelée lors du clic
  onClick: () => void

  // Si cet item est sélectionné/actif
  isSelected?: boolean
}

export function DiscussionItem({
  conversation,
  isCoachPage,
  onClick,
  isSelected = false
}: DiscussionItemProps) {

  // Déterminer le titre principal selon le contexte
  let mainTitle: string
  let withLabel: string

  if (isCoachPage) {
    // Pour un coach : Discussion avec [NOM_DEMANDEUR]
    mainTitle = conversation.title // "Discussion avec Ahmed Ellouze"
    withLabel = "Avec : \"Demandeur\"" // ou le nom réel du demandeur dans une future version
  } else {
    // Pour un trainee : Discussion avec [NOM_COACH]
    mainTitle = conversation.title // "Discussion avec exp25"
    withLabel = "Avec : \"Demandeur\"" // ou autre logique selon les besoins
  }

  // Extraire le nom正确 selon le contexte si disponible
  let correspondingName = ""
  if (isCoachPage) {
    // Coach voit le demandeur
    correspondingName = conversation.profiles?.name || "Demandeur"
  } else {
    // Trainee voit le coach/expert
    correspondingName = conversation.answers?.[0]?.profiles?.name || "Coach"
  }

  return (
    <button
      className={`w-full text-left p-3 rounded-lg transition-colors border-l-4 ${
        isSelected
          ? "bg-blue-100 border-blue-500"
          : "bg-blue-100 border-blue-500 hover:bg-blue-50"
      }`}
      onClick={onClick}
    >
      <div className="flex items-center gap-2">
        <MessageCircle className="w-3 h-3 text-blue-500 flex-shrink-0" />
        <p className="text-sm font-medium text-gray-900 truncate">
          {mainTitle}
        </p>
      </div>

      <div className="text-xs text-gray-500 mt-1 space-y-0.5">
        <p>Répondu le : {new Date(conversation.created_at).toLocaleDateString('fr-FR')}</p>
        <p>
          Question: {conversation.originalTitle || conversation.title}
        </p>
        <p>
          {withLabel}
        </p>
        <p>
          Messages : {conversation.messageCount || 0}
        </p>
      </div>
    </button>
  )
}

export default DiscussionItem
