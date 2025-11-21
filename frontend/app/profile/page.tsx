"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import UserMenu from "@/components/UserMenu";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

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
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();



  useEffect(() => {
    loadProfile();
    const edit = searchParams.get('edit');
    setIsEditing(edit === 'true');
  }, [searchParams]);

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
    setEditName(data.name);
    setLoading(false);
  }

  async function saveProfile() {
    if (!profile) return;

    setSaving(true);
    try {
      // Update name if changed
      if (editName !== profile.name) {
        const { error: nameError } = await supabase
          .from("profiles")
          .update({ name: editName })
          .eq("id", profile.id);

        if (nameError) throw nameError;
      }

      // Update password if provided
      if (newPassword) {
        if (newPassword !== confirmPassword) {
          alert("Les mots de passe ne correspondent pas");
          return;
        }

        const { error: passwordError } = await supabase.auth.updateUser({
          password: newPassword
        });

        if (passwordError) throw passwordError;
      }

      // Reload profile to show updated data
      await loadProfile();
      setIsEditing(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      alert("Profil mis à jour avec succès");
    } catch (error) {
      console.error("Erreur mise à jour profil:", error);
      alert("Erreur lors de la mise à jour du profil");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading) return <div className="p-6">Chargement...</div>;

  if (!profile) return <div className="p-6">Profil non trouvé</div>;

  return (
    <div className="min-h-screen bg-white">
      {/* Header avec UserMenu */}
      <header className="border-b border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">Mon Profil</h1>
          </div>
          <div className="flex items-center gap-3">
            <UserMenu userData={profile ? {
              name: profile.name,
              email: '', // On n'a pas l'email dans le profil
              role: profile.role
            } : null} />
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-6">
        <Card>
          <CardHeader>
            <CardTitle>
              {isEditing ? 'Modifier le profil' : `Profil ${profile.role}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
          {isEditing ? (
            <>
              <div>
                <Label htmlFor="name">Nom complet</Label>
                <Input
                  id="name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Votre nom complet"
                />
              </div>

              <div>
                <Label htmlFor="currentPassword">Mot de passe actuel (laisser vide si pas de changement)</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Mot de passe actuel"
                />
              </div>

              <div>
                <Label htmlFor="newPassword">Nouveau mot de passe (optionnel)</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nouveau mot de passe"
                />
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirmer le nouveau mot de passe</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmer le mot de passe"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button onClick={saveProfile} disabled={saving}>
                  {saving ? 'Sauvegarde...' : 'Sauvegarder'}
                </Button>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Annuler
                </Button>
              </div>
            </>
          ) : (
            <>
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

              <div className="flex gap-2 pt-4">
                <Button onClick={() => setIsEditing(true)}>
                  Modifier le profil
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
