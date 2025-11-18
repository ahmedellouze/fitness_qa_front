"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type UserProfile = {
  id: string;
  name: string;
  role: string;
  avatar_url: string | null;
  verified: boolean;
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);



  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("id, name, role, avatar_url, verified")
      .eq("id", user.id)
      .single();

    if (error) {
      console.error("Erreur chargement profil:", error);
      return;
    }

    setProfile(data);
    setLoading(false);
  }



  if (loading) return <div className="p-6">Chargement...</div>;

  if (!profile) return <div className="p-6">Profil non trouvé</div>;

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>Profil {profile.role}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Nom complet</label>
            <p className="text-sm text-gray-600">{profile.name}</p>
          </div>

          <div>
            <label className="block text-sm font-medium">Rôle</label>
            <p className="text-sm text-gray-600">{profile.role}</p>
          </div>

          <div>
            <label className="block text-sm font-medium">Statut vérification</label>
            <p className={`text-sm ${profile.verified ? 'text-green-600' : 'text-red-600'}`}>
              {profile.verified ? 'Vérifié' : 'En attente de validation par un admin'}
            </p>
            {!profile.verified && profile.role === 'expert' && (
              <p className="text-xs text-gray-500 mt-1">
                Vous ne pouvez pas répondre aux questions tant que votre profil n'est pas validé.
              </p>
            )}
          </div>



          <p className="text-sm text-gray-500">
            Profil en lecture seule pour le moment.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
