"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog"
import { MessageCircle, Plus, X, ChevronDown, ChevronRight, Send, Menu, User, LogOut } from "lucide-react"
import PageHeader from "@/components/PageHeader"
import { ChatMessages } from "@/components/ui/chat-messages"
import { SidebarMenu } from "@/components/SidebarMenu"
import { MessageInput } from "@/components/ui/message-input"
import { FileUpload } from "@/components/ui/file-upload"
import { useFileUpload, UploadedFile } from "@/lib/useFileUpload"
import { FileAttachments } from "@/components/FileAttachments"

export default function TraineePage() {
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
  const [answeredQuestions, setAnsweredQuestions] = useState<any[]>([])
  const [chatConversations, setChatConversations] = useState<any[]>([])
  const [waitingQuestions, setWaitingQuestions] = useState<any[]>([])
  const [answeredQuestionsLoading, setAnsweredQuestionsLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState<any[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)

  // États pour l'évaluation et continuation des réponses (comme dans questions/page.tsx)
  const [showValidateDialog, setShowValidateDialog] = useState<string | null>(null)
  const [showContinueDialog, setShowContinueDialog] = useState<string | null>(null)
  const [validationRating, setValidationRating] = useState<number | null>(null)
  const [newFollowUpMessage, setNewFollowUpMessage] = useState("")

  // États pour la modale de nouvelle question
  const [showNewQuestionModal, setShowNewQuestionModal] = useState(false)
  const [newQuestionTitle, setNewQuestionTitle] = useState("")
  const [newQuestionContent, setNewQuestionContent] = useState("")
  const [newQuestionFiles, setNewQuestionFiles] = useState<File[]>([])
  const [submittingQuestion, setSubmittingQuestion] = useState(false)

  // États pour les fichiers de continuation de discussion
  const [newFollowUpFiles, setNewFollowUpFiles] = useState<File[]>([])

  // États pour les fichiers joints des questions et réponses dans les conversations
  const [conversationQuestionFiles, setConversationQuestionFiles] = useState<{ [conversationId: string]: UploadedFile[] }>({})
  const [conversationAnswerFiles, setConversationAnswerFiles] = useState<{ [answerId: string]: UploadedFile[] }>({})

  const router = useRouter()
  const { uploadFiles, uploading, getFilesForQuestion, getFilesForAnswer } = useFileUpload()

  useEffect(() => {
    checkAccess()
  }, [])



  async function checkAccess() {
    try {
      console.log('🔐 Début de checkAccess')
      const { data: { user: authUser } } = await supabase.auth.getUser()
      console.log('👤 Utilisateur auth:', authUser ? authUser.email : 'NON TROUVÉ')

      if (!authUser) {
        console.log('📤 Redirection vers /login')
        router.push('/login')
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role, verified, name")
        .eq("id", authUser.id)
        .single()

      // Check for profile
      console.log('🔍 Récupération du profil...')
      // If profile doesn't exist, create it
      if (error?.code === 'PGRST116' || (!data && !error)) {
        console.log('🚀 Profil non trouvé, création en cours...')
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: authUser.id,
            name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User',
            role: 'requester',
            verified: true
          })

        if (insertError) {
          console.error('❌ Erreur création profil:', insertError)
          router.push('/login')
          return
        }

        console.log('✅ Profil créé avec succès')
        // Set user data for newly created profile
        setUserData({
          id: authUser.id,
          name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User',
          email: authUser.email || ''
        })

        setAuthorized(true)
        return
      }

      // Handle actual errors (not "profile not found")
      if (error) {
        console.error('❌ Erreur récupération profil:', error)
        router.push('/login')
        return
      }

      // Profile exists but no data returned
      if (!data) {
        console.error('❌ Aucune donnée de profil retournée')
        router.push('/login')
        return
      }

      console.log('✅ Profil trouvé, rôle:', data.role)
      // Ensure role matches
      if (data.role !== 'requester') {
        console.log('🚫 Rôle non autorisé, redirection vers /')
        router.push('/')
        return
      }

      console.log('🎉 Autorisation accordée!')
      // Set user data for dynamic display
      setUserData({
        id: authUser.id,
        name: data.name || authUser.email?.split('@')[0] || 'User',
        email: authUser.email || ''
      })

      setAuthorized(true)

      // Appel direct de fetchAllQuestions maintenant que l'authentification est complète
      console.log('🚀 Appel direct de fetchAllQuestions depuis checkAccess')
      await fetchAllQuestions()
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

  // Utiliser les vraies données depuis la base de données
  const groupedQuestions = {
    answered: answeredQuestions,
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
        return "Répondu"
      case "chat":
        return "Discussion"
      default:
        return "En attente"
    }
  }

  const toggleCategory = (category: "answered" | "chat" | "waiting") => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }))
  }

  // Fonction pour évaluer une réponse (comme dans questions/page.tsx)
  async function validateAnswerWithRating(answerId: string) {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser || !selectedItem || selectedItem.type !== 'question' || validationRating === null) return

    const question = answeredQuestions.find((q: any) => q.id === selectedItem.id)
    if (!question) return

    try {
      // Sauvegarder la notation dans la table answers
      const { error: ratingError } = await supabase
        .from("answers")
        .update({ rating: validationRating })
        .eq("id", answerId)

      if (ratingError) {
        console.error("Erreur sauvegarde notation:", ratingError)
        return
      }

      // Si la notation est 1 (utile), marquer la question comme résolue
      if (validationRating === 1) {
        const { error } = await supabase
          .from("questions")
          .update({ status: "resolved" })
          .eq("id", question.id)

        if (!error) {
          // Mettre à jour la question localement pour refléter le changement
          const updatedQuestions = answeredQuestions.map(q =>
            q.id === question.id ? { ...q, status: "resolved" } : q
          )
          setAnsweredQuestions(updatedQuestions)
        }
      }

      setShowValidateDialog(null)
      setValidationRating(null)

      // Recharger les données pour afficher la nouvelle notation
      await fetchAllQuestions()

    } catch (error) {
      console.error("Erreur validation réponse:", error)
    }
  }

  // Fonction pour continuer la discussion (comme dans questions/page.tsx)
  async function continueDiscussion(answerId: string) {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser || !selectedItem || selectedItem.type !== 'question' || !newFollowUpMessage.trim()) return

    const question = answeredQuestions.find((q: any) => q.id === selectedItem.id)
    if (!question) return

    try {
      // Trouver l'expert qui a répondu à cette réponse
      const answer = question.answers.find((a: any) => a.id === answerId)
      if (!answer) return

      // Vérifier s'il existe déjà une conversation entre l'utilisateur et cet expert pour cette question
      const { data: existingConv, error: convError } = await supabase
        .from("conversations")
        .select("id")
        .eq("question_id", question.originalQuestionId)
        .eq("requester_id", authUser.id)
        .eq("expert_id", answer.expert_id)
        .maybeSingle()

      let conversationId = existingConv?.id

      if (!conversationId) {
        // Créer une nouvelle conversation si elle n'existe pas
        const { data: newConv, error: newConvError } = await supabase
          .from("conversations")
          .insert({
            question_id: question.originalQuestionId,
            requester_id: authUser.id,
            expert_id: answer.expert_id,
            status: "ACTIVE"
          })
          .select("id")
          .single()

        if (newConvError) {
          console.error("Erreur création conversation:", newConvError)
          return
        }

        conversationId = newConv.id
      }

      // Note: La colonne is_followup n'existe pas encore dans la base de données
      // Cette mise à jour est commentée temporairement
      /*
      const { error: updateAnswerError } = await supabase
        .from("answers")
        .update({ is_followup: true })
        .eq("id", answerId)

      if (updateAnswerError) {
        console.log("Erreur mise à jour réponse:", updateAnswerError)
        // Ne pas échouer si cette mise à jour échoue
      }
      */

      // Envoyer le message de suivi
      const { data: messageData, error: messageError } = await supabase.from("messages").insert({
        chat_id: conversationId,
        sender_id: authUser.id,
        content: newFollowUpMessage.trim(),
      }).select().single()

      if (messageError) {
        console.error("Erreur envoi message:", messageError)
        return
      }

      // Upload des fichiers si il y en a
      if (newFollowUpFiles.length > 0 && messageData) {
        try {
          await uploadFiles(newFollowUpFiles, undefined, undefined, messageData.id)
        } catch (uploadError) {
          console.error("Erreur upload fichiers message:", uploadError)
          // Ne pas échouer l'envoi du message si l'upload échoue
        }
      }

      // Réinitialiser le formulaire
      setNewFollowUpMessage("")
      setNewFollowUpFiles([])
      setShowContinueDialog(null)

      // Recharger les données pour refléter les changements
      await fetchAllQuestions()

      // Naviguer vers la nouvelle conversation si elle vient d'être créée
      if (conversationId) {
        // Attendre un court instant pour que les données soient à jour
        setTimeout(() => {
          setSelectedItem({ type: 'conversation', id: conversationId })
        }, 100)
      }

    } catch (error) {
      console.error("Erreur continueDiscussion:", error)
    }
  }

  async function fetchConversationMessages(conversationId: number | string) {
    try {
      console.log('💬 Récupération messages conversation:', conversationId)
      setLoadingMessages(true)

      // D'abord tester avec une requête plus simple pour voir si la table existe
      const { data: testMessages, error: testError } = await supabase
        .from('messages')
        .select('id')
        .limit(1)

      if (testError) {
        console.log('ℹ️ Pas de messages disponibles pour cette conversation')
        setChatMessages([])
        setLoadingMessages(false)
        return
      }

      console.log('✅ Table messages accessible')

      // Maintenant récupérer les vrais messages avec les infos des expéditeurs
      const { data: messages, error } = await supabase
        .from('messages')
        .select(`
          id,
          content,
          created_at,
          chat_id,
          sender_id,
          profiles!messages_sender_id_fkey(name)  -- 🚀 Jointure pour récupérer le nom du sender
        `)
        .eq('chat_id', conversationId)
        .order('created_at', { ascending: true })

      if (error) {
        console.error('❌ Erreur récupération messages détaillés:', error)
        console.error('Détails error:', JSON.stringify(error, null, 2))
        console.error('Conversation ID recherché:', conversationId)

        // Essayer sans la colonne sender au cas où elle n'existe pas
        const { data: simpleMessages, error: simpleError } = await supabase
          .from('messages')
          .select('id, content, created_at, chat_id')
          .eq('chat_id', conversationId)
          .order('created_at', { ascending: true })

        if (simpleError) {
          console.error('❌ Même erreur avec requête simplifiée:', simpleError)
          console.error('Détails erreur simplifiée:', JSON.stringify(simpleError, null, 2))
          // Masquer l'erreur visuellement - l'utilisateur verra juste "aucun message"
          setChatMessages([])
        } else {
          console.log(`📨 ${simpleMessages?.length || 0} messages récupérés (sans sender) pour conversation ${conversationId}`)
          // Transformer pour ajouter sender par défaut
          const transformedMessages = simpleMessages?.map(msg => ({
            ...msg,
            sender: 'coach' // Valeur par défaut
          })) || []
          setChatMessages(transformedMessages)
        }

        setLoadingMessages(false)
        return
      }

      console.log(`📨 ${messages?.length || 0} messages récupérés pour conversation ${conversationId}`)
      setChatMessages(messages || [])

    } catch (error) {
      console.error('💥 Erreur lors de la récupération des messages:', error)
      console.error('Exception details:', JSON.stringify(error, null, 2))
      setChatMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }

  async function fetchAllQuestions() {
    try {
      console.log('🔄 Début de fetchAllQuestions')
      setAnsweredQuestionsLoading(true)
      const { data: { user: authUser } } = await supabase.auth.getUser()

      if (!authUser) {
        console.log('❌ Aucun utilisateur auth trouvé')
        return
      }

      console.log('👤 Utilisateur trouvé:', authUser.id)

      // Utiliser la même approche que coach.tsx mais adaptée pour l'utilisateur trainee
      const [questionsResult, conversationsResult, messagesResult, answersResult] = await Promise.all([
        // Toutes les questions de l'utilisateur avec profils, status ET réponses (avec rating)
        supabase.from('questions').select(`
          *,
          profiles:user_id(name),
          answers(id, content, created_at, expert_id, rating, profiles:expert_id(name))
        `).eq('user_id', authUser.id).order('created_at', { ascending: false }),

        // Toutes les conversations des questions de l'utilisateur
        supabase.from('conversations').select(`
          id,
          question_id,
          expert_id,
          questions!inner(id, user_id)
        `).eq('questions.user_id', authUser.id),

        // Tous les messages (pour compter combien il y en a par conversation)
        supabase.from('messages').select('chat_id'),

        // Toutes les réponses aux questions de l'utilisateur
        supabase.from('answers').select('id, question_id, content, created_at, expert_id, rating, profiles:expert_id(name)').order('created_at', { ascending: false })
      ])

      console.log('📊 Résultats des requêtes:', {
        questions: questionsResult.data?.length || 0,
        conversations: conversationsResult.data?.length || 0,
        messages: messagesResult.data?.length || 0,
        answers: answersResult.data?.length || 0
      })

      if (questionsResult.error) {
        console.error('Erreur récupération questions:', questionsResult.error)
        return
      }
      if (conversationsResult.error) {
        console.error('Erreur récupération conversations:', conversationsResult.error)
        return
      }
      if (messagesResult.error) {
        console.error('Erreur récupération messages:', messagesResult.error)
        return
      }
      if (answersResult.error) {
        console.error('Erreur récupération réponses:', answersResult.error)
        return
      }

      const allQuestions = questionsResult.data || []
      const conversations = conversationsResult.data || []
      const messages = messagesResult.data || []
      const answers = answersResult.data || []

      // Créer des Sets pour les recherches rapides
      const questionIdsWithAnswers = new Set(answers.map((a: any) => a.question_id))
      const chatIdsWithMessages = new Set(messages.map((m: any) => m.chat_id))

      // Créer une Map pour relier les conversations aux questions
      const conversationsByQuestionId = new Map()
      conversations.forEach((conv: any) => {
        if (!conversationsByQuestionId.has(conv.question_id)) {
          conversationsByQuestionId.set(conv.question_id, [])
        }
        conversationsByQuestionId.get(conv.question_id).push(conv)
      })

      // Nouvelle classification : Questions Répondues (answered), Discussions (chat), En attente (waiting)
      const answeredQuestions: any[] = []
      const chatConversations: any[] = []
      const waitingQuestions: any[] = []

      console.log('🔍 Classification par statut...')

      // D'abord, traiter toutes les questions pour les classer
      for (const question of allQuestions) {
        const questionAnswers = answers.filter((a: any) => a.question_id === question.id)
        const questionConversations = conversationsByQuestionId.get(question.id) || []
        const conversationsWithMessages = questionConversations.filter((conv: any) =>
          chatIdsWithMessages.has(conv.id)
        )

        // Questions en attente : aucune réponse du tout
        if (questionAnswers.length === 0) {
          waitingQuestions.push(question)
          console.log(`⏳ → Question ${question.id} ajoutée aux EN ATTENTE (aucune réponse)`)
        }
        // Pour les questions répondues : créer UNE entrée par réponse sans conversation active
        else {
          let hasAnyDiscussion = false

          for (const answer of questionAnswers) {
            // Vérifier si cette réponse spécifique a une conversation avec messages
            const answerConversation = questionConversations.find((conv: any) => conv.expert_id === answer.expert_id)
            const hasMessages = answerConversation && chatIdsWithMessages.has(answerConversation.id)

            if (hasMessages) {
              // Cette réponse a évolué en discussion, sera traité plus loin
              hasAnyDiscussion = true
            } else {
              // Cette réponse n'a pas de discussion active, créer une entrée dans "Répondues"
              const questionWithSingleAnswer = {
                ...question,
                id: `${question.id}-${answer.id}`, // ID composé pour identifier cette réponse spécifique
                originalQuestionId: question.id, // Garder l'ID original
                answers: [answer] // Seulement CETTE réponse
              }
              answeredQuestions.push(questionWithSingleAnswer)
              console.log(`✅ → Réponse ${answer.id} (expert: ${answer.expert_id}) ajoutée aux RÉPOONUES`)
            }
          }
        }
      }

      // Maintenant traiter les questions avec réponses qui ont évolué en discussions
      for (const question of allQuestions) {
        const hasAnswers = questionIdsWithAnswers.has(question.id)
        if (!hasAnswers) continue // On ne traite que les questions répondues

        const questionConversations = conversationsByQuestionId.get(question.id) || []
        const conversationsWithMessages = questionConversations.filter((conv: any) =>
          chatIdsWithMessages.has(conv.id)
        )

        // Questions répondues qui ont évolué en discussions actives
        conversationsWithMessages.forEach((conv: any) => {
          const messageCount = messages.filter((m: any) => m.chat_id === conv.id).length
          // Créer un titre unique pour chaque conversation basé sur l'expert
          const expertFromAnswers = question.answers?.find((a: any) => a.expert_id === conv.expert_id)
          const expertName = expertFromAnswers?.profiles?.name || `Expert ${conv.expert_id.substring(0, 8)}`

          chatConversations.push({
            id: conv.id,
            questionId: question.id,
            title: `Discussion avec ${expertName}`,
            originalTitle: question.title,
            content: question.content,
            expert_id: conv.expert_id,
            answers: question.answers.filter((answer: any) => answer.expert_id === conv.expert_id),
            messageCount,
            created_at: question.created_at
          })
          console.log(`💬 → Conversation ${conv.id} ajoutée aux DISCUSSIONS avec ${expertName} (${messageCount} messages)`)
        })
      }

      console.log('✅ Classification finale:', {
        en_attente: waitingQuestions.length,
        repondues: answeredQuestions.length,
        discussions: chatConversations.length
      })

      setAnsweredQuestions(answeredQuestions)
      setChatConversations(chatConversations)
      setWaitingQuestions(waitingQuestions)

    } catch (error) {
      console.error('Erreur récupération données:', error)
      setAnsweredQuestions([])
      setChatConversations([])
    } finally {
      setAnsweredQuestionsLoading(false)
    }
  }

  // Fonction pour charger les fichiers joints de la question dans une conversation
  async function loadConversationQuestionFiles(conversationId: number | string) {
    try {
      const conversation = chatConversations.find((c: any) => c.id === conversationId)
      if (!conversation) return

      console.log('🔍 Chargement fichiers question pour conversation:', conversationId, 'questionId:', conversation.questionId)
      const files = await getFilesForQuestion(conversation.questionId.toString())
      console.log('📁 Fichiers trouvés pour la question:', files)
      setConversationQuestionFiles((prev) => ({ ...prev, [conversationId]: files }))
    } catch (error) {
      console.log('❌ Erreur chargement fichiers question conversation:', error)
      setConversationQuestionFiles((prev) => ({ ...prev, [conversationId]: [] }))
    }
  }

  // Fonction pour charger les fichiers joints de la réponse dans une conversation
  async function loadConversationAnswerFiles(conversationId: number | string) {
    try {
      const conversation = chatConversations.find((c: any) => c.id === conversationId)
      if (!conversation || !conversation.answers || conversation.answers.length === 0) return

      const files = await getFilesForAnswer(conversation.answers[0].id)
      setConversationAnswerFiles((prev) => ({ ...prev, [conversation.answers[0].id]: files }))
    } catch (error) {
      console.log('Erreur chargement fichiers réponse conversation:', error)
      const conversation = chatConversations.find((c: any) => c.id === conversationId)
      if (conversation && conversation.answers && conversation.answers.length > 0) {
        setConversationAnswerFiles((prev) => ({ ...prev, [conversation.answers[0].id]: [] }))
      }
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Fonction pour créer une nouvelle question (comme dans Header.tsx)
  async function createNewQuestion() {
    if (!userData || !newQuestionTitle.trim() || !newQuestionContent.trim()) return;
    setSubmittingQuestion(true);

    try {
      // Créer la question d'abord
      const { data: questionData, error: questionError } = await supabase
        .from("questions")
        .insert({
          user_id: userData.id,
          title: newQuestionTitle.trim(),
          content: newQuestionContent.trim(),
        })
        .select()
        .single();

      if (questionError) {
        console.error("Erreur création question:", questionError);
        throw new Error("Erreur lors de la création de la question");
      }

      // Upload des fichiers si il y en a
      if (newQuestionFiles.length > 0 && questionData) {
        try {
          await uploadFiles(newQuestionFiles, questionData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers:", uploadError);
          // Ne pas échouer la création de question si l'upload échoue
          alert("Question créée mais erreur lors de l'upload des fichiers");
        }
      }

      // Réinitialiser le formulaire
      setNewQuestionTitle("");
      setNewQuestionContent("");
      setNewQuestionFiles([]);
      setShowNewQuestionModal(false);

      // Recharger les données pour afficher la nouvelle question
      await fetchAllQuestions();
    } catch (error) {
      console.error("Erreur création question:", error);
      alert("Erreur lors de la création de la question");
    } finally {
      setSubmittingQuestion(false);
    }
  }

  const renderSidebar = () => (
    <SidebarMenu
      answeredQuestions={answeredQuestions}
      chatConversations={chatConversations}
      waitingQuestions={waitingQuestions}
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
    />
  )

  if (selectedItem !== null) {
    if (selectedItem.type === 'conversation') {
      // Interface de chat pour les conversations (comme dans coach.tsx)
      const conversation = chatConversations.find((c: any) => c.id === selectedItem.id)
      if (!conversation) return null

      return (
        <div className="min-h-screen bg-white">
          {renderSidebar()}

          <PageHeader
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen(true)}
            userData={{...userData, role: 'requester', name: userData?.name || 'Utilisateur'}}
            onLogout={handleLogout}
            title="Questions & Réponses Fitness"
            showNewQuestionButton={true}
            onNewQuestion={() => setShowNewQuestionModal(true)}
            showBackButton={true}
            onBack={() => setSelectedItem(null)}
          />

          <div className={`transition-all duration-300 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
            <div className="flex flex-col h-[calc(100vh-73px)]">
              {/* Chat Header - Avec l'expert/coach */}
              <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold">
                    {conversation.answers?.[0]?.profiles?.name?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <h2 className="font-semibold text-gray-900">{conversation.answers?.[0]?.profiles?.name || 'Coach'}</h2>
                    <p className="text-sm text-gray-500">{conversation.originalTitle}</p>
                  </div>
                </div>
              </div>

              {/* Chat Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4 bg-gray-50">
                <div className="max-w-4xl mx-auto space-y-4">
                  {/* Question Originale */}
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <h3 className="font-semibold text-gray-900 mb-2">Votre Question</h3>
                    <p className="text-gray-700">{conversation.content || conversation.description}</p>
                    {/* Fichiers joints de la question */}
                    {conversationQuestionFiles[selectedItem.id] && conversationQuestionFiles[selectedItem.id].length > 0 && (
                      <div className="mt-3">
                        <FileAttachments
                          files={conversationQuestionFiles[selectedItem.id]}
                          canDelete={false}
                          compact={true}
                          className="border-t border-gray-100 pt-3 mt-3"
                        />
                      </div>
                    )}
                  </div>

                  {/* Réponse du Coach (si elle existe) */}
                  {conversation.answers && conversation.answers.length > 0 && (
                    <div className="bg-blue-50 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-semibold">
                          {conversation.answers[0]?.profiles?.name?.charAt(0) || 'C'}
                        </div>
                        <span className="font-semibold text-gray-900">{conversation.answers[0]?.profiles?.name || 'Coach'}</span>
                        <span className="text-xs text-gray-500">Réponse initiale</span>
                      </div>
                      <p className="text-gray-800">{conversation.answers[0].content}</p>
                      {/* Fichiers joints de la réponse */}
                      {conversationAnswerFiles[conversation.answers[0].id] && conversationAnswerFiles[conversation.answers[0].id].length > 0 && (
                        <div className="mt-3">
                          <FileAttachments
                            files={conversationAnswerFiles[conversation.answers[0].id]}
                            canDelete={false}
                            compact={true}
                            className="border-t border-blue-200 pt-3 mt-3"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <ChatMessages
                    messages={chatMessages}
                    loadingMessages={loadingMessages}
                    userData={userData}
                    conversation={conversation}
                    isCoachPage={false}
                  />
                </div>
              </div>

              {/* Message Input avec logique d'alternance */}
              <MessageInput
                placeholder="Tapez votre message au coach..."
                disabled={loadingMessages || chatMessages.length === 0 ? false : chatMessages[chatMessages.length - 1]?.sender_id === userData?.id}
                disabledReason={chatMessages.length === 0 ? undefined : chatMessages[chatMessages.length - 1]?.sender_id === userData?.id ? "Vous avez déjà envoyé un message. Attendez la réponse du coach." : "Envoyez votre message au coach."}
                onSendMessage={async (message: string) => {
                  try {
                    // Récupérer l'utilisateur authentifié pour avoir l'ID
                    const { data: { user: authUser } } = await supabase.auth.getUser()

                    if (!authUser) {
                      console.error('Utilisateur non authentifié')
                      return
                    }

                    // Envoyer le message dans cette conversation
                    const { error } = await supabase
                      .from('messages')
                      .insert({
                        chat_id: selectedItem.id,
                        sender_id: authUser.id,
                        content: message
                      })

                    if (error) {
                      console.error('Erreur envoi message:', error)
                      return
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
    } else if (selectedItem.type === 'question') {
      // Interface pour les questions (répondues ou en attente)
      let question = answeredQuestions.find((q: any) => q.id === selectedItem.id)
      let isWaitingQuestion = false

      if (!question) {
        // Chercher dans les questions en attente si pas trouvé dans les répondues
        question = waitingQuestions.find((q: any) => q.id === selectedItem.id)
        isWaitingQuestion = !!question
      }

      if (!question) return null

      return (
        <div className="min-h-screen bg-white">
          {renderSidebar()}

          <PageHeader
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen(true)}
            userData={{...userData, role: 'requester', name: userData?.name || 'Utilisateur'}}
            onLogout={handleLogout}
            title="Questions & Réponses Fitness"
            showNewQuestionButton={true}
            onNewQuestion={() => setShowNewQuestionModal(true)}
            showBackButton={true}
            onBack={() => setSelectedItem(null)}
          />

          <div className={`transition-all duration-300 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
            <div className="max-w-4xl mx-auto px-4 py-8">
              {/* Question Detail - même design que coach */}
              <Card className="p-6 mb-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">{question.title}</h1>
                    <p className="text-gray-600 mb-4">{question.content || question.description}</p>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span>Posée par {userData?.name || 'Anonyme'}</span>
                      <span>•</span>
                      <span>{new Date(question.created_at).toLocaleDateString('fr-FR')}</span>
                      {isWaitingQuestion ? (
                        <Badge className="bg-yellow-500">En attente</Badge>
                      ) : (
                        <Badge className="bg-green-500">Répondue</Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Afficher la réponse seulement si la question a des réponses (pas en attente) */}
              {!isWaitingQuestion && question.answers && question.answers.length > 0 && (
                <div className="mt-6">
                  {/* Réponse du Coach */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-semibold">
                        {question.answers[0]?.profiles?.name?.charAt(0) || 'C'}
                      </div>
                      <span className="font-semibold text-gray-900">{question.answers[0]?.profiles?.name || 'Coach'}</span>
                      <span className="text-xs text-gray-500">Coach Certifié</span>
                    </div>
                    <div className="text-sm text-gray-800 mb-3">
                      {question.answers[0].content}
                    </div>

                    {/* Afficher l'évaluation si elle existe */}
                    {question.answers[0].rating !== null && question.answers[0].rating !== undefined && (
                      <div className="mb-3">
                        {question.answers[0].rating === 1 && (
                          <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            👍 Évalué comme utile
                          </div>
                        )}
                        {question.answers[0].rating === 0 && (
                          <div className="space-y-1">
                            <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              🤔 Évalué comme neutre
                            </div>
                            <div className="text-xs text-gray-600">
                              Cette réponse est acceptable mais pourrait être améliorée.
                            </div>
                          </div>
                        )}
                        {question.answers[0].rating === -1 && (
                          <div className="space-y-1">
                            <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              👎 Évalué comme non utile
                            </div>
                            <div className="text-xs text-gray-600">
                              Cette réponse n'est pas satisfaisante.
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Bouton d'évaluation si la réponse n'a pas encore été évaluée */}
                    {(!question.status || question.status === 'answered' || question.status === 'assigned') && (question.answers[0].rating == null || question.answers[0].rating === '') && (
                      <div className="flex gap-2 mt-4 pt-4 border-t border-gray-200">
                        <Dialog open={showValidateDialog === question.answers[0].id} onOpenChange={(open) => {
                          setShowValidateDialog(open ? question.answers[0].id : null)
                          setValidationRating(null)
                        }}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              Évaluer cette réponse
                            </Button>
                          </DialogTrigger>

                          <DialogContent className="sm:max-w-[500px]">
                            <DialogHeader>
                              <DialogTitle>Évaluer la réponse</DialogTitle>
                              <DialogDescription>
                                Évaluez la qualité de cette réponse pour aider le système à s'améliorer.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                <p className="text-sm text-blue-800 font-medium mb-1">Réponse :</p>
                                <p className="text-sm text-blue-700">{question.answers[0].content}</p>
                              </div>

                              <div className="space-y-3">
                                <label className="flex items-center space-x-3 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="rating"
                                    value="1"
                                    checked={validationRating === 1}
                                    onChange={() => setValidationRating(1)}
                                    className="w-4 h-4 text-green-600"
                                  />
                                  <div>
                                    <span className="font-medium text-green-700">👍 Utile</span>
                                    <p className="text-sm text-gray-600">Clôture la discussion</p>
                                  </div>
                                </label>

                                <label className="flex items-center space-x-3 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="rating"
                                    value="0"
                                    checked={validationRating === 0}
                                    onChange={() => setValidationRating(0)}
                                    className="w-4 h-4 text-blue-600"
                                  />
                                  <div>
                                    <span className="font-medium text-blue-700">🤔 Neutre</span>
                                    <p className="text-sm text-gray-600">Continuer la discussion possible</p>
                                  </div>
                                </label>

                                <label className="flex items-center space-x-3 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="rating"
                                    value="-1"
                                    checked={validationRating === -1}
                                    onChange={() => setValidationRating(-1)}
                                    className="w-4 h-4 text-red-600"
                                  />
                                  <div>
                                    <span className="font-medium text-red-700">👎 Non utile</span>
                                    <p className="text-sm text-gray-600">Réponse insatisfaisante</p>
                                  </div>
                                </label>
                              </div>

                              <div className="flex gap-2 justify-end pt-4">
                                <Button variant="outline" onClick={() => {
                                  setShowValidateDialog(null)
                                  setValidationRating(null)
                                }}>
                                  Annuler
                                </Button>
                                <Button
                                  onClick={() => validateAnswerWithRating(question.answers[0].id)}
                                  disabled={validationRating === null}
                                >
                                  Valider
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>

                        <Dialog open={showContinueDialog === question.answers[0].id} onOpenChange={(open) => setShowContinueDialog(open ? question.answers[0].id : null)}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              Continuer la discussion
                            </Button>
                          </DialogTrigger>

                          <DialogContent className="sm:max-w-[600px]">
                            <DialogHeader>
                              <DialogTitle>Poser une nouvelle question</DialogTitle>
                              <DialogDescription>
                                Continuez la discussion en posant une nouvelle question ou clarification à votre coach.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                <p className="text-sm text-blue-800 font-medium mb-1">Réponse précédente :</p>
                                <p className="text-sm text-blue-700">{question.answers[0].content}</p>
                              </div>
                              <Textarea
                                placeholder="Posez votre nouvelle question ou clarification..."
                                value={newFollowUpMessage}
                                onChange={(e) => setNewFollowUpMessage(e.target.value)}
                                rows={4}
                              />
                              <div className="mt-3">
                                <FileUpload
                                  onFilesChange={setNewFollowUpFiles}
                                  maxFiles={3}
                                  maxSize={5}
                                />
                              </div>
                              <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={() => {
                                  setNewFollowUpMessage("")
                                  setNewFollowUpFiles([])
                                  setShowContinueDialog(null)
                                }}>
                                  Annuler
                                </Button>
                                <Button
                                  onClick={() => continueDiscussion(question.answers[0].id)}
                                  disabled={!newFollowUpMessage.trim()}
                                >
                                  Envoyer
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    )}
                    {/* Afficher les boutons si déjà évalué */}
                    {question.answers[0].rating !== null && question.answers[0].rating !== undefined && (
                      <div>
                        {question.answers[0].rating === 1 && (
                          <div className="text-xs text-green-600 font-medium">
                            ✓ Discussion clôturée
                          </div>
                        )}
                        {question.answers[0].rating === 0 && (
                          <Dialog open={showContinueDialog === question.answers[0].id} onOpenChange={(open) => setShowContinueDialog(open ? question.answers[0].id : null)}>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm" className="mt-2">
                                Continuer la discussion
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-[600px]">
                              <DialogHeader>
                                <DialogTitle>Poser une nouvelle question</DialogTitle>
                                <DialogDescription>
                                  Continuez la discussion en posant une nouvelle question ou clarification à votre coach.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                  <p className="text-sm text-blue-800 font-medium mb-1">Réponse précédente :</p>
                                  <p className="text-sm text-blue-700">{question.answers[0].content}</p>
                                </div>
                                <Textarea
                                  placeholder="Posez votre nouvelle question ou clarification..."
                                  value={newFollowUpMessage}
                                  onChange={(e) => setNewFollowUpMessage(e.target.value)}
                                  rows={4}
                                />
                                <div className="mt-3">
                                  <FileUpload
                                    onFilesChange={setNewFollowUpFiles}
                                    maxFiles={3}
                                    maxSize={5}
                                  />
                                </div>
                                <div className="flex gap-2 justify-end">
                                  <Button variant="outline" onClick={() => {
                                    setNewFollowUpMessage("")
                                    setNewFollowUpFiles([])
                                    setShowContinueDialog(null)
                                  }}>
                                    Annuler
                                  </Button>
                                  <Button
                                    onClick={() => continueDiscussion(question.answers[0].id)}
                                    disabled={!newFollowUpMessage.trim()}
                                  >
                                    Envoyer
                                  </Button>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        )}
                        {question.answers[0].rating === -1 && (
                          <div className="text-xs text-red-600 font-medium">
                            Réponse rejetée
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
              </Card>

              {question.status === "answered" && !isWaitingQuestion && (
                <Card className="p-6">
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-200">
                    <MessageCircle className="w-5 h-5 text-blue-500" />
                    <h2 className="text-xl font-bold text-gray-900">Discuter avec le Coach</h2>
                  </div>

                  <p className="text-sm text-gray-500 mb-4">Commencez une conversation avec votre coach à propos de cette question</p>

                  {/* Message Input */}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Tapez votre message..."
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      className="flex-1"
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          setChatMessage("")
                        }
                      }}
                    />
                    <Button className="bg-blue-500 hover:bg-blue-600" size="icon">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      )
    }
  }



  return (
    <div className="min-h-screen bg-white">
      {renderSidebar()}

      <PageHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(true)}
        userData={{...userData, role: 'requester', name: userData?.name || 'Utilisateur'}}
        onLogout={handleLogout}
        title="Questions & Réponses Fitness"
        showNewQuestionButton={true}
        onNewQuestion={() => setShowNewQuestionModal(true)}
      />

      {/* Main Content - Centered */}
      <div className={`transition-all duration-300 pt-16 ${sidebarOpen ? "ml-80" : "ml-0"}`}>
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)] px-4">
          <div className="text-center max-w-2xl">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Bienvenue, {userData?.name || 'Utilisateur'} !</h2>
            <p className="text-gray-600 text-lg mb-8">
              Obtenez des conseils de fitness personnalisés de coaches certifiés. Posez une question pour commencer.
            </p>
            <Dialog open={showNewQuestionModal} onOpenChange={setShowNewQuestionModal}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white text-lg px-8 py-6 h-auto">
                  <Plus className="w-6 h-6 mr-2" />
                  Poser une Nouvelle Question
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Nouvelle question</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Titre de la question"
                    value={newQuestionTitle}
                    onChange={(e) => setNewQuestionTitle(e.target.value)}
                  />
                  <Textarea
                    placeholder="Détails de votre question..."
                    value={newQuestionContent}
                    onChange={(e) => setNewQuestionContent(e.target.value)}
                    rows={4}
                  />

                  {/* Upload de fichiers */}
                  <FileUpload
                    onFilesChange={setNewQuestionFiles}
                    maxFiles={5}
                    maxSize={10}
                  />

                  <div className="flex gap-3 justify-end">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowNewQuestionModal(false)
                        setNewQuestionTitle("")
                        setNewQuestionContent("")
                        setNewQuestionFiles([])
                      }}
                      className="border-gray-300 hover:bg-gray-50 hover:border-gray-400 font-medium px-4 py-2 shadow-sm hover:shadow-md transition-all duration-200"
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={createNewQuestion}
                      disabled={submittingQuestion || uploading || !newQuestionTitle.trim() || !newQuestionContent.trim()}
                      className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white font-medium px-4 py-2 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submittingQuestion || uploading ? 'Publication...' : 'Publier'}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            <p className="text-sm text-gray-500 mt-6">Vos questions précédentes sont organisées dans la barre latérale par statut</p>
          </div>
        </div>
      </div>
    </div>
  )
}
