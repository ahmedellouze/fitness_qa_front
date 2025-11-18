"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type ExpertRow = {
  id: string;
  name: string;
  verified: boolean;
  proof_path?: string;
  created_at?: string;
};

export default function AdminExpertsPage() {
  const [rows, setRows] = useState<ExpertRow[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    setStatus(null);
    const { data, error } = await supabase
      .from("profiles")
      .select("id,name,verified,proof_path,created_at")
      .eq("role", "expert")
      .order("created_at", { ascending: false });
    if (error) setStatus(`Erreur: ${error.message}`);
    else setRows((data as ExpertRow[]) ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function setExpertStatus(id: string, verified: boolean) {
    setStatus(null);
    const { error } = await supabase
      .from("profiles")
      .update({ verified })
      .eq("id", id);
    if (error) setStatus(`Erreur: ${error.message}`);
    else await load();
  }



  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Validation des experts</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Changez le statut en "approved" pour autoriser l’expert à répondre aux questions.</p>
      {status && <div className="text-sm text-red-600">{status}</div>}
      <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900">
            <tr>
              <th className="p-2">Nom</th>
              <th className="p-2">Justificatif</th>
              <th className="p-2">Statut</th>
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="p-2">{r.name}</td>
                <td className="p-2">
                  {r.proof_path ? (
                    r.proof_path.includes('simulated') ? (
                      <span className="text-orange-600 font-medium">
                        ✓ Justificatif fourni (simulé)
                      </span>
                    ) : (
                      <a
                        href={supabase.storage.from("expert_proofs").getPublicUrl(r.proof_path).data.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 underline hover:text-blue-800"
                      >
                        📄 Télécharger
                      </a>
                    )
                  ) : (
                    <span className="text-red-500">⚠ Aucun justificatif</span>
                  )}
                </td>
                <td className="p-2">{r.verified ? "Vérifié" : "En attente"}</td>
                <td className="p-2 space-x-2">
                  {!r.verified && (
                    <button
                      onClick={() => void setExpertStatus(r.id, true)}
                      className="rounded-md bg-green-600 px-2 py-1 text-white hover:bg-green-700"
                    >
                      Approuver
                    </button>
                  )}
                  {r.verified && (
                    <button
                      onClick={() => void setExpertStatus(r.id, false)}
                      className="rounded-md bg-red-600 px-2 py-1 text-white hover:bg-red-700"
                    >
                      Révoquer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
