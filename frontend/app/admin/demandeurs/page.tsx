"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Eye, MessageSquare, Calendar, Mail } from "lucide-react";

type DemandeurRow = {
  id: string;
  name: string;
  verified: boolean;
  created_at: string;
  email?: string;
  questionsCount?: number;
};

export default function AdminDemandeursPage() {
  const [demandeurs, setDemandeurs] = useState<DemandeurRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [selectedDemandeur, setSelectedDemandeur] = useState<DemandeurRow | null>(null);
  const [demandeurStats, setDemandeurStats] = useState({
    totalQuestions: 0,
    totalAnswers: 0,
    activeConversations: 0,
  });

  async function loadDemandeurs() {
    setLoading(true);
    setStatus(null);

    try {
      // Charger les demandeurs
      const { data: demandeursData, error: demandeursError } = await supabase
        .from("profiles")
        .select("id, name, verified, created_at")
        .eq("role", "requester")
        .order("created_at", { ascending: false });

      if (demandeursError) {
        setStatus(`Erreur: ${demandeursError.message}`);
        setDemandeurs([]);
        setLoading(false);
        return;
      }

      // Pour chaque demandeur, compter ses questions
      const demandeursWithQuestions = await Promise.all(
        (demandeursData || []).map(async (demandeur) => {
          const { count } = await supabase
            .from("questions")
            .select("id", { count: "exact", head: true })
            .eq("user_id", demandeur.id);

          return {
            ...demandeur,
            questionsCount: count || 0,
          };
        })
      );

      setDemandeurs(demandeursWithQuestions);

      // Charger les statistiques globales
      const [questionsResult, answersResult, conversationsResult] = await Promise.all([
        supabase.from("questions").select("id", { count: "exact" }),
        supabase.from("answers").select("id", { count: "exact" }),
        supabase.from("conversations").select("id", { count: "exact" }).eq("status", "ACTIVE")
      ]);

      setDemandeurStats({
        totalQuestions: questionsResult.count || 0,
        totalAnswers: answersResult.count || 0,
        activeConversations: conversationsResult.count || 0,
      });

    } catch (error) {
      console.error("Erreur chargement demandeurs:", error);
      setStatus("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDemandeurs();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement des demandeurs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Demandeurs</h1>
          <p className="mt-2 text-gray-600">
            Gérez les utilisateurs demandeurs et consultez leurs activités sur la plateforme
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Demandeurs</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{demandeurs.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Questions Posées</CardTitle>
              <MessageSquare className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{demandeurStats.totalQuestions}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Conversations Actives</CardTitle>
              <MessageSquare className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{demandeurStats.activeConversations}</div>
            </CardContent>
          </Card>
        </div>

        {/* Status Message */}
        {status && (
          <div className={`mb-6 p-4 rounded-lg ${
            status.includes('succès') ? 'bg-green-50 text-green-800 border border-green-200' :
            'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {status}
          </div>
        )}

        {/* Demandeurs List */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-gray-900">Liste des Demandeurs</h2>

          {demandeurs.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">Aucun demandeur trouvé</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {demandeurs.map((demandeur) => (
                <DemandeurCard
                  key={demandeur.id}
                  demandeur={demandeur}
                  onViewDetails={() => setSelectedDemandeur(demandeur)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Demandeur Details Modal */}
        <Dialog open={selectedDemandeur !== null} onOpenChange={() => setSelectedDemandeur(null)}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Détails du demandeur</DialogTitle>
            </DialogHeader>
            {selectedDemandeur && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                    <span className="text-lg font-medium text-green-600">
                      {selectedDemandeur.name?.charAt(0)?.toUpperCase() || "D"}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{selectedDemandeur.name}</h3>
                    <p className="text-sm text-gray-500">
                      Inscrit le {new Date(selectedDemandeur.created_at).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    Demandeur
                  </Badge>
                  <Badge variant={selectedDemandeur.verified ? "default" : "secondary"}>
                    {selectedDemandeur.verified ? "Vérifié" : "En attente"}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4" />
                    <span>Membre depuis: {new Date(selectedDemandeur.created_at).toLocaleDateString('fr-FR')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <MessageSquare className="h-4 w-4" />
                    <span>{selectedDemandeur.questionsCount || 0} question{(selectedDemandeur.questionsCount || 0) !== 1 ? 's' : ''} posée{(selectedDemandeur.questionsCount || 0) !== 1 ? 's' : ''}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200">
                  <p className="text-sm text-gray-500">
                    Cet utilisateur peut poser des questions et interagir avec les coaches certifiés.
                  </p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// Composant pour afficher une carte demandeur
function DemandeurCard({
  demandeur,
  onViewDetails
}: {
  demandeur: DemandeurRow;
  onViewDetails: () => void;
}) {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <span className="text-sm font-medium text-green-600">
                {demandeur.name?.charAt(0)?.toUpperCase() || "D"}
              </span>
            </div>
            <div>
              <CardTitle className="text-lg">{demandeur.name}</CardTitle>
              <p className="text-sm text-gray-500">
                {new Date(demandeur.created_at).toLocaleDateString('fr-FR')}
              </p>
            </div>
          </div>
          <Badge variant="outline">
            Demandeur
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          {/* Status */}
          <div className="flex items-center gap-2 text-sm">
            {demandeur.verified ? (
              <div className="flex items-center gap-2 text-green-600">
                <div className="w-2 h-2 rounded-full bg-green-600"></div>
                <span>Compte vérifié</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-yellow-600">
                <div className="w-2 h-2 rounded-full bg-yellow-600"></div>
                <span>En attente de vérification</span>
              </div>
            )}
          </div>

          {/* Questions Count */}
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <MessageSquare className="h-4 w-4" />
            <span>{demandeur.questionsCount || 0} question{demandeur.questionsCount !== 1 ? 's' : ''} posée{demandeur.questionsCount !== 1 ? 's' : ''}</span>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onViewDetails}
              className="flex-1"
            >
              <Eye className="h-4 w-4 mr-2" />
              Détails
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}