"use client";

import type React from "react";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import Link from "next/link";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast } = useToast();
  const showErrorToast = (title: string, description?: string) => addToast("error", title, description);
  const showSuccessToast = (title: string, description?: string) => addToast("success", title, description);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if user was redirected from expert signup
  useEffect(() => {
    if (searchParams.get('from') === 'expert-signup') {
      showSuccessToast(
        "Compte expert créé",
        "Votre compte est bien créé. Vous pourrez vous connecter après validation par l'administrateur de l'application."
      );
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Veuillez saisir votre email et mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        // Handle specific error cases
        if (error.message?.includes("Invalid login credentials") || (error as any)?.code === "invalid_credentials") {
          setError("L'email ou le mot de passe est incorrect. Veuillez vérifier vos informations.");
        } else {
          setError(error.message);
        }
        return;
      }

      // Vérifier si le compte est vérifié et récupérer le rôle
      if (data.user) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("verified, role")
          .eq("id", data.user.id)
          .single();

        if (profileError) {
          console.error("Erreur récupération profil:", profileError);
          setError("Erreur lors de la vérification du compte. Veuillez réessayer.");
          return;
        }

        if (!profile.verified) {
          setError("Votre compte n'est pas encore vérifié. Veuillez contacter l'administrateur pour la validation.");
          // Sign out the user since they're not verified
          await supabase.auth.signOut();
          return;
        }

        // Redirection basée sur le rôle
        showSuccessToast("Connexion réussie", "Bienvenue !");

        if (profile.role === "admin") {
          router.push('/dashboard');
        } else if (profile.role === "expert") {
          router.push('/coach');
        } else {
          // role === "requester" (demandeur)
          router.push('/trainee');
        }
        return;
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Erreur inconnue";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-green-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">Bienvenue</CardTitle>
          <CardDescription className="text-center">Connectez-vous à votre compte Fitness Q&A</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Connexion..." : "Se connecter"}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            {"Vous n'avez pas de compte ? "}
            <Link href="/signup" className="text-blue-600 hover:underline font-medium">
              S'inscrire
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-green-50 p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement...</p>
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
