"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CheckCircle, XCircle, FileText, Eye, UserCheck, Clock } from "lucide-react";

type ExpertRow = {
  id: string;
  name: string;
  verified: boolean;
  proof_path?: string;
  created_at?: string;
};

export default function AdminExpertsPage() {
  const [experts, setExperts] = useState<ExpertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [selectedExpert, setSelectedExpert] = useState<ExpertRow | null>(null);

  async function loadExperts() {
    setLoading(true);
    setStatus(null);
    const { data, error } = await supabase
      .from("profiles")
      .select("id,name,verified,proof_path,created_at")
      .eq("role", "expert")
      .order("created_at", { ascending: false });

    if (error) {
      setStatus(`Erreur: ${error.message}`);
      setExperts([]);
    } else {
      setExperts((data as ExpertRow[]) ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadExperts();
  }, []);

  async function setExpertStatus(id: string, verified: boolean) {
    setStatus(null);
    const { error } = await supabase
      .from("profiles")
      .update({ verified })
      .eq("id", id);

    if (error) {
      setStatus(`Erreur: ${error.message}`);
    } else {
      await loadExperts();
      setStatus(verified ? "Expert approuvé avec succès" : "Expert révoqué");
      setTimeout(() => setStatus(null), 3000);
    }
  }

  const verifiedExperts = experts.filter(e => e.verified);
  const pendingExperts = experts.filter(e => !e.verified);



  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement des experts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Experts</h1>
          <p className="mt-2 text-gray-600">
            Validez les demandes d'experts et gérez les certifications de la plateforme
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Experts Totaux</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{experts.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Experts Vérifiés</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{verifiedExperts.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">En Attente</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{pendingExperts.length}</div>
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

        {/* Experts List */}
        <div className="space-y-6">
          {/* Pending Experts */}
          {pendingExperts.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Clock className="h-5 w-5 text-yellow-600" />
                Experts en Attente ({pendingExperts.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {pendingExperts.map((expert) => (
                  <ExpertCard
                    key={expert.id}
                    expert={expert}
                    onApprove={() => setExpertStatus(expert.id, true)}
                    onViewDetails={() => setSelectedExpert(expert)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Verified Experts */}
          {verifiedExperts.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Experts Vérifiés ({verifiedExperts.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {verifiedExperts.map((expert) => (
                  <ExpertCard
                    key={expert.id}
                    expert={expert}
                    onRevoke={() => setExpertStatus(expert.id, false)}
                    onViewDetails={() => setSelectedExpert(expert)}
                  />
                ))}
              </div>
            </div>
          )}

          {experts.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <UserCheck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">Aucun expert trouvé</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Expert Details Modal */}
        <Dialog open={selectedExpert !== null} onOpenChange={() => setSelectedExpert(null)}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Détails de l'expert</DialogTitle>
            </DialogHeader>
            {selectedExpert && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                    <span className="text-lg font-medium text-blue-600">
                      {selectedExpert.name?.charAt(0)?.toUpperCase() || "E"}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{selectedExpert.name}</h3>
                    <p className="text-sm text-gray-500">
                      Inscrit le {new Date(selectedExpert.created_at || '').toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={selectedExpert.verified ? "default" : "secondary"}>
                    {selectedExpert.verified ? "Vérifié" : "En attente"}
                  </Badge>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Justificatif</h4>
                  {selectedExpert.proof_path ? (
                    selectedExpert.proof_path.includes('simulated') ? (
                      <div className="flex items-center gap-2 text-orange-600">
                        <FileText className="h-4 w-4" />
                        <span>Justificatif fourni (simulé)</span>
                      </div>
                    ) : (
                      <a
                        href={supabase.storage.from("expert_proofs").getPublicUrl(selectedExpert.proof_path).data.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800"
                      >
                        <FileText className="h-4 w-4" />
                        Télécharger le justificatif
                      </a>
                    )
                  ) : (
                    <div className="flex items-center gap-2 text-red-600">
                      <XCircle className="h-4 w-4" />
                      <span>Aucun justificatif fourni</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// Composant pour afficher une carte expert
function ExpertCard({
  expert,
  onApprove,
  onRevoke,
  onViewDetails
}: {
  expert: ExpertRow;
  onApprove?: () => void;
  onRevoke?: () => void;
  onViewDetails: () => void;
}) {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <span className="text-sm font-medium text-blue-600">
                {expert.name?.charAt(0)?.toUpperCase() || "E"}
              </span>
            </div>
            <div>
              <CardTitle className="text-lg">{expert.name}</CardTitle>
              <p className="text-sm text-gray-500">
                {new Date(expert.created_at || '').toLocaleDateString('fr-FR')}
              </p>
            </div>
          </div>
          <Badge variant={expert.verified ? "default" : "secondary"}>
            {expert.verified ? "Vérifié" : "En attente"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          {/* Proof Status */}
          <div className="flex items-center gap-2 text-sm">
            {expert.proof_path ? (
              expert.proof_path.includes('simulated') ? (
                <div className="flex items-center gap-2 text-orange-600">
                  <FileText className="h-4 w-4" />
                  <span>Justificatif (simulé)</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-green-600">
                  <FileText className="h-4 w-4" />
                  <span>Justificatif fourni</span>
                </div>
              )
            ) : (
              <div className="flex items-center gap-2 text-red-600">
                <XCircle className="h-4 w-4" />
                <span>Pas de justificatif</span>
              </div>
            )}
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

            {!expert.verified ? (
              <Button
                size="sm"
                onClick={onApprove}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Approuver
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="sm"
                onClick={onRevoke}
                className="flex-1"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Révoquer
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
