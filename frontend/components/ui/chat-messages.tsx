import { MessageCircle } from "lucide-react"
import { FileAttachments } from "@/components/FileAttachments"
import { UploadedFile } from "@/lib/useFileUpload"

interface ChatMessagesProps {
  messages: any[]
  loadingMessages: boolean
  userData: { name: string; id?: string } | null
  conversation: {
    messageCount: number
    expert_id?: string
    answers?: Array<{
      profiles?: {
        name?: string
      }
    }>
  }
  messageFiles?: { [messageId: string]: UploadedFile[] }
  currentUserId?: string
  isCoachPage?: boolean
}

export function ChatMessages({ messages, loadingMessages, userData, conversation, messageFiles, currentUserId, isCoachPage }: ChatMessagesProps) {
  if (loadingMessages) {
    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm">Messages de suivi</h4>
        <div className="flex items-center justify-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600 text-sm">Chargement des messages...</span>
        </div>
      </div>
    )
  }

  if (messages.length === 0 && conversation.messageCount === 0) {
    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm">Messages de suivi</h4>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-sm text-gray-600 text-center">
            Aucun message de suivi pour le moment.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-gray-900 text-sm">Messages de suivi</h4>
      {messages.map((message: any, index: number) => {
        // Vrai auteur : si sender_id == expert_id alors expert (coach), sinon demandeur
        const isFromExpert = message.sender_id === conversation.expert_id
        const isLeftAligned = isFromExpert // Gauche si expert, droite si demandeur
        const showAsCoach = isFromExpert // Bleu si expert, vert si demandeur

        return (
          <div
            key={message.id}
            className={`flex ${isLeftAligned ? "justify-start" : "justify-end"}`}
          >
              <div className={`flex gap-3 max-w-[85%] ${isLeftAligned ? "flex-row" : "flex-row-reverse"}`}>
              {/* Avatar plus visible */}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 border-2 ${
                showAsCoach
                  ? "bg-blue-600 text-white border-blue-400 shadow-lg"
                  : "bg-green-600 text-white border-green-400 shadow-lg"
              }`}>
                {showAsCoach ? (conversation.answers?.[0]?.profiles?.name?.charAt(0) || 'C') : (message.profiles?.name?.charAt(0) || userData?.name?.charAt(0) || 'V')}
              </div>

              {/* Message bubble avec plus de contraste */}
              <div
                className={`rounded-xl px-5 py-4 shadow-md ${
                  showAsCoach
                    ? "bg-gradient-to-br from-blue-500 to-blue-600 text-white border border-blue-400"
                    : "bg-gradient-to-br from-green-100 to-green-200 text-gray-900 border-2 border-green-300"
                } ${
                  isLeftAligned ? "rounded-tl-md" : "rounded-tr-md"
                }`}
              >
                <div className={`text-sm font-bold mb-2 ${
                  showAsCoach ? "text-blue-100" : "text-green-800"
                }`}>
                  {showAsCoach
                    ? (conversation.answers?.[0]?.profiles?.name || 'Coach')
                    : (message.profiles?.name || userData?.name || 'Vous')
                  }
                </div>
                <p className={`text-base leading-relaxed ${
                  showAsCoach ? "text-white" : "text-gray-900"
                }`}>
                  {message.content}
                </p>

                {/* Afficher les fichiers attachés au message si ils existent */}
                <FileAttachments
                  files={messageFiles?.[message.id] || []}
                  canDelete={!!(userData?.id && message.sender_id === userData.id)}
                  compact={true}
                  className="mt-2"
                />

                <p className={`text-xs mt-3 font-medium ${
                  showAsCoach ? "text-blue-200" : "text-green-700"
                }`}>
                  {new Date(message.created_at).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default ChatMessages
