import { MessageCircle, ChevronDown, ChevronRight } from "lucide-react"

interface SidebarMenuProps {
  answeredQuestions: any[]
  chatConversations: any[]
  waitingQuestions?: any[]
  selectedItem: { type: 'question' | 'conversation', id: number | string } | null
  onSelectQuestion: (id: number | string) => void
  onSelectConversation: (conversationId: number | string) => void
  expandedCategories: { answered: boolean, chat: boolean, waiting?: boolean }
  onToggleCategory: (category: "answered" | "chat" | "waiting") => void
  userData: { name: string } | null
}

export function SidebarMenu({
  answeredQuestions,
  chatConversations,
  waitingQuestions = [],
  selectedItem,
  onSelectQuestion,
  onSelectConversation,
  expandedCategories,
  onToggleCategory,
  userData
}: SidebarMenuProps) {
  const toggleCategory = (category: "answered" | "chat" | "waiting") => {
    onToggleCategory(category)
  }

  return (
    <aside className="fixed left-0 top-0 h-full bg-gray-50 border-r border-gray-200 transition-all duration-300 z-20 w-80 overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        <h2 className="font-bold text-gray-900">Mes Questions</h2>
      </div>

      <div className="overflow-y-auto h-[calc(100vh-73px)] p-3">
        {/* Answered Questions */}
        <div className="mb-4">
          <button
            onClick={() => toggleCategory("answered")}
            className="w-full flex items-center justify-between p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <span className="font-semibold text-sm text-gray-700">
              Répondues ({answeredQuestions.length})
            </span>
            {expandedCategories.answered ? (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500" />
            )}
          </button>
          {expandedCategories.answered && (
            <div className="mt-2 space-y-1">
              {answeredQuestions.map((q: any) => {
                return (
                  <button
                    key={q.id}
                    onClick={() => onSelectQuestion(q.id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedItem?.type === 'question' && selectedItem.id === q.id
                        ? "bg-blue-100 border-l-4 border-blue-500"
                        : "hover:bg-gray-100"
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {q.title} - {q.answers?.[0]?.profiles?.name || 'Coach'}
                    </p>
            <div className="text-xs text-gray-500 mt-1 space-y-0.5">
              <p>Répondu le : {q.answers?.[0]?.created_at ? new Date(q.answers[0].created_at).toLocaleDateString('fr-FR') : 'Date inconnue'}</p>
              <p>Posé par : "{q.profiles?.name || 'Utilisateur'}"</p>
              <p>Répondu par : "{q.answers?.[0]?.profiles?.name || 'Coach'}"</p>
            </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Chat Questions */}
        <div className="mb-4">
          <button
            onClick={() => toggleCategory("chat")}
            className="w-full flex items-center justify-between p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <span className="font-semibold text-sm text-gray-700">
              Discussions ({chatConversations.length})
            </span>
            {expandedCategories.chat ? (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500" />
            )}
          </button>
          {expandedCategories.chat && (
            <div className="mt-2 space-y-1">
              {chatConversations.map((c: any) => {
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      onSelectConversation(c.id)
                    }}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedItem?.type === 'conversation' && selectedItem.id === c.id
                        ? "bg-blue-100 border-l-4 border-blue-500"
                        : "hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MessageCircle className="w-3 h-3 text-blue-500" />
                      <p className="text-sm font-medium text-gray-900 truncate">{c.title}</p>
                    </div>
                    <div className="text-xs text-gray-500 mt-1 space-y-0.5">
                      <p>Répondu le : {c.answers?.[0]?.created_at ? new Date(c.answers[0].created_at).toLocaleDateString('fr-FR') : 'Date inconnue'}</p>
                      {/* Pour trainee : affiche l'expert avec qui on discute */}
                      {/* Pour coach : affiche le demandeur avec qui on discute */}
                      {c.originalTitle ? (
                        <>
                          <p>Question: {c.originalTitle}</p>
                          {/* Coach discute avec le demandeur */}
                          <p>Avec : "{c.profiles?.name || 'Demandeur'}"</p>
                        </>
                      ) : (
                        <>
                          <p>Posé par : "{c.profiles?.name || 'Utilisateur'}"</p>
                          <p>Répondu par : "{c.answers?.[0]?.profiles?.name || 'Coach'}"</p>
                        </>
                      )}
                      <p>Messages : {c.messageCount || 0}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending Questions */}
        <div className="mb-4">
          <button
            onClick={() => toggleCategory("waiting")}
            className="w-full flex items-center justify-between p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <span className="font-semibold text-sm text-gray-700">
              En attente ({waitingQuestions.length})
            </span>
            {expandedCategories.waiting ? (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500" />
            )}
          </button>
          {expandedCategories.waiting && (
            <div className="mt-2 space-y-1">
              {waitingQuestions.map((q: any) => {
                return (
                  <button
                    key={q.id}
                    onClick={() => onSelectQuestion(q.id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedItem?.type === 'question' && selectedItem.id === q.id
                        ? "bg-blue-100 border-l-4 border-blue-500"
                        : "hover:bg-gray-100"
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900 truncate">{q.title}</p>
                    <div className="text-xs text-gray-500 mt-1 space-y-0.5">
                      <p>Posé le : {q.created_at ? new Date(q.created_at).toLocaleDateString('fr-FR') : 'Date inconnue'}</p>
                      <p>Par : "{q.profiles?.name || 'Utilisateur'}"</p>
                      <p>Statut : En attente de réponse</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

export default SidebarMenu
