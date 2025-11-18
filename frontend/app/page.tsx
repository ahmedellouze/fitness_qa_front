"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MessageSquare, Users, Award, ArrowRight } from "lucide-react"

export default function HomePage() {
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    checkUserAndRedirect()
  }, [])

  async function checkUserAndRedirect() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()

      if (!authUser) {
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role, verified")
        .eq("id", authUser.id)
        .single()

      if (error || !data) {
        setLoading(false)
        return
      }

      if (!data.verified) {
        setLoading(false)
        return
      }

      // Redirect based on role
      if (data.role === 'admin') {
        router.push('/dashboard')
      } else if (data.role === 'expert') {
        router.push('/coach')
      } else if (data.role === 'requester') {
        router.push('/trainee')
      } else {
        setLoading(false)
      }
    } catch (error) {
      console.error('Erreur vérification utilisateur:', error)
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement...</p>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center space-y-8">
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 text-balance">Obtenez des Conseils Fitness Experts</h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto text-balance">
              Connectez-vous avec des coachs fitness certifiés et obtenez des réponses personnalisées à vos questions d'entraînement
            </p>
            <div className="flex items-center justify-center gap-4">
              <Link href="/signup">
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700">
                  Commencer
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline">
                  Se Connecter
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">Comment Ça Marche</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <Card>
            <CardHeader>
              <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <MessageSquare className="h-6 w-6 text-blue-600" />
              </div>
              <CardTitle>Posez des Questions</CardTitle>
              <CardDescription>
                Soumettez vos questions fitness et obtenez des réponses détaillées de coachs certifiés
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle>Chattez avec les Coachs</CardTitle>
              <CardDescription>
                Ayez des conversations en temps réel avec votre coach assigné pour des conseils personnalisés
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Award className="h-6 w-6 text-purple-600" />
              </div>
              <CardTitle>Experts Certifiés</CardTitle>
              <CardDescription>Tous nos coachs sont des professionnels certifiés avec des années d'expérience</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <h2 className="text-3xl font-bold mb-4">Prêt à Commencer Votre Parcours Fitness ?</h2>
          <p className="text-xl mb-8 text-blue-100">Rejoignez des milliers d'entraîneurs bénéficiant de conseils fitness experts</p>
          <Link href="/signup">
            <Button size="lg" variant="secondary">
              S'Inscrire Maintenant
            </Button>
          </Link>
        </div>
      </div>


    </div>
  )
}
