"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileAttachments } from "@/components/FileAttachments";
import { FileUpload } from "@/components/ui/file-upload";
import { useFileUpload, UploadedFile } from "@/lib/useFileUpload";

type User = {
  id: string;
  role: string;
  verified: boolean;
};

type Question = {
  id: string;
  title: string;
  content: string;
  status: "open" | "answered" | "resolved";
  created_at: string;
  user_id: string;
  profiles?: { name: string };
  user_has_answered?: boolean;
};

type Answer = {
  id: string;
  content: string;
  created_at: string;
  expert_id: string;
  rating?: number | null;
  profiles?: { name: string };
  is_from_current_user?: boolean;
  conversation_messages?: Array<{
    id: string;
    content: string;
    created_at: string;
    sender_id: string;
    profiles?: { name: string };
  }>;
};

function QuestionsContent() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [questionFiles, setQuestionFiles] = useState<UploadedFile[]>([]);
  const [answerFiles, setAnswerFiles] = useState<{ [answerId: string]: UploadedFile[] }>({});
  const [messageFiles, setMessageFiles] = useState<{ [messageId: string]: UploadedFile[] }>({});
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAnswerForm, setShowAnswerForm] = useState(false);
  const [showContinueDialog, setShowContinueDialog] = useState<string | null>(null);
  const [showValidateDialog, setShowValidateDialog] = useState<string | null>(null);
  const [validationRating, setValidationRating] = useState<number | null>(null);
  const [newAnswer, setNewAnswer] = useState("");
  const [selectedAnswerFiles, setSelectedAnswerFiles] = useState<File[]>([]);
  const [selectedFollowUpFiles, setSelectedFollowUpFiles] = useState<File[]>([]);
  const [selectedContinueFiles, setSelectedContinueFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { getFilesForQuestion, getFilesForAnswer, getFilesForMessage, uploadFiles } = useFileUpload();

  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    checkUser();
  }, []);

  // Charger les questions quand user est défini
  useEffect(() => {
    if (user) {
      loadQuestions();
    }
  }, [user]);

  // Restaurer la sélection depuis l'URL au chargement
  useEffect(() => {
    const questionId = searchParams.get('q');
    if (questionId && questions.length > 0 && selectedQuestionId !== questionId) {
      selectQuestion(questionId);
    }
  }, [searchParams, questions, selectedQuestionId]);

  async function checkUser() {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, role, verified")
      .eq("id", authUser.id)
      .single();

    if (error) {
      console.error("Erreur chargement user:", error);
      setLoading(false);
      return;
    }

    setUser(data);
    setLoading(false);
  }

  async function loadQuestions() {
    console.log("loadQuestions - User:", user);

    if (user?.role === 'requester') {
      // Les demandeurs voient toutes leurs questions (publiques et privées)
      const { data: questionsData, error: questionsError } = await supabase
        .from("questions")
        .select(`
          *,
          profiles!questions_user_id_fkey(name)
        `)
        .eq('user_id', user.id)
        .order("created_at", { ascending: false });

      if (questionsError) {
        console.error("Erreur chargement questions demandeur:", questionsError);
        return;
      }

      setQuestions(questionsData || []);
      return;
    }

    if (user?.role === 'expert') {
      // Les experts voient :
      // 1. Les questions publiques (is_private = FALSE)
      // 2. Toutes les questions privées (is_private = TRUE)

      // D'abord, récupérer les questions publiques
      const { data: publicQuestions, error: publicError } = await supabase
        .from("questions")
        .select(`
          *,
          profiles!questions_user_id_fkey(name)
        `)
        .eq('is_private', false)
        .order("created_at", { ascending: false });

      if (publicError) {
        console.error("Erreur chargement questions publiques:", publicError);
        return;
      }

      // Ensuite, récupérer toutes les questions privées
      const { data: privateQuestions, error: privateError } = await supabase
        .from("questions")
        .select(`
          *,
          profiles!questions_user_id_fkey(name)
        `)
        .eq('is_private', true)
        .order("created_at", { ascending: false });

      if (privateError) {
        console.error("Erreur chargement questions privées:", privateError);
        return;
      }

      // Combiner les questions publiques et privées
      const allQuestions = [...(publicQuestions || []), ...(privateQuestions || [])];

      // Marquer celles où l'expert a déjà répondu
      const questionIds = allQuestions.map(q => q.id);
      if (questionIds.length > 0) {
        const { data: answersData, error: answersError } = await supabase
          .from("answers")
          .select("question_id")
          .eq("expert_id", user.id)
          .in("question_id", questionIds);

        if (!answersError && answersData) {
          const answeredQuestionIds = new Set(answersData.map(a => a.question_id));

          const questionsWithAnswerStatus = allQuestions.map(q => ({
            ...q,
            user_has_answered: answeredQuestionIds.has(q.id)
          }));

          setQuestions(questionsWithAnswerStatus);
          return;
        }
      }

      setQuestions(allQuestions);
      return;
    }

    if (user?.role === 'admin') {
      // Les admins voient toutes les questions
      const { data: questionsData, error: questionsError } = await supabase
        .from("questions")
        .select(`
          *,
          profiles!questions_user_id_fkey(name)
        `)
        .order("created_at", { ascending: false });

      if (questionsError) {
        console.error("Erreur chargement questions admin:", questionsError);
        return;
      }

      setQuestions(questionsData || []);
      return;
    }

    // Utilisateur non connecté ou rôle inconnu
    setQuestions([]);
  }

  async function selectQuestion(questionId: string) {
    setSelectedQuestionId(questionId);
    const question = questions.find(q => q.id === questionId);
    if (question) {
      setSelectedQuestion(question);
      await loadAnswers(questionId);
      await loadQuestionFiles(questionId);
    }

    // Mettre à jour l'URL avec la question sélectionnée
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('q', questionId);
    router.replace(`/questions?${newSearchParams.toString()}`, { scroll: false });
  }

  async function loadAnswers(questionId: string) {
    let query = supabase
      .from("answers")
      .select(`
        *,
        profiles!answers_expert_id_fkey(name)
      `)
      .eq("question_id", questionId);

    // Pour les experts, filtrer pour ne voir que leurs propres réponses
    if (user?.role === 'expert') {
      query = query.eq('expert_id', user.id);
    }
    // Pour les demandeurs, ils voient toutes les réponses à leurs questions
    // (les politiques RLS s'en chargent)

    const { data: answersData, error: answersError } = await query
      .order("created_at", { ascending: true });

    if (answersError) {
      console.error("Erreur chargement réponses:", answersError);
      return;
    }

    // Trouver la question pour obtenir l'ID du demandeur
    const question = questions.find(q => q.id === questionId);
    if (!question) {
      console.error("Question non trouvée pour l'ID:", questionId);
      return;
    }

    // Pour chaque réponse, charger les messages de conversation associés
    const answersWithMessages = await Promise.all(
      answersData.map(async (answer) => {
        let conversationMessages = [];



        // Pour les demandeurs : charger seulement les messages de LA conversation de cette réponse
        // Pour les experts : comportement actuel (tous les messages de leurs conversations)
        if (user?.role === 'requester') {
          // Charger les messages de conversation pour cette réponse spécifique
          const { data: conversationData } = await supabase
            .from("conversations")
            .select("id")
            .eq("question_id", answer.question_id)
            .eq("expert_id", answer.expert_id)
            .eq("requester_id", question.user_id)
            .maybeSingle();

          if (conversationData) {
            // Charger les messages de cette conversation spécifique
            const { data: messagesData } = await supabase
              .from("messages")
              .select(`
                *,
                profiles!messages_sender_id_fkey(name)
              `)
              .eq("chat_id", conversationData.id)
              .order("created_at", { ascending: true });

            conversationMessages = messagesData || [];
          }
        } else if (user?.role === 'expert') {
          // Pour les experts : garder l'ancien comportement (tous les messages de leurs conversations)
          // Ils voient toutes leurs conversations sur cette question
          const { data: allConversations } = await supabase
            .from("conversations")
            .select("id")
            .eq("question_id", answer.question_id)
            .eq("expert_id", user.id);

          if (allConversations && allConversations.length > 0) {
            const conversationIds = allConversations.map(c => c.id);

            const { data: messagesData } = await supabase
              .from("messages")
              .select(`
                *,
                profiles!messages_sender_id_fkey(name)
              `)
              .in("chat_id", conversationIds)
              .order("created_at", { ascending: true });

            conversationMessages = messagesData || [];
          }
        }

        return {
          ...answer,
          is_from_current_user: answer.expert_id === user?.id,
          conversation_messages: conversationMessages
        };
      })
    );

    setAnswers(answersWithMessages);

    // Charger les fichiers pour chaque réponse
    const filesMap: { [answerId: string]: UploadedFile[] } = {};
    const messageFilesMap: { [messageId: string]: UploadedFile[] } = {};

    for (const answer of answersWithMessages) {
      try {
        const files = await getFilesForAnswer(answer.id);
        filesMap[answer.id] = files;
      } catch (error) {
        console.log('Table attachments pas encore créée, fichiers ignorés');
        filesMap[answer.id] = [];
      }

      // Charger les fichiers pour chaque message de conversation
      if (answer.conversation_messages) {
        for (const message of answer.conversation_messages) {
          try {
            const messageFiles = await getFilesForMessage(message.id);
            messageFilesMap[message.id] = messageFiles;
          } catch (error) {
            console.log('Erreur chargement fichiers message:', error);
            messageFilesMap[message.id] = [];
          }
        }
      }
    }

    setAnswerFiles(filesMap);
    setMessageFiles(messageFilesMap);
  }

  async function loadQuestionFiles(questionId: string) {
    try {
      const files = await getFilesForQuestion(questionId);
      setQuestionFiles(files);
    } catch (error) {
      console.log('Table attachments pas encore créée, fichiers ignorés');
      setQuestionFiles([]);
    }
  }

  async function submitAnswer() {
    if (!user || !selectedQuestion || !newAnswer.trim() || user.role !== 'expert' || !user.verified) return;

    // Vérifier si l'expert a déjà répondu à cette question
    const hasAlreadyAnswered = answers.some(answer => answer.is_from_current_user);
    if (hasAlreadyAnswered) {
      alert("Vous avez déjà répondu à cette question.");
      return;
    }

    setSubmitting(true);

    try {
      // 1. Insérer la réponse
      const { data: answerData, error: answerError } = await supabase.from("answers").insert({
        question_id: selectedQuestion.id,
        expert_id: user.id,
        content: newAnswer.trim(),
      }).select().single();

      if (answerError) {
        console.error("Erreur soumission réponse:", answerError);
        throw new Error("Erreur lors de la création de la réponse");
      }

      // 2. Upload des fichiers si il y en a
      if (selectedAnswerFiles.length > 0 && answerData) {
        try {
          await uploadFiles(selectedAnswerFiles, undefined, answerData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers réponse:", uploadError);
          // Ne pas échouer la réponse si l'upload échoue
        }
      }

      // 3. Créer ou mettre à jour la conversation pour cette réponse
      if (answerData && selectedQuestion) {
        // Utiliser UPSERT pour éviter les conflits de contrainte d'unicité
        const { error: conversationError } = await supabase.from("conversations").upsert({
          question_id: selectedQuestion.id,
          requester_id: selectedQuestion.user_id,
          expert_id: user.id,
          status: "ACTIVE"
        }, {
          onConflict: 'question_id,requester_id,expert_id'
        });

        if (conversationError) {
          console.error("Erreur création conversation:", conversationError);
        } else {
          console.log("Conversation créée/mise à jour pour la réponse");
        }
      }

      // 4. Mettre à jour l'interface
      setNewAnswer("");
      setSelectedAnswerFiles([]);
      setShowAnswerForm(false);
      await loadAnswers(selectedQuestion.id);
      loadQuestions(); // Rafraîchir la liste pour mettre à jour les statuts

      // 5. Update question status to answered
      await supabase
        .from("questions")
        .update({ status: "answered" })
        .eq("id", selectedQuestion.id);

    } catch (error) {
      console.error("Erreur soumission réponse:", error);
      alert("Erreur lors de la soumission de la réponse");
    } finally {
      setSubmitting(false);
    }
  }

  async function validateAnswerWithRating(answerId: string) {
    if (!user || !selectedQuestion || user.role !== 'requester' || selectedQuestion.user_id !== user.id || validationRating === null) return;

    setSubmitting(true);

    // Sauvegarder la notation dans la table answers
    const { error: ratingError } = await supabase
      .from("answers")
      .update({ rating: validationRating })
      .eq("id", answerId);

    if (ratingError) {
      console.error("Erreur sauvegarde notation:", ratingError);
      setSubmitting(false);
      return;
    }

    // Si la notation est 1 (utile), marquer la question comme résolue
    if (validationRating === 1) {
      const { error } = await supabase
        .from("questions")
        .update({ status: "resolved" })
        .eq("id", selectedQuestion.id);

      if (!error) {
        setSelectedQuestion({ ...selectedQuestion, status: "resolved" });
        loadQuestions();
      }
    }

    setShowValidateDialog(null);
    setValidationRating(null);

    // Recharger les réponses pour afficher la nouvelle notation
    await loadAnswers(selectedQuestion.id);

    setSubmitting(false);
  }

  async function continueDiscussion(answerId: string) {
    if (!user || !selectedQuestion || !newAnswer.trim() || user.role !== 'requester' || selectedQuestion.user_id !== user.id) return;

    setSubmitting(true);

    try {
      // Trouver la conversation liée à cette réponse
      const { data: conversationData, error: convError } = await supabase
        .from("conversations")
        .select("id")
        .eq("question_id", selectedQuestion.id)
        .eq("requester_id", selectedQuestion.user_id)
        .eq("expert_id", answers.find(a => a.id === answerId)?.expert_id)
        .maybeSingle();

      if (convError || !conversationData) {
        console.error("Erreur récupération conversation:", convError);
        console.log("Recherche conversation pour:", {
          question_id: selectedQuestion.id,
          requester_id: selectedQuestion.user_id,
          expert_id: answers.find(a => a.id === answerId)?.expert_id
        });
        throw new Error("Conversation introuvable");
      }

      // Envoyer le message de suivi dans la conversation
      const { data: messageData, error: messageError } = await supabase.from("messages").insert({
        chat_id: conversationData.id,
        sender_id: user.id,
        content: newAnswer.trim(),
      }).select().single();

      if (messageError) {
        console.error("Erreur envoi message:", messageError);
        throw new Error("Erreur lors de l'envoi du message");
      }

      // Upload des fichiers si il y en a
      if (selectedContinueFiles.length > 0 && messageData) {
        try {
          // Lier les fichiers au message de conversation du demandeur
          await uploadFiles(selectedContinueFiles, undefined, undefined, messageData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers message:", uploadError);
          // Ne pas échouer le message si l'upload échoue
        }
      }

      // Mettre à jour l'interface
      setNewAnswer("");
      setSelectedContinueFiles([]);
      setShowContinueDialog(null);

      // Recharger les réponses pour afficher le nouveau message
      await loadAnswers(selectedQuestion.id);
      console.log("Message de suivi envoyé dans la conversation");

    } catch (error) {
      console.error("Erreur continueDiscussion:", error);
      alert("Erreur lors de l'envoi du message");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitFollowUpMessage(answerId: string) {
    if (!user || !selectedQuestion || !newAnswer.trim() || user.role !== 'expert' || !user.verified) return;

    setSubmitting(true);

    try {
      // Trouver la conversation liée à cette réponse
      const { data: conversationData, error: convError } = await supabase
        .from("conversations")
        .select("id")
        .eq("question_id", selectedQuestion.id)
        .eq("requester_id", selectedQuestion.user_id)
        .eq("expert_id", user.id)
        .maybeSingle();

      if (convError || !conversationData) {
        console.error("Erreur récupération conversation:", convError);
        throw new Error("Conversation introuvable pour le message de suivi");
      }

      // Insérer le message de suivi dans la conversation existante
      const { data: messageData, error: messageError } = await supabase.from("messages").insert({
        chat_id: conversationData.id,
        sender_id: user.id,
        content: newAnswer.trim(),
      }).select().single();

      if (messageError) {
        console.error("Erreur envoi message de suivi:", messageError);
        throw new Error("Erreur lors de l'envoi du message de suivi");
      }

      // Upload des fichiers si il y en a
      if (selectedFollowUpFiles.length > 0 && messageData) {
        try {
          await uploadFiles(selectedFollowUpFiles, undefined, undefined, messageData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers message de suivi:", uploadError);
          // Ne pas échouer le message si l'upload échoue
        }
      }

      // Mettre à jour l'interface
      setNewAnswer("");
      setSelectedFollowUpFiles([]);
      setShowAnswerForm(false);
      await loadAnswers(selectedQuestion.id); // Recharger pour afficher le nouveau message

    } catch (error) {
      console.error("Erreur submitFollowUpMessage:", error);
      alert("Erreur lors de l'envoi du message de suivi");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="p-6">Chargement...</div>;
  if (!user) return <div className="p-6">Veuillez vous connecter.</div>;

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Contenu principal en deux colonnes */}
      <div className="flex max-w-7xl mx-auto">
        {/* Sidebar - Liste des questions */}
        <div className="w-1/3 bg-white border-r border-gray-200 min-h-screen">
          <div className="p-4">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              {user?.role === 'requester' ? 'Mes questions' : 'Toutes les questions'}
            </h2>
            <div className="space-y-2">
              {questions.length === 0 ? (
                <p className="text-gray-500 text-sm">Aucune question pour le moment.</p>
              ) : (
                questions.map((q) => (
                  <div
                    key={q.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedQuestionId === q.id
                        ? 'bg-blue-50 border-blue-200'
                        : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                    onClick={() => selectQuestion(q.id)}
                  >
                    <h3 className="font-medium text-gray-900 text-sm mb-1 truncate">
                      {q.title}
                    </h3>
                    <p className="text-xs text-gray-600 mb-2 line-clamp-2">
                      {q.content}
                    </p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{q.profiles?.name || 'Utilisateur'}</span>
                      <span>{q.status === 'open' ? 'Ouverte' : q.status === 'answered' ? 'Répondue' : 'Résolue'}</span>
                    </div>
                    {user.role === 'expert' && q.user_has_answered && (
                      <div className="mt-2 text-xs text-green-600 font-medium">
                        ✓ Vous avez répondu
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Contenu principal - Détails de la question sélectionnée */}
        <div className="flex-1 bg-white min-h-screen">
          {selectedQuestion ? (
            <div className="p-6">
              {/* En-tête de la question */}
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  {selectedQuestion.title}
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span>Par {selectedQuestion.profiles?.name || 'Utilisateur'}</span>
                  <span>•</span>
                  <span>{new Date(selectedQuestion.created_at).toLocaleDateString('fr-FR')}</span>
                  <span>•</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    selectedQuestion.status === 'open'
                      ? 'bg-green-100 text-green-800'
                      : selectedQuestion.status === 'answered'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {selectedQuestion.status === 'open' ? 'Ouverte' : selectedQuestion.status === 'answered' ? 'Répondue' : 'Résolue'}
                  </span>
                </div>
              </div>

              {/* Contenu de la question et réponses en style chat */}
              <div className="space-y-6">
                {/* Question initiale */}
                <div className="flex justify-start mb-6">
                  <div className="max-w-[70%] bg-blue-100 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-medium text-blue-800">QUESTION</span>
                      <span className="text-xs text-blue-600">
                        {selectedQuestion.profiles?.name || 'Demandeur'}
                      </span>
                    </div>
                    <div className="text-sm text-gray-800 mb-3">
                      {selectedQuestion.content}
                    </div>
                    {/* Fichiers de la question - à l'intérieur de la boîte */}
                    <FileAttachments
                      files={questionFiles}
                      canDelete={user.role === 'admin' || selectedQuestion.user_id === user.id}
                      compact={true}
                      className=""
                    />
                  </div>
                </div>

                {/* Réponses alternées */}
                {answers.map((answer, index) => (
                  <div key={answer.id} className="space-y-6">
                    {/* Réponse de l'expert */}
                    <div className="flex justify-end">
                      <div className="max-w-[70%] bg-green-100 border border-green-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-medium text-green-800">RÉPONSE</span>
                          <span className="text-xs text-green-600">
                            {answer.profiles?.name || 'Expert'}
                          </span>
                        </div>
                        <div className="text-sm text-gray-800 mb-3">
                          {answer.content}
                        </div>

                        {/* Fichiers de la réponse */}
                        <FileAttachments
                          files={answerFiles[answer.id] || []}
                          canDelete={user.role === 'admin' || answer.expert_id === user.id}
                          compact={true}
                          className="mb-3"
                        />

                        {/* Afficher l'évaluation si elle existe et que l'utilisateur est l'expert */}
                        {user?.role === 'expert' && answer.expert_id === user.id && answer.rating !== null && answer.rating !== undefined && (
                          <div className="mb-2">
                            {answer.rating === 1 && (
                              <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                👍 Évalué comme utile
                              </div>
                            )}
                            {answer.rating === 0 && (
                              <div className="space-y-2">
                                <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                  🤔 Évalué comme neutre
                                </div>
                                <div className="text-xs text-gray-600 italic">
                                  Le demandeur a indiqué que cette réponse est acceptable mais pourrait être améliorée.
                                </div>
                              </div>
                            )}
                            {answer.rating === -1 && (
                              <div className="space-y-2">
                                <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                  👎 Évalué comme non utile
                                </div>
                                <div className="text-xs text-gray-600 italic">
                                  Le demandeur a indiqué que cette réponse n'est pas satisfaisante.
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                        {(() => {
                          // Si la question est résolue, masquer tous les boutons
                          if (selectedQuestion.status === 'resolved') {
                            return (
                              <div className="text-xs text-green-600 self-center font-medium">
                                ✓ Discussion clôturée
                              </div>
                            );
                          }

                          // Déterminer qui peut envoyer le prochain message
                          const lastMessageSender = answer.conversation_messages && answer.conversation_messages.length > 0
                            ? answer.conversation_messages[answer.conversation_messages.length - 1].sender_id
                            : answer.expert_id; // Si pas de messages de suivi, c'est l'expert qui a répondu en dernier

                          const canSendMessage = user?.role === 'requester'
                            ? selectedQuestion.user_id === user.id && lastMessageSender !== user.id
                            : user?.role === 'expert' && lastMessageSender !== user.id;

                          return user?.role === 'requester' && selectedQuestion.user_id === user.id && (
                            <div className="flex gap-2">
                              {/* Afficher le bouton d'évaluation seulement si la réponse n'a pas encore été évaluée */}
                              {answer.rating === null || answer.rating === undefined ? (
                                <Dialog open={showValidateDialog === answer.id} onOpenChange={(open) => {
                                  setShowValidateDialog(open ? answer.id : null);
                                  setValidationRating(null);
                                }}>
                                  <DialogTrigger asChild>
                                    <Button variant="default" size="sm">
                                      Évaluer cette réponse
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="sm:max-w-[500px]">
                                    <DialogHeader>
                                      <DialogTitle>Évaluer la réponse</DialogTitle>
                                      <p className="text-sm text-gray-600">
                                        Comment trouvez-vous cette réponse ?
                                      </p>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                        <p className="text-sm text-blue-800 font-medium mb-1">Réponse :</p>
                                        <p className="text-sm text-blue-700">{answer.content}</p>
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
                                          setShowValidateDialog(null);
                                          setValidationRating(null);
                                        }}>
                                          Annuler
                                        </Button>
                                        <Button
                                          onClick={() => validateAnswerWithRating(answer.id)}
                                          disabled={validationRating === null || submitting}
                                        >
                                          {submitting ? 'Validation...' : 'Valider'}
                                        </Button>
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>
                              ) : (
                                /* Afficher le badge d'évaluation si déjà évaluée */
                                <div className="text-xs text-gray-500 self-center">
                                  {answer.rating === 1 && "👍 Déjà évalué comme utile"}
                                  {answer.rating === 0 && "🤔 Déjà évalué comme neutre"}
                                  {answer.rating === -1 && "👎 Déjà évalué comme non utile"}
                                </div>
                              )}
                              {canSendMessage && (
                                <Dialog open={showContinueDialog === answer.id} onOpenChange={(open) => setShowContinueDialog(open ? answer.id : null)}>
                                  <DialogTrigger asChild>
                                    <Button variant="outline" size="sm">
                                      Continuer la discussion
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="sm:max-w-[600px]">
                                    <DialogHeader>
                                      <DialogTitle>Poser une nouvelle question</DialogTitle>
                                      <p className="text-sm text-gray-600">
                                        Continuez la discussion en posant une nouvelle question ou clarification.
                                      </p>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                        <p className="text-sm text-blue-800 font-medium mb-1">Réponse précédente :</p>
                                        <p className="text-sm text-blue-700">{answer.content}</p>
                                      </div>
                                      <Textarea
                                        placeholder="Posez votre nouvelle question ou clarification..."
                                        value={newAnswer}
                                        onChange={(e) => setNewAnswer(e.target.value)}
                                        rows={4}
                                      />
                                      <FileUpload
                                        onFilesChange={setSelectedContinueFiles}
                                        maxFiles={3}
                                        maxSize={5}
                                      />
                                      <div className="flex gap-2 justify-end">
                                        <Button variant="outline" onClick={() => {
                                          setNewAnswer("");
                                          setSelectedContinueFiles([]);
                                          setShowContinueDialog(null);
                                        }}>
                                          Annuler
                                        </Button>
                                        <Button
                                          onClick={() => continueDiscussion(answer.id)}
                                          disabled={submitting || !newAnswer.trim()}
                                        >
                                          {submitting ? 'Envoi...' : 'Envoyer'}
                                        </Button>
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>
                              )}
                              {!canSendMessage && (
                                <div className="text-xs text-gray-500 self-center">
                                  En attente de réponse de l'autre participant
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Messages de conversation - regroupés par conversation */}
                    {answer.conversation_messages && answer.conversation_messages.length > 0 && (
                      <div className="ml-8 border-l-2 border-gray-200 pl-4 space-y-4">
                        <div className="text-xs text-gray-500 font-medium mb-2">
                          💬 Conversation avec {answer.profiles?.name || 'Expert'}
                        </div>
                        {answer.conversation_messages.map((message, msgIndex) => (
                          <div key={message.id} className={`flex ${message.sender_id === selectedQuestion.user_id ? 'justify-start' : 'justify-end'}`}>
                            <div className={`max-w-[65%] ${message.sender_id === selectedQuestion.user_id ? 'bg-blue-50 border-blue-200' : 'bg-green-50 border-green-200'} border rounded-lg p-3`}>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-xs font-medium ${message.sender_id === selectedQuestion.user_id ? 'text-blue-700' : 'text-green-700'}`}>
                                  {message.sender_id === selectedQuestion.user_id ? 'QUESTION SUIVIE' : 'RÉPONSE SUIVIE'}
                                </span>
                                <span className={`text-xs ${message.sender_id === selectedQuestion.user_id ? 'text-blue-600' : 'text-green-600'}`}>
                                  {message.profiles?.name || (message.sender_id === selectedQuestion.user_id ? 'Demandeur' : 'Expert')}
                                </span>
                              </div>
                              <div className="text-sm text-gray-800 mb-2">
                                {message.content}
                              </div>
                              {/* Fichiers du message */}
                              <FileAttachments
                                files={messageFiles[message.id] || []}
                                canDelete={user.role === 'admin' || message.sender_id === user.id}
                                compact={true}
                                className=""
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Question de suivi (si elle existe dans les messages) - REMOVED */}
                  </div>
                ))}

                {/* Zone de réponse pour les experts - Masquée si question résolue */}
                {selectedQuestion.status !== 'resolved' && (() => {
                  if (answers.length === 0) {
                    // Pas de réponses encore
                    return user?.role === 'expert' && user.verified && (
                      <div className="text-center py-8">
                        <p className="text-gray-500 mb-4">Soyez le premier à répondre à cette question !</p>
                        <Dialog open={showAnswerForm} onOpenChange={setShowAnswerForm}>
                          <DialogTrigger asChild>
                            <Button>Répondre à la question</Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-[600px]">
                            <DialogHeader>
                              <DialogTitle>Répondre à la question</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                <p className="text-sm text-blue-800 font-medium mb-1">Question :</p>
                                <p className="text-sm text-blue-700">{selectedQuestion.content}</p>
                              </div>
                              <Textarea
                                placeholder="Votre réponse d'expert..."
                                value={newAnswer}
                                onChange={(e) => setNewAnswer(e.target.value)}
                                rows={6}
                              />
                              <FileUpload
                                onFilesChange={setSelectedAnswerFiles}
                                maxFiles={3}
                                maxSize={5}
                              />
                              <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={() => {
                                  setShowAnswerForm(false);
                                  setNewAnswer("");
                                  setSelectedAnswerFiles([]);
                                }}>
                                  Annuler
                                </Button>
                                <Button
                                  onClick={submitAnswer}
                                  disabled={submitting || !newAnswer.trim()}
                                >
                                  {submitting ? 'Soumission...' : 'Soumettre la réponse'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    );
                  } else {
                    // Il y a des réponses, vérifier qui peut répondre
                    const lastAnswer = answers[answers.length - 1];
                    const lastMessageSender = lastAnswer.conversation_messages && lastAnswer.conversation_messages.length > 0
                      ? lastAnswer.conversation_messages[lastAnswer.conversation_messages.length - 1].sender_id
                      : lastAnswer.expert_id;

                    const canExpertRespond = user?.role === 'expert' && user.verified && lastMessageSender !== user.id;

                    if (user?.role === 'expert' && user.verified) {
                      if (canExpertRespond) {
                        return (
                          <div className="text-center py-8">
                            <p className="text-gray-500 mb-4">Vous pouvez maintenant répondre à la question de suivi.</p>
                            <Dialog open={showAnswerForm} onOpenChange={setShowAnswerForm}>
                              <DialogTrigger asChild>
                                <Button>Répondre à la question de suivi</Button>
                              </DialogTrigger>
                              <DialogContent className="sm:max-w-[600px]">
                                <DialogHeader>
                                  <DialogTitle>Répondre à la question de suivi</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                                    <p className="text-sm text-blue-800 font-medium mb-1">Question de suivi :</p>
                                    <p className="text-sm text-blue-700">
                                      {lastAnswer.conversation_messages && lastAnswer.conversation_messages.length > 0
                                        ? lastAnswer.conversation_messages[lastAnswer.conversation_messages.length - 1].content
                                        : "Question de suivi"}
                                    </p>
                                  </div>
                                  <Textarea
                                    placeholder="Votre réponse d'expert..."
                                    value={newAnswer}
                                    onChange={(e) => setNewAnswer(e.target.value)}
                                    rows={6}
                                  />
                                  <FileUpload
                                    onFilesChange={setSelectedFollowUpFiles}
                                    maxFiles={3}
                                    maxSize={5}
                                  />
                                  <div className="flex gap-2 justify-end">
                                    <Button variant="outline" onClick={() => {
                                      setShowAnswerForm(false);
                                      setNewAnswer("");
                                      setSelectedFollowUpFiles([]);
                                    }}>
                                      Annuler
                                    </Button>
                                    <Button
                                      onClick={() => submitFollowUpMessage(lastAnswer.id)}
                                      disabled={submitting || !newAnswer.trim()}
                                    >
                                      {submitting ? 'Soumission...' : 'Soumettre la réponse'}
                                    </Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                        );
                      } else {
                        return (
                          <div className="text-center py-8">
                            <div className="p-3 bg-orange-50 border border-orange-200 rounded-md inline-block">
                              <p className="text-sm text-orange-800">
                                En attente de la réponse du demandeur à votre dernière réponse.
                              </p>
                            </div>
                          </div>
                        );
                      }
                    }
                  }
                  return null;
                })()}

                {user?.role === 'expert' && !user.verified && (
                  <div className="text-center py-8">
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-md inline-block">
                      <p className="text-sm text-orange-800">
                        ⚠ Validation admin requise pour répondre aux questions
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center min-h-screen">
              <div className="text-center">
                <h2 className="text-xl font-medium text-gray-900 mb-2">
                  Sélectionnez une question
                </h2>
                <p className="text-gray-600">
                  Cliquez sur une question dans la liste pour voir les détails et réponses.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<div className="p-6">Chargement...</div>}>
      <QuestionsContent />
    </Suspense>
  );
}
