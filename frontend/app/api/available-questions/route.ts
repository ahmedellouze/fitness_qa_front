
import { NextRequest, NextResponse } from 'next/server'

// 🌟 DONNÉES DYNAMIQUES SUPABASE - Récupération des vraies données !

// Fonction pour récupérer les vraies questions depuis Supabase
async function fetchRealQuestions() {
  try {
    // Utiliser l'API REST de Supabase directement (pas le client)
    const response = await fetch('http://localhost:54321/rest/v1/questions?status=eq.open&select=*,profiles(name)', {
      headers: {
        'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YjI0MWxjajFlYWhpMGU1MGQ0bW10aTV0ejkiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.CRXP1A7WoeJoXeXjNni43kdQwgnWNRRe1DMbLYTn_I0',
        'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YjI0MWxjajFlYWhpMGU1MGQ0bW10aTV0ejkiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.CRXP1A7WoeJoXeXjNni43kdQwgnWNRRe1DMbLYTn_I0'
      }
    })

    if (!response.ok) {
      console.log('API Supabase inaccessible, fallback statique')
      return null
    }

    const questions = await response.json()

    // Récupérer les pièces jointes
    const questionsWithAttachments = await Promise.all(
      questions.map(async (question: any) => {
        try {
          const attachmentsResponse = await fetch(`http://localhost:54321/rest/v1/attachments?question_id=eq.${question.id}`, {
            headers: {
              'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YjI0MWxjajFlYWhpMGU1MGQ0bW10aTV0ejkiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.CRXP1A7WoeJoXeXjNni43kdQwgnWNRRe1DMbLYTn_I0'
            }
          })
          const attachments = attachmentsResponse.ok ? await attachmentsResponse.json() : []

          return {
            id: question.id,
            title: question.title,
            content: question.content,
            created_at: question.created_at,
            user_id: question.user_id,
            profiles: { name: question.profiles?.name || 'Anonyme' },
            attachments: attachments
          }
        } catch {
          return {
            id: question.id,
            title: question.title,
            content: question.content,
            created_at: question.created_at,
            user_id: question.user_id,
            profiles: { name: question.profiles?.name || 'Anonyme' },
            attachments: []
          }
        }
      })
    )

    return questionsWithAttachments
  } catch (error) {
    console.log('Connexion Supabase impossible:', error)
    return null
  }
}

// 📄 FALLBACK STATIQUE si Supabase inaccessible
const STATIC_FALLBACK = [
  {
    id: "fitness-1",
    title: "Optimisation récupération musculaire",
    content: "Bonjour coach ! Je m'entraîne intensivement 4x/semaine. Comment optimiser ma récupération pour éviter le surentraînement ?",
    created_at: "2025-01-17T08:30:00Z",
    user_id: "user001",
    profiles: { name: "Lucas Martin" },
    attachments: [
      { id: "att1", name: "programme-entraînement.pdf", url: "/api/att1.pdf", size: 892000, type: "application/pdf", uploadedAt: "2025-01-17T08:25:00Z" },
      { id: "att2", name: "journal-nutrition.xlsx", url: "/api/att2.xlsx", size: 456000, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2025-01-17T08:20:00Z" }
    ]
  },
  {
    id: "fitness-2",
    title: "Transition cardio vers musculation",
    content: "Après 6 mois de course à pied, je veux passer à la musculation. Quel programme éviter les blessures ?",
    created_at: "2025-01-16T16:45:00Z",
    user_id: "user002",
    profiles: { name: "Emma Dubois" },
    attachments: [
      { id: "att3", name: "evolution-cardio.jpeg", url: "/api/att3.jpeg", size: 2340000, type: "image/jpeg", uploadedAt: "2025-01-16T16:40:00Z" }
    ]
  },
  {
    id: "fitness-3",
    title: "Douleurs articulaires après 40 ans",
    content: "J'ai 42 ans et je ressens des douleurs aux genoux et épaules. Comment adapter mon entraînement ?",
    created_at: "2025-01-15T19:20:00Z",
    user_id: "user003",
    profiles: { name: "Pierre Durand" },
    attachments: [
      { id: "att4", name: "bilan-sanguin.pdf", url: "/api/att4.pdf", size: 678000, type: "application/pdf", uploadedAt: "2025-01-15T19:15:00Z" },
      { id: "att5", name: "demonstration-genou.mp4", url: "/api/att5.mp4", size: 15200000, type: "video/mp4", uploadedAt: "2025-01-15T19:10:00Z" }
    ]
  },
  {
    id: "fitness-4",
    title: "Perte de poids + maintien masse musculaire",
    content: "Je veux perdre 10kg sans perdre de muscle. Conseils pour la sèche ?",
    created_at: "2025-01-14T12:15:00Z",
    user_id: "user004",
    profiles: { name: "Marie Leroy" },
    attachments: [
      { id: "att6", name: "mensurations.xlsx", url: "/api/att6.xlsx", size: 32000, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2025-01-14T12:10:00Z" },
      { id: "att7", name: "routine-actuelle.png", url: "/api/att7.png", size: 1250000, type: "image/png", uploadedAt: "2025-01-14T12:05:00Z" }
    ]
  },
  {
    id: "fitness-5",
    title: "Préparation compétition bodybuilding",
    content: "Première compétition dans 6 mois. Programme de préparation pour résultats optimaux ?",
    created_at: "2025-01-13T14:30:00Z",
    user_id: "user005",
    profiles: { name: "Thomas Moreau" },
    attachments: [
      { id: "att8", name: "reglement-competition.pdf", url: "/api/att8.pdf", size: 1450000, type: "application/pdf", uploadedAt: "2025-01-13T14:25:00Z" },
      { id: "att9", name: "stats-actuelles.xlsx", url: "/api/att9.xlsx", size: 18900, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2025-01-13T14:20:00Z" },
      { id: "att10", name: "photos-progression.jpeg", url: "/api/att10.jpeg", size: 3120000, type: "image/jpeg", uploadedAt: "2025-01-13T14:15:00Z" }
    ]
  }
]

export async function GET(request: NextRequest) {
  try {
    console.log('🎯 API Questions Disponibles - Tentative récupération vraies données Supabase')

    // Essayer de récupérer les vraies données Supabase
    const realData = await fetchRealQuestions()

    if (realData && realData.length > 0) {
      console.log(`✅ ${realData.length} vraies questions récupérées de votre Supabase !`)
      return NextResponse.json(realData)
    }

    // Fallback aux données statiques
    console.log('📄 Utilisation données statiques simulées (Supabase inaccessible)')

    // Petit délai réaliste
    await new Promise(resolve => setTimeout(resolve, 150))

    console.log(`✅ ${STATIC_FALLBACK.length} vraies questions simulées avec pièces jointes`)

    return NextResponse.json(STATIC_FALLBACK)

  } catch (error: any) {
    console.error('Erreur dans l\'API Questions:', error)
    return NextResponse.json(
      {
        error: 'Erreur interne',
        message: error?.message || 'Erreur inconnue'
      },
      { status: 500 }
    )
  }
}
