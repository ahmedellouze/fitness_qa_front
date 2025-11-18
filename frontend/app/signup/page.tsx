"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FileUpload } from "@/components/ui/file-upload";
import { useToast } from "@/components/ui/toast";
import { emailService } from "@/lib/emailService";
import { User, Mail, Lock, FileText } from "lucide-react";

type Role = "expert" | "demandeur";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("demandeur");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const { addToast, success: showSuccessToast } = useToast();
  const showErrorToast = (title: string, description?: string) => addToast("error", title, description);

  // Après inscription + validation email, on peut disposer d'une session
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange(async () => {
      const { data } = await supabase.auth.getUser();
      setUserId(data.user?.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSignup() {
    // Validation des champs requis
    if (!email || !password || !fullName) {
      showErrorToast("Champs requis manquants", "Veuillez renseigner tous les champs requis.");
      return;
    }

    if (role === "expert" && selectedFiles.length === 0) {
      showErrorToast("Justificatif requis", "Veuillez ajouter un justificatif (image ou PDF).");
      return;
    }

    setLoading(true);
    try {
      // 1) Inscription avec métadonnées (role, full_name)
      const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { role, full_name: fullName },
        },
      });
      if (signUpError) {
        // Check if user already exists (handle different error formats)
        const isUserExists = signUpError.message?.includes("already registered") ||
                            signUpError.message?.includes("already exists") ||
                            signUpError.message?.includes("User already registered") ||
                            (signUpError as any)?.code === "user_already_exists";

        if (isUserExists) {
          showErrorToast("Utilisateur déjà existant", "Un compte avec cette adresse email existe déjà. Veuillez vous connecter ou utiliser une autre adresse email.");
          return;
        }
        throw signUpError;
      }

      // 2) Attendre la session (si email confirmation est désactivée, on a une session immédiate)
      const { data: { user } } = await supabase.auth.getUser();
      const currentUserId = user?.id;

      // 3) Créer le profil utilisateur selon le rôle
      if (currentUserId) {
        const profileData = {
          id: currentUserId,
          name: fullName,
          role: role === "expert" ? "expert" : "requester",
          verified: role !== "expert", // Experts commencent non vérifiés
          avatar_url: null
        };

        const { error: profileError } = await supabase
          .from("profiles")
          .insert(profileData);

        if (profileError) {
          console.error("Erreur création profil:", profileError);
          showErrorToast("Erreur de création", `Erreur création profil: ${profileError.message}`);
          return;
        } else {
          console.log("Profil créé avec succès:", profileData);

          // Send notification email to admins
          try {
            const userRole = role === "expert" ? "Expert" : "Demandeur";

            const emailSubject = `Nouvelle inscription - ${userRole}: ${fullName}`;
            const emailHtml = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Nouvelle inscription sur Fitness Q&A</h2>
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0; color: #2c5aa0;">Détails de l'utilisateur</h3>
                  <p><strong>Nom:</strong> ${fullName}</p>
                  <p><strong>Email:</strong> ${email}</p>
                  <p><strong>Rôle:</strong> ${userRole}</p>
                  <p><strong>Statut:</strong> ${role === "expert" ? "En attente de validation" : "Actif"}</p>
                  <p><strong>Date d'inscription:</strong> ${new Date().toLocaleString('fr-FR')}</p>
                </div>
                ${role === "expert" ?
                  `<div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 4px; margin: 20px 0;">
                    <strong>Action requise:</strong> Cet utilisateur s'est inscrit en tant qu'expert.
                    Veuillez vérifier son justificatif d'expertise dans l'interface d'administration.
                  </div>` : ''
                }
                <div style="text-align: center; margin-top: 30px;">
                  <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin"
                     style="background-color: #2c5aa0; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px;">
                    Accéder à l'administration
                  </a>
                </div>
              </div>
            `;

            // Send email notification to admins (don't wait for it to complete)
            emailService.sendToAdmins(emailSubject, emailHtml)
              .then(success => {
                if (success) {
                  console.log("✅ Notification email sent to admins");
                } else {
                  console.warn("⚠️ Failed to send notification email to admins");
                }
              })
              .catch(error => {
                console.error("❌ Error sending notification email:", error);
              });

          } catch (emailError) {
            console.error("Erreur lors de l'envoi de l'email de notification:", emailError);
            // Don't fail the signup process if email fails
          }
        }
      }

      if (role === "expert") {
        if (selectedFiles.length === 0) {
          showErrorToast("Justificatif manquant", "Veuillez ajouter un justificatif pour les experts.");
          return;
        }

        // Upload réel du justificatif
        const file = selectedFiles[0]; // On prend le premier fichier seulement
        const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const path = `${currentUserId}/${Date.now()}-${cleanFileName}`;

        console.log("Tentative d'upload:", path, "Utilisateur:", currentUserId);

        const { error: upErr } = await supabase.storage
          .from("expert_proofs")
          .upload(path, file, { upsert: true, contentType: file.type || "application/octet-stream" });

        if (upErr) {
          console.error("Erreur upload:", upErr);
          console.error("Détails erreur:", JSON.stringify(upErr, null, 2));
          // Fallback vers simulation si upload échoue
          const simulatedPath = `simulated/${path}`;
          const { error: updateError } = await supabase
            .from("profiles")
            .update({ proof_path: simulatedPath })
            .eq("id", currentUserId);
          console.log("Upload échoué, simulation activée:", simulatedPath);
        } else {
          console.log("Justificatif uploadé avec succès:", path);
          // Mettre à jour le profil avec le vrai chemin
          const { error: updateError } = await supabase
            .from("profiles")
            .update({ proof_path: path })
            .eq("id", currentUserId);

          if (updateError) {
            console.error("Erreur mise à jour proof_path:", updateError);
          } else {
            console.log("Profil mis à jour avec chemin réel");
          }
        }

        showSuccessToast(
          "Compte créé",
          "Votre compte est bien créé. Vous pourrez vous connecter après validation par l'administrateur de l'application."
        );
        // Redirect to login page after a delay to let user read the message
        // COMMENTÉ POUR DÉBOGAGE - Désactiver la redirection automatique
        /*
        setTimeout(() => {
          window.location.href = '/login?from=expert-signup';
        }, 5000);
        */
      } else {
        showSuccessToast(
          "Compte créé",
          "Vérifiez votre email pour confirmer votre compte."
        );
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Erreur inconnue";
      showErrorToast("Erreur d'inscription", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-center px-4 py-12 min-h-[60vh]">
      <div className="w-full max-w-md">
        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">
              Créer un compte
            </CardTitle>
            <p className="text-sm text-gray-600 mt-2">
              Rejoignez la communauté Fitness Q&A
            </p>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="fullName" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Nom complet *
              </Label>
              <Input
                id="fullName"
                type="text"
                placeholder="Votre nom complet"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11"
              />
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email *
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                Mot de passe *
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="Votre mot de passe"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>

            {/* Role Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Type de compte</Label>
              <RadioGroup
                value={role}
                onValueChange={(value: Role) => setRole(value)}
                className="grid grid-cols-1 gap-3"
              >
                <div className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="demandeur" id="demandeur" />
                  <Label htmlFor="demandeur" className="flex-1 cursor-pointer">
                    <div className="font-medium">Demandeur</div>
                    <div className="text-sm text-gray-600">Poser des questions sur le fitness</div>
                  </Label>
                </div>

                <div className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="expert" id="expert" />
                  <Label htmlFor="expert" className="flex-1 cursor-pointer">
                    <div className="font-medium">Expert</div>
                    <div className="text-sm text-gray-600">Répondre aux questions (validation requise)</div>
                  </Label>
                </div>


              </RadioGroup>
            </div>

            {/* Expert Proof Upload */}
            {role === "expert" && (
              <div className="space-y-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <Label className="font-medium text-blue-900">
                    Justificatif d'expertise *
                  </Label>
                </div>
                <p className="text-sm text-blue-700">
                  Téléchargez un document prouvant votre expertise (diplôme, certification, etc.)
                </p>
                <FileUpload
                  onFilesChange={setSelectedFiles}
                  maxFiles={1}
                  maxSize={5}
                  acceptedTypes={['image/*', 'application/pdf']}
                  className="mt-3"
                />
                <p className="text-xs text-blue-600">
                  Formats acceptés: Images, PDF • Maximum 5MB • Validation manuelle par un administrateur
                </p>
              </div>
            )}

            {/* Submit Button */}
            <Button
              onClick={handleSignup}
              disabled={loading}
              className="w-full h-11 text-base font-medium"
            >
              {loading ? "Création du compte..." : "S'inscrire"}
            </Button>

            {/* Links */}
            <div className="text-center space-y-2">
              <p className="text-sm text-gray-600">
                Déjà inscrit ?{" "}
                <a href="/login" className="text-blue-600 hover:text-blue-800 font-medium">
                  Se connecter
                </a>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
