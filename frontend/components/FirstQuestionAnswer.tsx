// Composant pour afficher la première question et sa première réponse
// Utilisé dans les conversations (menu Discussion) sur les pages trainee et coach

"use client"

import { FileAttachments } from "@/components/FileAttachments"
import { UploadedFile } from "@/lib/useFileUpload"

interface Question {
  id: string
  title: string
  content: string
  created_at: string
  user_id: string
  profiles?: {
    name?: string
  }
}

interface Answer {
  id: string
  content: string
  created_at: string
  expert_id: string
  profiles?: {
    name?: string
  }
}

interface FirstQuestionAnswerProps {
  // La question originale de la conversation
  question: Question

  // La première réponse du coach (toujours présente dans les discussions)
  answer: Answer

  // Fichiers joints à la question
  questionFiles: UploadedFile[]

  // Fichiers joints à la réponse
  answerFiles: UploadedFile[]

  // Informations de l'utilisateur connecté
  currentUserName: string

  // Si affiché sur la page coach ou trainee
  isCoachPage?: boolean

  // Pour maintenir la compatibilité avec les autres utilisations
  newMessageIds?: Set<string>
}

export function FirstQuestionAnswer({
  question,
  answer,
  questionFiles = [],
  answerFiles = [],
  currentUserName,
  isCoachPage = false
}: FirstQuestionAnswerProps) {

  return (
    <div className="space-y-4">
      {/* Titre de la section */}
      <h4 className="font-semibold text-gray-900 text-sm">Conversation initiale</h4>

      {/* Question originale */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <div className="flex items-start gap-3">
          {/* Avatar du demandeur */}
          <div className="w-10 h-10 rounded-full bg-green-600 flex items-center justify-center text-white font-bold flex-shrink-0 border-2 border-green-400 shadow-md">
            {currentUserName?.charAt(0) || 'V'}
          </div>

          <div className="flex-1 min-w-0">
            {/* Nom du demandeur */}
            <div className="flex items-center gap-2 mb-2">
              <span className="font-semibold text-gray-900">{currentUserName}</span>
              <span className="text-xs text-gray-500">Demandeur</span>
            </div>

            {/* Titre et contenu de la question */}
            <h3 className="font-semibold text-gray-900 mb-2">{question.title}</h3>
            <p className="text-gray-700 leading-relaxed">{question.content}</p>

            {/* Pièces jointes de la question */}
            {questionFiles.length > 0 && (
              <div className="mt-3">
                <FileAttachments
                  files={questionFiles}
                  canDelete={false}
                  compact={true}
                  className="border-t border-gray-100 pt-3 mt-3"
                />
              </div>
            )}

            {/* Date de la question */}
            <p className="text-xs text-gray-500 font-medium mt-3">
              {new Date(question.created_at).toLocaleString('fr-FR', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Réponse du coach */}
      <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
        <div className="flex items-start gap-3">
          {/* Avatar du coach */}
          <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold flex-shrink-0 border-2 border-blue-400 shadow-md">
            {answer.profiles?.name?.charAt(0) || 'C'}
          </div>

          <div className="flex-1 min-w-0">
            {/* Nom du coach */}
            <div className="flex items-center gap-2 mb-2">
              <span className="font-semibold text-blue-900">{answer.profiles?.name || 'Coach'}</span>
              <span className="text-xs text-blue-700">Coach Certifié</span>
            </div>

            {/* Contenu de la réponse */}
            <p className="text-gray-800 leading-relaxed">{answer.content}</p>

            {/* Pièces jointes de la réponse */}
            {answerFiles.length > 0 && (
              <div className="mt-3">
                <FileAttachments
                  files={answerFiles}
                  canDelete={false}
                  compact={true}
                  className="border-t border-blue-200 pt-3 mt-3"
                />
              </div>
            )}

            {/* Date de la réponse */}
            <p className="text-xs text-blue-700 font-medium mt-3">
              {new Date(answer.created_at).toLocaleString('fr-FR', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Séparateur pour les messages suivants */}
      <div className="relative py-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200"></div>
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="px-3 py-1 bg-gray-50 text-gray-500 rounded-full border border-gray-200">
            Messages de suivi
          </span>
        </div>
      </div>
    </div>
  )
}

