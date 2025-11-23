"use client"

import { useState, useEffect } from "react"
import { FirstQuestionAnswer } from "@/components/FirstQuestionAnswer"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Menu, User, LogOut } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import PageHeader from "@/components/PageHeader"
import { ConversationMessages } from "@/components/ConversationMessages"
import { SidebarMenu } from "@/components/SidebarMenu"
import { FileAttachments } from "@/components/FileAttachments"
import { useFileUpload, UploadedFile } from "@/lib/useFileUpload"
import { MessageInput } from "@/components/ui/message-input"
import { FileUpload } from "@/components/ui/file-upload"
// AJOUTER CES IMPORTS EN HAUT DU FICHIER
import { useSmartPolling } from "@/lib/hooks/useSmartPolling"
import { useVisibilityPolling } from "@/lib/hooks/useVisibilityPolling"
import { PollingIndicatorCompact } from "@/components/polling/PollingIndicator"

export default function CoachPage() {
   const [selectedItem, setSelectedItem] = useState<{ type: 'question' | 'conversation', id: number | string } | null>(null)
   const [chatMessage, setChatMessage] = useState("")
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [expandedCategories, setExpandedCategories] = useState({
    answered: true,
    chat: true,
    waiting: false,
  })
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [userData, setUserData] = useState<{ id: string; name: string; email: string } | null>(null)
  const [availableQuestions, setAvailableQuestions] = useState<any[]>([])
  const [answeredQuestions, setAnsweredQuestions] = useState<any[]>([])
  const [chatQuestions, setChatQuestions] = useState<any[]>([])
  const [questionsLoading, setQuestionsLoading] = useState(false)
  const [processedQuestionIds, setProcessedQuestionIds] = useState<Set<string>>(new Set())
  const [chatMessages, setChatMessages] = useState<any[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [newMessageIds, setNewMessageIds] = useState<Set<string>>(new Set())

  // [NOUVEAU] Indicateur de nouveaux messages pour coach
  const [conversationClicked, setConversationClicked] = useState(false)

  const [showQuestionModal, setShowQuestionModal] = useState<string | null>(null)
  const [modalFiles, setModalFiles] = useState<UploadedFile[]>([])
  const [modalAnswer, setModalAnswer] = useState("")
  const [modalAnswerFiles, setModalAnswerFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)

  // États pour les fichiers
  const [questionFiles, setQuestionFiles] = useState<UploadedFile[]>([])
  const [answerFiles, setAnswerFiles] = useState<{ [answerId: string]: UploadedFile[] }>({})
  const [messageFiles, setMessageFiles] = useState<{ [messageId: string]: UploadedFile[] }>({})
  const [messageFilesVersion, setMessageFilesVersion] = useState(0) // 🔥 Force re-render
  const [conversationQuestionFiles, setConversationQuestionFiles] = useState<{ [conversationId: string]: UploadedFile[] }>({})
  const [conversationAnswerFiles, setConversationAnswerFiles] = useState<{ [answerId: string]: UploadedFile[] }>({})

  const router = useRouter()

  // Fonction pour marquer un message comme lu
  const handleMarkMessageAsRead = async (messageId: string) => {
    try {
      // Marquer le message comme lu dans la base de données
      const { error } = await supabase
        .from('messages')
        .update({ is_read_by_expert: true })
        .eq('id', messageId)

      if (error) {
        console.error('Erreur lors du marquage du message comme lu:', error)
        return
      }

      // Retirer le message de la liste des nouveaux messages
      setNewMessageIds(prev => {
        const newSet = new Set(prev)
        newSet.delete(messageId)
        return newSet
      })

      // console.log(`✅ Message ${messageId} marqué comme lu`)
    } catch (error) {
      console.error('Erreur lors du marquage du message comme lu:', error)
    }
  }

  const { getFilesForQuestion, getFilesForAnswer, getFilesForMessage, uploadFiles } = useFileUpload()

  useEffect(() => {
    checkAccess()
    if (authorized) {
      fetchAvailableQuestions() // 🎯 Cette fonction charge maintenant TOUTES les données
    }
  }, [authorized])

  // Hook pour récupérer les messages et fichiers quand une question est sélectionnée
  useEffect(() => {
    if (selectedItem && authorized) {
      // Charger les fichiers de la question
      loadQuestionFiles(selectedItem.id)

      // Chercher la question et charger les fichiers des réponses si il y en a
      let question = availableQuestions.find((q) => q.id === selectedItem.id)
      if (!question) {
        question = answeredQuestions.find((q) => q.id === selectedItem.id)
      }
      if (!question) {
        question = chatQuestions.find((q) => q.id === selectedItem.id)
      }

      // Charger les fichiers des réponses (plus nécessaire car inclus dans la jointure SQL)
      // if (question?.answers && question.answers.length > 0) {
      //   question.answers.forEach((answer: any) => {
      //     loadAnswerFiles(answer.id)
      //   })
      // }

      // Pour les questions de chat, récupérer aussi les messages
      const chatQuestion = chatQuestions.find((q) => q.id === selectedItem.id)
      if (chatQuestion) {
        fetchConversationMessages(selectedItem.id)
      }
    }
  }, [selectedItem, authorized])

  // ✨ NOUVEAU SYSTÈME DE POLLING OPTIMISÉ
  // Utilise les hooks intelligents pour adapter la fréquence selon l'activité utilisateur
  const { isActive: isPollingActive, intervalSeconds } = useSmartPolling({
    interval: 30000,      // 30s par défaut
    minInterval: 30000,   // 30s minimum (même intervalle)
    maxInterval: 120000,  // 2min si inactif
    enabled: !!(selectedItem?.type === 'conversation' && authorized),
    onPoll: async () => {
      if (selectedItem?.type === 'conversation') {
        // console.log(`🔄 [COACH] Polling optimisé - Rafraîchissement messages conversation ${selectedItem.id}`)
        await fetchConversationMessages(selectedItem.id)
      }
    }
  })

  // Hook pour la visibilité de l'onglet (pause quand tab caché)
  const { isVisible } = useVisibilityPolling(
    async () => {
      if (selectedItem?.type === 'conversation') {
        // console.log(`🔄 [COACH] Polling visibilité - Rafraîchissement messages conversation ${selectedItem.id}`)
        await fetchConversationMessages(selectedItem.id)
      }
    },
    intervalSeconds * 1000, // Convertir en ms pour le hook de visibilité
    !!(selectedItem?.type === 'conversation' && authorized) // Activé seulement si on est dans une conversation
  )

  // 📖 MARQUAGE CONDITIONNEL DES MESSAGES COMME LUS
  // Après clic utilisateur + délai de 2 secondes
  useEffect(() => {
    if (!userData || !chatMessages.length) {
      // console.log(`📖 [AUTO-READ] Pas de userData ou pas de messages`, { userData: !!userData, messageCount: chatMessages.length })
      return
    }

    // console.log(`📖 [AUTO-READ] Vérification des messages non lus...`)

    // Identifier les messages non lus qui viennent du demandeur (pas du coach)
    const unreadMessagesFromRequester = chatMessages.filter(msg => {
      const isUnread = !msg.is_read_by_expert
      const isFromRequester = msg.sender_id !== userData.id
      // console.log(`📖 [AUTO-READ] Message ${msg.id}: is_read_by_expert=${msg.is_read_by_expert}, sender_id=${msg.sender_id}, user_id=${userData.id}, isUnread=${isUnread}, isFromRequester=${isFromRequester}`)
      return isUnread && isFromRequester
    })

    // console.log(`📖 [AUTO-READ] ${unreadMessagesFromRequester.length} messages non lus trouvés`)

    if (unreadMessagesFromRequester.length > 0) {
      const messageIds = unreadMessagesFromRequester.map(msg => msg.id)
      // console.log(`👁️ Marquage automatique programmé de ${messageIds.length} messages comme lus:`, messageIds)

      // Marquer comme lus seulement après que l'utilisateur ait cliqué dans la conversation
      const timeoutId = setTimeout(() => {
        if (conversationClicked) {
          // console.log(`👁️ Marquage automatique exécuté après clic utilisateur`)
          // Marquer tous les messages comme lus
          messageIds.forEach(messageId => handleMarkMessageAsRead(messageId))
        } else {
          // console.log(`👁️ Marquage automatique annulé - pas de clic utilisateur`)
        }
      }, 2000) // 2 secondes après le clic

      return () => clearTimeout(timeoutId)
    } else {
      // console.log(`📖 [AUTO-READ] Aucun message à marquer comme lu`)
    }
  }, [chatMessages, userData, conversationClicked])

  // Hook pour réinitialiser l'état de clic quand on change de conversation
  useEffect(() => {
    if (selectedItem && selectedItem.type === 'conversation') {
      setConversationClicked(false)
    }
  }, [selectedItem])

  // Détecter le clic utilisateur dans la zone de chat
  const handleChatClick = () => {
    // console.log(`📖 [CLIC] Utilisateur a cliqué dans la conversation - marquage activé`)
    setConversationClicked(true)
  }

  // ✅ NOUVEL APPROCHE : Utiliser jointure SQL optimisée comme proposée
  async function fetchAvailableQuestions() {
    setQuestionsLoading(true)
    try {
      // Récupérer l'utilisateur connecté
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) return

      

      // 1. D'abord récupérer les IDs des questions répondues par ce coach
      const { data: userAnswers, error: answersError } = await supabase
        .from('answers')
        .select('question_id')
        .eq('expert_id', authUser.id)

      if (answersError) {
        console.error('Erreur récupération réponses:', answersError)
        return
      }

      // 2. Récupérer les conversations actives de ce coach
      const { data: userConversations, error: conversationsError } = await supabase
        .from('conversations')
        .select('question_id')
        .eq('expert_id', authUser.id)
        .eq('status', 'ACTIVE')

      if (conversationsError) {
        console.error('Erreur récupération conversations:', conversationsError)
        return
      }

      const answeredIds = new Set(userAnswers?.map(a => a.question_id) || [])
      const messagedIds = new Set(userConversations?.map(c => c.question_id) || [])

      
      

      // 🔥 OPTIMISATION ULTIME : UNE SEULE REQUÊTE pour TOUT récupérer !
      // TOUTES les questions (publiques + privées) + pièces jointes + réponses (filtrage côté client)
      const { data: allQuestionsData, error: questionsError } = await supabase
        .from('questions')
        .select(`
          *,
          profiles!questions_user_id_fkey(name),
          attachments(id, name, size, type, url, path, created_at),
          answers!left(id, expert_id, content, created_at, attachments(id, name, size, type, url, path, created_at))
        `)
        //.or(`is_private.eq.FALSE,is_private.is.NULL`) // 🚨 COMMENTÉE : Charger TOUTES les questions !
        .order('created_at', { ascending: false })

      if (questionsError) {
        console.error('Erreur récupération questions complètes:', questionsError)
        setAvailableQuestions([])
        return
      }

      // 🎯 FILTRAGE CÔTÉ CLIENT : Questions sans réponse de ce coach (pour "Questions Disponibles")
      const currentCoachId = authUser.id;

      const availableQs = (allQuestionsData || []).filter((q: any) => {
        const answers = q.answers || [];

        // Si pas de réponses, la question est disponible
        if (answers.length === 0) {
          return true;
        }

        // Si la question a des réponses, vérifier si une des réponses est de ce coach
        const hasCoachAnswered = answers.some((answer: any) => answer.expert_id === currentCoachId);

        // Garder seulement les questions que ce coach n'a PAS répondu
        return !hasCoachAnswered;
      });

      // 🔄 Formater les pièces jointes pour les questions disponibles
      const formattedAvailableQuestions = availableQs.map((q: any) => ({
        ...q,
        attachments: (q.attachments || []).map((att: any) => ({
          id: att.id,
          name: att.name,
          size: att.size || 0,
          type: att.type || 'application/octet-stream',
          path: att.path || '',
          url: att.url || '',
          created_at: att.created_at || new Date().toISOString()
        }))
      }));

      setAvailableQuestions(formattedAvailableQuestions);

        // Récupérer les questions répondues par ce coach (toutes les réponses de ce coach)
        const { data: allAnswersByCoach, error: coachAnswersError } = await supabase
          .from('answers')
          .select(`
            id,
            content,
            created_at,
            question_id,
            questions!inner(id, title, content, created_at, profiles:user_id(name))
          `)
          .eq('expert_id', authUser.id)
          .order('created_at', { ascending: false })

        if (coachAnswersError) {
          console.error('Erreur récupération réponses du coach:', coachAnswersError)
          setAnsweredQuestions([])
          setChatQuestions([])
          return
        }

        

        // Récupérer TOUTES les conversations de ce coach
        const { data: allConversations, error: secondConversationsError } = await supabase
          .from('conversations')
          .select(`
            id,
            question_id,
            expert_id,
            status
          `)
          .eq('expert_id', authUser.id)

        let questionsInConversationsWithMessages = new Set<number>()

        if (secondConversationsError) {
          console.error('Erreur récupération conversations:', secondConversationsError)
          setChatQuestions([])
        } else {
          

          // Créer les questions pour "Discussions" (avec réponses ET messages)
          const chatConversations: any[] = []

          if (allConversations && allConversations.length > 0) {
            // Pour chaque conversation, vérifier si elle a des messages
            for (const conv of allConversations) {
              try {
                const { data: messageCount, error: messagesError } = await supabase
                  .from('messages')
                  .select('id', { count: 'exact' })
                  .eq('chat_id', conv.id)

                if (messagesError) {
                  
                  continue
                }

                const count = messageCount?.length || 0
                

                // Seulement si il y a des messages, on l'ajoute aux discussions
                if (count > 0) {
                  questionsInConversationsWithMessages.add(conv.question_id)

                  // Récupérer les détails de la question
                  const { data: questionDetails, error: questionError } = await supabase
                    .from('questions')
                    .select(`
                      id,
                      title,
                      content,
                      created_at,
                      user_id,
                      profiles:user_id(name)
                    `)
                    .eq('id', conv.question_id)
                    .single()

                  if (!questionError && questionDetails) {
                    // Récupérer LA réponse de ce coach pour cette question
                    const { data: coachAnswer, error: answerError } = await supabase
                      .from('answers')
                      .select('id, content, created_at, expert_id, profiles:expert_id(name)')
                      .eq('question_id', conv.question_id)
                      .eq('expert_id', authUser.id)
                      .single()



                    // Même si pas de réponse encore, afficher la conversation
                    chatConversations.push({
                      id: conv.id,
                      questionId: conv.question_id,
                      title: `Discussion avec ${questionDetails.profiles?.[0]?.name || 'Demandeur'}`,
                      originalTitle: questionDetails.title,
                      content: questionDetails.content,
                      profiles: questionDetails.profiles,
                      answers: coachAnswer ? [coachAnswer] : [], // Peut être vide temporairement
                      expert_id: conv.expert_id,
                      messageCount: count,
                      created_at: questionDetails.created_at
                    })
                  }
                }
              } catch (error) {
                
                continue
              }
            }
          }

          setChatQuestions(chatConversations)
          
        }

        // Maintenant créer les "Répondues" : RÉPONSES DU COACH mais pas dans les questions de discussion
        const answeredQuestions: any[] = []

        if (allAnswersByCoach) {
          for (const answer of allAnswersByCoach) {
            const questionId = answer.question_id

            // Si cette question n'a pas encore de conversation avec messages, alors elle va dans "Répondues"
            if (!questionsInConversationsWithMessages.has(questionId)) {
              answeredQuestions.push({
                ...answer.questions,
                answers: [answer] // Garder seulement la réponse de ce coach
              })
            }
          }
        }

        setAnsweredQuestions(answeredQuestions)
        

      
      
      

    } catch (error) {
      console.error('Erreur récupération données:', error)
      setAvailableQuestions([])
      setAnsweredQuestions([])
      setChatQuestions([])
    } finally {
      setQuestionsLoading(false)
    }
  }

  async function checkAccess() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()

      if (!authUser) {
        router.push('/login')
        return
      }

      // Check if user has expert role in metadata first
      const userRole = authUser.user_metadata?.role
      if (userRole !== 'expert') {
        router.push('/')
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role, verified, name")
        .eq("id", authUser.id)
        .single()

      // If profile doesn't exist, create it
      if (error?.code === 'PGRST116' || (!data && !error)) {
        
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: authUser.id,
            name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Coach',
            role: 'expert',
            verified: true
          })

        if (insertError) {
          console.error('Erreur création profil:', insertError)
          router.push('/login')
          return
        }

        // Set user data for newly created profile
        setUserData({
          id: authUser.id,
          name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Coach',
          email: authUser.email || ''
        })

        setAuthorized(true)
        return
      }

      // Handle actual errors (not "profile not found")
      if (error) {
        console.error('Erreur récupération profil:', error)
        router.push('/login')
        return
      }

      // Profile exists but no data returned
      if (!data) {
        console.error('Aucune donnée de profil retournée')
        router.push('/login')
        return
      }

      // Ensure role matches
      if (data.role !== 'expert') {
        router.push('/')
        return
      }

      // Set user data for dynamic display
      setUserData({
        id: authUser.id,
        name: data.name || authUser.email?.split('@')[0] || 'Coach',
        email: authUser.email || ''
      })

      setAuthorized(true)
    } catch (error) {
      console.error('Erreur vérification accès:', error)
      router.push('/login')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Vérification des autorisations...</p>
        </div>
      </div>
    )
  }

  if (!authorized) {
    return null
  }





  const getStatusColor = (status: string) => {
    switch (status) {
      case "answered":
        return "bg-green-500"
      case "chat":
        return "bg-blue-500"
      default:
        return "bg-gray-400"
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case "answered":
        return "Answered"
      case "chat":
        return "Chat"
      default:
        return "Available"
    }
  }

  const toggleCategory = (category: "answered" | "chat" | "waiting") => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }))
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  async function fetchConversationMessages(conversationId: number | string) {
    try {
      // Récupérer l'utilisateur connecté pour identifier les messages non lus
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) return

      setLoadingMessages(true)

      // Récupérer les messages avec les infos des expéditeurs
      const { data: messages, error } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          created_at,
          chat_id,
          sender_id,
          is_read_by_expert,
          profiles!messages_sender_id_fkey(name)  -- 🚀 Jointure pour récupérer le nom du sender
        `)
        .eq('chat_id', conversationId)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('❌ Erreur récupération messages détaillés:', error)
        console.error('Détails error:', JSON.stringify(error, null, 2))
        console.error('Conversation ID recherché:', conversationId)

        // Essayer sans la colonne sender au cas où elle n'existe pas
        const { data: simpleMessages, error: simpleError } = await supabase
          .from('messages')
          .select('id, content, created_at, chat_id')
          .eq('chat_id', conversationId)
          .order('created_at', { ascending: false })

        if (simpleError) {
          console.error('❌ Même erreur avec requête simplifiée:', simpleError)
          console.error('Détails erreur simplifiée:', JSON.stringify(simpleError, null, 2))
          setChatMessages([])
        } else {
          
          setChatMessages(simpleMessages || [])
        }

        setLoadingMessages(false)
        return
      }

      
      // console.log(`✅ MESSAGES CHARGÉS :`, messages?.length || 0, 'messages')
      // console.log(`📋 DETAILS DES MESSAGES:`, messages)
      setChatMessages(messages || [])

      // Identifier les nouveaux messages non lus par l'expert
      if (messages && messages.length > 0) {
        const unreadMessageIds = messages
          .filter((message: any) => message.sender_id !== authUser.id && message.is_read_by_expert === false)
          .map((message: any) => message.id)

        // console.log(`🔔 NOUVEAUX MESSAGES NON LUS:`, unreadMessageIds)
        setNewMessageIds(new Set(unreadMessageIds))
      } else {
        setNewMessageIds(new Set())
      }

      // Charger les fichiers pour chaque message
      // console.log(`🔄 DÉBUT CHARGEMENT FICHIERS pour ${messages?.length || 0} messages`)
      if (messages && messages.length > 0) {
        // console.log(`📝 CONDITION REMPLIE - ENTREE DANS LA BOUCLE`)
        messages.forEach((message: any, index: number) => {
          // console.log(`📝 Message ${index + 1}/${messages.length} - ID: ${message.id} - Type: ${typeof message.id}`)
          // console.log(`🚀 CALL LOAD MESSAGE FILES pour ${message.id}`)
          loadMessageFiles(message.id)
        })
        // console.log(`✅ BOUCLE FOREACH TERMINÉE`)
      } else {
        // console.log(`❌ CONDITION NON REMPLIE - messages est invalide:`, messages)
      }
      // console.log(`🏁 FIN DU CHARGEMENT FICHIERS`)

    } catch (error) {
      console.error('💥 Erreur lors de la récupération des messages:', error)
      console.error('Exception details:', JSON.stringify(error, null, 2))
      setChatMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }

  async function loadQuestionFiles(questionId: string | number) {
    try {
      const files = await getFilesForQuestion(questionId.toString())
      setQuestionFiles(files)
    } catch (error) {
      console.error(`Erreur chargement fichiers question ${questionId}:`, error)
      setQuestionFiles([])
    }
  }

  async function loadAnswerFiles(answerId: string) {
    try {
      const files = await getFilesForAnswer(answerId)
      setAnswerFiles(prev => ({ ...prev, [answerId]: files }))
    } catch (error) {
      console.error(`Erreur chargement fichiers réponse ${answerId}:`, error)
      setAnswerFiles(prev => ({ ...prev, [answerId]: [] }))
    }
  }

  async function loadMessageFiles(messageId: string) {
    try {
      // console.log(`🎯 CHARGEMENT FICHIERS pour message ID: ${messageId}`)

      // DEBUG : Vérifier d'abord ce qui existe dans la base pour ce message_id
      const { data: debugAttachments, error: debugError } = await supabase
        .from('attachments')
        .select('*')
        .eq('message_id', messageId)

      if (debugError) {
        // console.log(`🔍 ERREUR REQUÊTE DEBUG pour message ${messageId}:`, debugError)
      } else {
        // console.log(`🔍 REQUÊTE DEBUG - ATTACHMENTS TROUVÉS pour message ${messageId}:`, debugAttachments)
      }

      const files = await getFilesForMessage(messageId)
      // console.log(`📁 FICHIERS RÉCUPÉRÉS pour message ${messageId}:`, files, `Longueur: ${files.length}`)
      // console.log(`🔍 TYPE DE DONNÉES files:`, typeof files, Array.isArray(files))
      // console.log(`🔍 CONTENU files:`, JSON.stringify(files, null, 2))

      setMessageFiles(prev => {
        const newState = { ...prev, [messageId]: files }
        // console.log(`💾 ÉTAT MESSAGEFILES mis à jour:`, newState)
        // console.log(`🔍 TOTAL FICHIERS DANS messageFiles APRES MAJ:`, Object.keys(newState).length, 'messages avec fichiers')
        // console.log(`🔍 VÉRIFICATION messageFiles[${messageId}]:`, newState[messageId])

        // 🔥 FORCE RE-RENDER du composant pour afficher les fichiers
        setMessageFilesVersion(prev => prev + 1)

        return newState
      })
    } catch (error) {
      console.error(`❌ ERREUR RÉCUPÉRATION FICHIERS message ${messageId}:`, error)
      console.error(`❌ DETAILS ERREUR:`, JSON.stringify(error, null, 2))
      setMessageFiles(prev => ({ ...prev, [messageId]: [] }))
    }
  }



  // Fonction pour charger les fichiers joints de la question dans une conversation
  async function loadConversationQuestionFiles(conversationId: number | string) {
    try {
      const conversation = chatQuestions.find((c: any) => c.id === conversationId)
      if (!conversation) return

      const files = await getFilesForQuestion(conversation.questionId.toString())
      setConversationQuestionFiles((prev) => ({ ...prev, [conversationId]: files }))
    } catch (error) {
      
      setConversationQuestionFiles((prev) => ({ ...prev, [conversationId]: [] }))
    }
  }

  // Fonction pour charger les fichiers joints de la réponse dans une conversation
  async function loadConversationAnswerFiles(conversationId: number | string) {
    try {
      const conversation = chatQuestions.find((c: any) => c.id === conversationId)
      if (!conversation || !conversation.answers || conversation.answers.length === 0) return

      const files = await getFilesForAnswer(conversation.answers[0].id)
      setConversationAnswerFiles((prev) => ({ ...prev, [conversation.answers[0].id]: files }))
    } catch (error) {
      
      const conversation = chatQuestions.find((c: any) => c.id === conversationId)
      if (conversation && conversation.answers && conversation.answers.length > 0) {
        setConversationAnswerFiles((prev) => ({ ...prev, [conversation.answers[0].id]: [] }))
      }
    }
  }

  async function loadQuestionFilesForModal(questionId: string) {
    try {
      const files = await getFilesForQuestion(questionId)
      setModalFiles(files)
    } catch (error) {
      
      setModalFiles([])
    }
  }

  const openQuestionModal = (questionId: string, e: React.MouseEvent) => {
    e.stopPropagation() // Empêcher le clic sur la carte
    setShowQuestionModal(questionId)
    loadQuestionFilesForModal(questionId)
  }

  const getCurrentModalQuestion = () => {
    return availableQuestions.find(q => q.id === showQuestionModal)
  }

  async function submitModalAnswer() {
    if (!userData || !showQuestionModal || !modalAnswer.trim()) return;

    const question = getCurrentModalQuestion();
    if (!question) return;

    // Vérifier si l'expert a déjà répondu à cette question
    const hasAlreadyAnswered = question.answers?.some((answer: any) => answer.expert_id === userData.id);
    if (hasAlreadyAnswered) {
      alert("Vous avez déjà répondu à cette question.");
      return;
    }

    setSubmitting(true);

    try {
      // 1. Insérer la réponse
      const { data: answerData, error: answerError } = await supabase.from("answers").insert({
        question_id: question.id,
        expert_id: userData.id,
        content: modalAnswer.trim(),
      }).select().single();

      if (answerError) {
        console.error("Erreur soumission réponse modale:", answerError);
        throw new Error("Erreur lors de la création de la réponse");
      }

      // 2. Upload des fichiers si il y en a
      if (modalAnswerFiles.length > 0 && answerData) {
        try {
          await uploadFiles(modalAnswerFiles, undefined, answerData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers réponse modale:", uploadError);
          // Ne pas échouer la réponse si l'upload échoue
        }
      }

      // 3. Créer ou mettre à jour la conversation
      if (answerData && question) {
        const { error: conversationError } = await supabase.from("conversations").upsert({
          question_id: question.id,
          requester_id: question.user_id,
          expert_id: userData.id,
          status: "ACTIVE"
        }, {
          onConflict: 'question_id,requester_id,expert_id'
        });

        if (conversationError) {
          console.error("Erreur création conversation modale:", conversationError);
        }
      }

      // 4. Mettre à jour l'interface
      setModalAnswer("");
      setModalAnswerFiles([]);
      setShowQuestionModal(null);

      // Rafraîchir les données pour mettre à jour les statuts
      await fetchAvailableQuestions();

      // Mettre à jour le question status
      await supabase
        .from("questions")
        .update({ status: "answered" })
        .eq("id", question.id);

    } catch (error) {
      console.error("Erreur soumission réponse modale:", error);
      alert("Erreur lors de la soumission de la réponse");
    } finally {
      setSubmitting(false);
    }
  }

  const renderSidebar = () => (
    <SidebarMenu
      answeredQuestions={answeredQuestions}
      chatConversations={chatQuestions}
      selectedItem={selectedItem}
      onSelectQuestion={(id: number | string) => setSelectedItem({ type: 'question', id })}
      onSelectConversation={async (conversationId: number | string) => {
        setSelectedItem({ type: 'conversation', id: conversationId })
        await fetchConversationMessages(conversationId)
        await loadConversationQuestionFiles(conversationId)
        await loadConversationAnswerFiles(conversationId)
      }}
      expandedCategories={expandedCategories}
      onToggleCategory={toggleCategory}
      userData={userData}
      isCoachPage={true}
      showWaitingSection={false}
    />
  )

  if (selectedItem !== null) {
    // Chercher d'abord dans les vraies données (availableQuestions, answeredQuestions et chatQuestions)
    let question = availableQuestions.find((q) => q.id == selectedItem.id)
    if (!question) {
      question = answeredQuestions.find((q) => q.id == selectedItem.id)
    }
    if (!question) {
      question = chatQuestions.find((q) => q.id == selectedItem.id)
    }

    if (!question) return null

    // Vérifier si c'est une discussion (vient de chatQuestions ou a le statut "chat")
    const isChatQuestion = chatQuestions.some(q => q.id == question.id) || question.status === "chat"

    if (isChatQuestion) {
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
              {/* Chat Header */}
              <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold">
                      {(question.profiles?.name || question.trainee_name || 'A')?.charAt(0)}
                    </div>
                    <div>
                      <h2 className="font-semibold text-gray-900">{question.profiles?.name || question.trainee_name || 'Anonyme'}</h2>
                      <p className="text-sm text-gray-500">{question.title}</p>
                    </div>
                  </div>

                  {/* Indicateur de polling optimisé */}
                  <PollingIndicatorCompact
                    isActive={isPollingActive && isVisible}
                    intervalSeconds={intervalSeconds}
                  />
                </div>
              </div>

              {/* Chat Content */}
              <div
                className="flex-1 overflow-y-auto px-6 py-4 bg-gray-50"
                onClick={handleChatClick}
              >
                <div className="max-w-4xl mx-auto space-y-4">
                  {/* Question et première réponse */}
                  {question.answers && question.answers.length > 0 && (
                    <FirstQuestionAnswer
                      question={{
                        id: question.questionId || question.id,
                        title: question.originalTitle || question.title,
                        content: question.content || question.description,
                        created_at: question.created_at,
                        user_id: question.user_id,
                        profiles: question.profiles
                      }}
                      answer={question.answers[0]}
                      questionFiles={conversationQuestionFiles[selectedItem.id] || []}
                      answerFiles={conversationAnswerFiles[question.answers[0].id] || []}
                      currentUserName={question.profiles?.name || 'Demandeur'}
                      isCoachPage={true}
                    newMessageIds={newMessageIds}
//                   comment maintenir la compatibité  avec les autres utilisations
                    />
                  )}

                  <ConversationMessages
                    key={`conversation-${messageFilesVersion}`}
                    messages={chatMessages}
                    loadingMessages={loadingMessages}
                    currentUserId={userData?.id || ''}
                    currentUserName={userData?.name || 'Coach'}
                    expertName={question.profiles?.name || question.trainee_name || 'Demandeur'}
                    messageFiles={messageFiles}
                    newMessageIds={newMessageIds}
                    isCoachPage={true}
                    onMarkMessageAsRead={handleMarkMessageAsRead}
                  />
                </div>
              </div>

              {/* Message Input sans contraintes d'alternance */}
              <MessageInput
                placeholder="Tapez votre message au demandeur..."
                disabled={loadingMessages}
                disabledReason={undefined}
                onSendMessage={async (message: string, files: File[]) => {
                  try {
                    // Envoyer le message dans cette conversation
                    const { data: messageData, error } = await supabase
                      .from('messages')
                      .insert({
                        chat_id: selectedItem.id,
                        sender_id: userData?.id,
                        content: message
                      })
                      .select()
                      .single()

                    if (error) {
                      console.error('Erreur envoi message:', error)
                      return
                    }

                    // Upload des fichiers si il y en a
                    if (files.length > 0 && messageData) {
                      try {
                        await uploadFiles(files, undefined, undefined, messageData.id)
                      } catch (uploadError) {
                        console.error('Erreur upload fichiers message:', uploadError)
                        // Ne pas échouer l'envoi du message si l'upload échoue
                      }
                    }

                    // Recharger les messages
                    await fetchConversationMessages(selectedItem.id)

                  } catch (error) {
                    console.error('Erreur envoi message:', error)
                  }
                }}
              />
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen bg-white">
        {renderSidebar()}

        {/* Header comme dans coach-demo */}
        <header
          className={`border-b border-gray-200 bg-white sticky top-0 z-10 transition-all duration-300 ${
            sidebarOpen ? "ml-80" : "ml-0"
          }`}
        >
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {!sidebarOpen && (
                <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
                  <Menu className="w-5 h-5" />
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  setSelectedItem(null)
                }}
                className="text-gray-600"
              >
                ← Retour au tableau de bord
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <User className="w-4 h-4" />
                <span>{userData?.name || 'Coach'}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </header>

        <div className={`transition-all duration-300 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
          <div className="max-w-4xl mx-auto px-4 py-8">
            {/* Question Detail - même design que coach-demo */}
            <Card className="p-6 mb-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-gray-900 mb-2">{question.title}</h1>
                  <p className="text-gray-600 mb-4">{question.content || question.description}</p>
                  <div className="flex items-center gap-3 text-sm text-gray-500">
                    <span>Posée par {question.profiles?.name || question.trainee_name || 'Anonyme'}</span>
                    <span>•</span>
                    <span>{new Date(question.created_at).toLocaleDateString('fr-FR')}</span>
                    <Badge className="bg-green-500">Répondue</Badge>
                  </div>
                  {/* Fichiers de la question */}
                  {questionFiles.length > 0 && (
                    <FileAttachments
                      files={questionFiles}
                      canDelete={question.user_id === userData?.id}
                      compact={true}
                      className="mt-4"
                    />
                  )}
                </div>
              </div>

              {/* Afficher toujours la réponse pour les questions répondues */}
              {question.answers && question.answers.length > 0 && (
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-semibold">
                      {userData?.name?.charAt(0) || 'C'}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{userData?.name || 'Coach'}</p>
                      <p className="text-xs text-gray-500">Votre Réponse</p>
                    </div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-4">
                    <p className="text-gray-800">{question.answers[0].content}</p>
                    {/* Fichiers de la réponse */}
                    {question.answers[0].attachments && question.answers[0].attachments.length > 0 && (
                      <FileAttachments
                        files={question.answers[0].attachments.map((att: any) => ({
                          id: att.id,
                          name: att.name,
                          size: att.size || 0,
                          type: att.type || 'application/octet-stream',
                          path: att.path || '',
                          url: att.url || '',
                          uploaded_by: question.answers[0].expert_id,
                          answer_id: question.answers[0].id,
                          created_at: att.created_at || new Date().toISOString()
                        }))}
                        canDelete={question.answers[0].expert_id === userData?.id}
                        compact={true}
                        className="mt-3"
                      />
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white">
      {renderSidebar()}

      <PageHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(true)}
        userData={userData}
        onLogout={handleLogout}
        title="Tableau de bord Coach"
      />

      <div className={`transition-all duration-300 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
        <div className="max-w-6xl mx-auto px-4 py-8 pt-20">
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              Questions Disponibles ({availableQuestions.length})
            </h3>
            {questionsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2 text-gray-600">Chargement des questions...</span>
              </div>
            ) : availableQuestions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Aucune question disponible pour le moment.</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto pr-2">
                {availableQuestions.map((question) => (
                  <Card
                    key={question.id}
                    className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-l-gray-400"
                    onClick={() => {
                      // Charger les fichiers de la question avant de la sélectionner
                      loadQuestionFiles(question.id)
                      setSelectedItem({ type: 'question', id: question.id })
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">{question.title}</h4>
                        <p className="text-gray-600 mb-3 line-clamp-2">{question.content}</p>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>De: {question.profiles?.name || 'Anonyme'}</span>
                          <span>•</span>
                          <span>{new Date(question.created_at).toLocaleDateString()}</span>
                        </div>
                        {/* Charger et afficher les fichiers de la question - directement depuis la jointure */}
                        <FileAttachments
                          files={question.attachments || []}
                          canDelete={question.user_id === userData?.id}
                          compact={true}
                          className="mt-2"
                        />
                      </div>
                      <Button
                        className="ml-4 bg-blue-500 hover:bg-blue-600"
                        onClick={(e) => {
                          e.stopPropagation()
                          openQuestionModal(question.id.toString(), e)
                        }}
                      >
                        Voir et Répondre
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modale pour voir les détails de la question et répondre */}
      <Dialog open={showQuestionModal !== null} onOpenChange={() => {
        if (!submitting) {
          setShowQuestionModal(null)
          setModalAnswer("")
          setModalAnswerFiles([])
        }
      }}>
        <DialogContent className="sm:max-w-[600px]">
          {(() => {
            const question = getCurrentModalQuestion()
            if (!question) return null

            return (
              <>
                <DialogHeader>
                  <DialogTitle>Répondre à la question: {question.title}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  {/* Affichage de la question */}
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                    <p className="text-sm text-blue-800 font-medium mb-1">Description :</p>
                    <p className="text-sm text-blue-700">{question.content}</p>
                  </div>
                  <FileAttachments
                    files={modalFiles || question.attachments || []}
                    canDelete={false}
                    compact={true}
                    className=""
                  />

                  {/* Formulaire de réponse */}
                  <div className="border-t border-gray-200 pt-4">
                    <label className="block text-sm font-medium text-gray-900 mb-2">
                      Votre Réponse
                    </label>
                    <Textarea
                      placeholder="Tapez votre réponse d'expert ici..."
                      value={modalAnswer}
                      onChange={(e) => setModalAnswer(e.target.value)}
                      rows={6}
                      className="w-full"
                    />
                    <div className="mt-3">
                      <FileUpload
                        onFilesChange={setModalAnswerFiles}
                        maxFiles={3}
                        maxSize={5}
                      />
                    </div>
                  </div>

                  {/* Boutons */}
                  <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (!submitting) {
                          setShowQuestionModal(null)
                          setModalAnswer("")
                          setModalAnswerFiles([])
                        }
                      }}
                      disabled={submitting}
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={submitModalAnswer}
                      disabled={submitting || !modalAnswer.trim()}
                    >
                      {submitting ? 'Soumission...' : 'Soumettre la réponse'}
                    </Button>
                  </div>
                </div>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
