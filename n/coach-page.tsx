// AJOUTER CES IMPORTS EN HAUT DU FICHIER
import { useSmartPolling } from "@/lib/hooks/useSmartPolling"
import { usePageVisibility } from "@/lib/hooks/useVisibilityPolling"
import { PollingIndicator } from "@/components/polling/PollingIndicator"

export default function CoachPage() {
  // ... ton code existant ...
  
  // État pour contrôler le polling
  const [pollingEnabled, setPollingEnabled] = useState(false)
  const isPageVisible = usePageVisibility()

  // REMPLACER L'ANCIEN useEffect DE POLLING PAR CECI:
  
  // Activer le polling seulement si une conversation est sélectionnée
  useEffect(() => {
    if (selectedItem && selectedItem.type === 'conversation') {
      setPollingEnabled(true)
    } else {
      setPollingEnabled(false)
    }
  }, [selectedItem])

  // Smart Polling avec adaptation de la fréquence
  const { isActive, intervalSeconds } = useSmartPolling({
    interval: 30000,      // 30s par défaut
    minInterval: 10000,   // 10s si très actif
    maxInterval: 120000,  // 2min si inactif
    enabled: pollingEnabled && isPageVisible,
    onPoll: async () => {
      if (selectedItem?.type === 'conversation') {
        console.log(`🔄 [COACH] Polling messages conversation ${selectedItem.id}`)
        await fetchConversationMessages(selectedItem.id)
      }
    }
  })

  // ============= DANS LA PARTIE RENDER (Chat Interface) =============
  
  if (selectedItem !== null && selectedItem.type === 'conversation') {
    const conversation = chatQuestions.find((c: any) => c.id === selectedItem.id)
    if (!conversation) return null

    return (
      <div className="min-h-screen bg-white">
        {renderSidebar()}

        <PageHeader
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(true)}
          userData={userData}
          onLogout={handleLogout}
          showBackButton={true}
          onBack={() => setSelectedItem(null)}
        />

        <div className={`transition-all duration-300 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
          <div className="flex flex-col h-[calc(100vh-73px)]">
            {/* Chat Header - AJOUTER L'INDICATEUR ICI */}
            <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold">
                    {(conversation.profiles?.name || conversation.trainee_name || 'A')?.charAt(0)}
                  </div>
                  <div>
                    <h2 className="font-semibold text-gray-900">{conversation.profiles?.name || conversation.trainee_name || 'Anonyme'}</h2>
                    <p className="text-sm text-gray-500">{conversation.title}</p>
                  </div>
                </div>

                {/* AJOUTER CET INDICATEUR */}
                <PollingIndicator 
                  isActive={isActive}
                  intervalSeconds={intervalSeconds}
                  isVisible={isPageVisible}
                />
              </div>
            </div>

            {/* Reste du code inchangé... */}
          </div>
        </div>
      </div>
    )
  }

  // ... reste du code inchangé ...
}
