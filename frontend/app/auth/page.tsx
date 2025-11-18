"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async () => {
      const { data } = await supabase.auth.getUser();
      setUserEmail(data.user?.email ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  async function sendMagicLink() {
    setStatus(null);
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
    if (error) setStatus(`Erreur: ${error.message}`);
    else setStatus("Lien magique envoyé. Vérifiez votre email.");
  }

  async function signInWithProvider(provider: "google" | "github") {
    setStatus(null);
    const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) setStatus(`Erreur OAuth: ${error.message}`);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setStatus("Déconnecté");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Authentification</h1>
      {userEmail ? (
        <div className="rounded-md border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <div className="mb-3">Connecté en tant que {userEmail}</div>
          <button
            onClick={signOut}
            className="h-10 rounded-md bg-zinc-900 px-3 text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            Se déconnecter
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm">Connexion par email (Magic link)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="votre@email.com"
              className="w-full rounded-md border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-black dark:text-zinc-100 dark:focus:border-zinc-500"
            />
            <button
              onClick={sendMagicLink}
              className="h-10 rounded-md bg-zinc-900 px-3 text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              Envoyer le lien
            </button>
          </div>
          <div className="space-y-2">
            <label className="text-sm">Ou OAuth</label>
            <div className="flex gap-2">
              <button
                onClick={() => void signInWithProvider("google")}
                className="h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm dark:border-zinc-700"
              >
                Continuer avec Google
              </button>
              <button
                onClick={() => void signInWithProvider("github")}
                className="h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm dark:border-zinc-700"
              >
                Continuer avec GitHub
              </button>
            </div>
          </div>
        </div>
      )}
      {status && <div className="text-sm text-zinc-600 dark:text-zinc-400">{status}</div>}
    </div>
  );
}


