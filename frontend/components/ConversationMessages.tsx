// Composant dédié pour afficher uniquement les messages de conversation
// entre demandeur et expert (coach). Utilisable dans trainee et coach pages.

"use client"

import { FileAttachments } from "@/components/FileAttachments"
import { MarkAsReadButton } from "@/components/MarkAsReadButton"
import { UploadedFile } from "@/lib/useFileUpload"

interface Message {
  id: string
  content: string
  created_at: string
  sender_id: string
  chat_id: string
  is_read_by_expert?: boolean
  profiles?: {
    name?: string
  }
}

interface ConversationMessagesProps {
  // Les messages de la conversation
  messages: Message[]

  // État de chargement
  loadingMessages: boolean

  // Informations de l'utilisateur connecté (demandeur ou coach)
  currentUserId: string
  currentUserName: string

  // Informations de l'expert/coach (nécessaire pour afficher son nom)
  expertName: string

  // Fichiers joints aux messages (optionnel)
  messageFiles?: { [messageId: string]: UploadedFile[] }

  // Si visibles sur la page coach ou trainee
  isCoachPage?: boolean

  // Callback pour marquer un message comme lu (pour trainee)
  onMarkMessageAsRead?: (messageId: string) => void
}

export function ConversationMessages({
  messages,
  loadingMessages,
  currentUserId,
  currentUserName,
  expertName,
  messageFiles = {},
  isCoachPage = false,
  newMessageIds = new Set<string>(),
  onMarkMessageAsRead
}: ConversationMessagesProps & { newMessageIds?: Set<string> }) {

  // 📝 LOG INDICATEUR NOUVEAUX MESSAGES
  // console.log(`🔔 [INDICATEUR] ${newMessageIds.size} messages marqués comme nouveaux`, Array.from(newMessageIds))
  // console.log('🗨️ ConversationMessages rendu avec:', {
  //   messageCount: messages.length,
  //   messageFilesCount: Object.keys(messageFiles).length,
  //   messageFiles: messageFiles
  // })

  // Affichage de chargement
  if (loadingMessages) {
    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm">Messages de la conversation</h4>
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600 text-sm">Chargement des messages...</span>
        </div>
      </div>
    )
  }

  // Aucun message
  if (messages.length === 0) {
    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm">Messages de la conversation</h4>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
          <p className="text-sm text-gray-600">
            Aucun message dans cette conversation.
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Commencez la discussion en envoyant un message.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h4 className="font-semibold text-gray-900 text-sm">Messages de la conversation</h4>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {messages.map((message: Message, index: number) => {
          // Déterminer si le message vient de l'utilisateur connecté
          const isFromCurrentUser = message.sender_id === currentUserId

          // Déterminer le nom de l'expéditeur
          const senderName = isFromCurrentUser ? currentUserName : expertName

          // Vérifier si c'est un nouveau message
          const isNewMessage = newMessageIds.has(message.id)

          // Vérifier le statut de lecture (pour les messages du demandeur vus par l'expert)
          const isUnreadByExpert = isCoachPage && !isFromCurrentUser && message.is_read_by_expert === false

          // Déterminer les couleurs et alignement
          const isExpert = !isFromCurrentUser
          const avatarBg = isExpert ? "bg-blue-600" : "bg-green-600"
          const avatarBorder = isExpert ? "border-blue-400" : "border-green-400"
          const bubbleBg = isExpert
            ? `bg-gradient-to-br from-blue-500 to-blue-600 text-white border-blue-400 ${isNewMessage || isUnreadByExpert ? 'ring-2 ring-yellow-400' : ''}`
            : `bg-gradient-to-br from-green-100 to-green-200 text-gray-900 border-green-300 ${isNewMessage ? 'ring-2 ring-yellow-400' : ''}`
          const textColor = isExpert ? "text-white" : "text-gray-900"
          const nameColor = isExpert ? "text-blue-100" : "text-green-800"
          const timeColor = isExpert ? "text-blue-200" : "text-green-700"

          return (
            <div
              key={message.id}
              className={`flex ${isFromCurrentUser ? "justify-end" : "justify-start"}`}
            >
              <div className={`flex gap-3 max-w-[85%] ${isFromCurrentUser ? "flex-row-reverse" : "flex-row"}`}>
                {/* Avatar de l'expéditeur */}
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 border-2 ${avatarBg} text-white ${avatarBorder} shadow-md`}>
                  {senderName?.charAt(0) || '?'}
                </div>

                {/* Bulle de message */}
                <div
                  className={`rounded-xl px-4 py-3 shadow-md border ${bubbleBg} ${
                    isFromCurrentUser ? "rounded-tr-md" : "rounded-tl-md"
                  }`}
                >
                  {/* Nom de l'expéditeur */}
                  <div className={`text-sm font-semibold mb-2 flex items-center gap-2 ${nameColor}`}>
                    {senderName || (isExpert ? 'Coach' : 'Vous')}
                    {(isNewMessage || isUnreadByExpert) && <span className="text-yellow-400 text-xs font-bold ml-2">Nouveau</span>}
                  </div>

                  {/* Contenu du message */}
                  <p className={`${textColor} text-sm leading-relaxed`}>
                    {message.content}
                  </p>

                  {/* Horodatage */}
                  <p className={`text-xs mt-2 font-medium ${timeColor}`}>
                    {new Date(message.created_at).toLocaleString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit'
                    })}
                  </p>

                  {/* Bouton Marquer comme lu pour les messages nouveaux (trainee seulement) */}
                  {isNewMessage && onMarkMessageAsRead && (
                    <div className="mt-2">
                      <MarkAsReadButton
                        type="single"
                        onMarkAsRead={() => onMarkMessageAsRead(message.id)}
                        size="sm"
                        variant="default"
                        className="text-xs"
                      />
                    </div>
                  )}

                  {/* Pièces jointes du message - en bas du message */}
                  {messageFiles[message.id] && messageFiles[message.id].length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-200 border-opacity-30">
                      <FileAttachments
                        files={messageFiles[message.id]}
                        canDelete={false}
                        compact={true}
                        className="border-t-0 pt-0"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Scroll automatique vers le bas si nouveaux messages */}
      <div ref={(el) => el?.scrollIntoView({ behavior: 'smooth' })} />
    </div>
  )
}

export default ConversationMessages
