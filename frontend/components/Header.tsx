"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRouter, usePathname } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FileUpload } from "@/components/ui/file-upload";
import { useFileUpload } from "@/lib/useFileUpload";
import { LogOut } from "lucide-react";

type User = {
  id: string;
  name: string;
  role: string;
};

export default function Header() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { uploadFiles, uploading } = useFileUpload();

  useEffect(() => {
    checkUser();
  }, []);

  async function checkUser() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();

      if (!authUser) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, role")
        .eq("id", authUser.id)
        .single();

      if (!error && data) {
        setUser(data);
      }
    } catch (err) {
      console.error('Header: Error in checkUser:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  async function createQuestion() {
    if (!user || !newTitle.trim() || !newContent.trim()) return;
    setSubmitting(true);

    try {
      // Créer la question d'abord
      const { data: questionData, error: questionError } = await supabase
        .from("questions")
        .insert({
          user_id: user.id,
          title: newTitle.trim(),
          content: newContent.trim(),
        })
        .select()
        .single();

      if (questionError) {
        console.error("Erreur création question:", questionError);
        throw new Error("Erreur lors de la création de la question");
      }

      // Upload des fichiers si il y en a
      if (selectedFiles.length > 0 && questionData) {
        try {
          await uploadFiles(selectedFiles, questionData.id);
        } catch (uploadError) {
          console.error("Erreur upload fichiers:", uploadError);
          // Ne pas échouer la création de question si l'upload échoue
          alert("Question créée mais erreur lors de l'upload des fichiers");
        }
      }

      // Réinitialiser le formulaire
      setNewTitle("");
      setNewContent("");
      setSelectedFiles([]);
      setShowForm(false);

      // Rafraîchir la page pour afficher la nouvelle question
      window.location.reload();
    } catch (error) {
      console.error("Erreur création question:", error);
      alert("Erreur lors de la création de la question");
    } finally {
      setSubmitting(false);
    }
  }

  // Ne pas afficher le header sur les pages login, auth, coach, trainee et profile
  if (pathname === '/login' || pathname === '/auth' || pathname === '/coach' || pathname === '/trainee' || pathname === '/profile') {
    return null;
  }

  // Obtenir les initiales du nom
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo/Title */}
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-gray-900">Fitness Q&A</h1>
        </div>

        {/* Actions et User Profile */}
        <div className="flex items-center space-x-4">
          {/* Bouton "Poser une question" pour les demandeurs connectés sur la page questions */}
          {pathname === '/questions' && user && user.role === 'requester' && (
            <Dialog open={showForm} onOpenChange={setShowForm}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white font-medium px-4 py-2 shadow-md hover:shadow-lg transition-all duration-200">
                  Poser une question
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Nouvelle question</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Titre de la question"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                  <Textarea
                    placeholder="Détails de votre question..."
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    rows={4}
                  />

                  {/* Upload de fichiers */}
                  <FileUpload
                    onFilesChange={setSelectedFiles}
                    maxFiles={5}
                    maxSize={10}
                  />

                  <div className="flex gap-3 justify-end">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowForm(false);
                        setNewTitle("");
                        setNewContent("");
                        setSelectedFiles([]);
                      }}
                      className="border-gray-300 hover:bg-gray-50 hover:border-gray-400 font-medium px-4 py-2 shadow-sm hover:shadow-md transition-all duration-200"
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={createQuestion}
                      disabled={submitting || uploading || !newTitle.trim() || !newContent.trim()}
                      className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white font-medium px-4 py-2 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting || uploading ? 'Publication...' : 'Publier'}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {/* Contenu selon l'état de connexion */}
          {user ? (
            /* Utilisateur connecté */
            <>
              <div className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src="" alt={user.name} />
                  <AvatarFallback className="bg-blue-100 text-blue-600 text-sm font-medium">
                    {getInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden md:block">
                  <p className="text-sm font-medium text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500 capitalize">{user.role}</p>
                </div>
              </div>

              <Button
                onClick={handleLogout}
                variant="outline"
                size="sm"
                className="border-gray-300 hover:bg-gray-50 hover:border-gray-400 font-medium px-4 py-2 shadow-sm hover:shadow-md transition-all duration-200"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Déconnexion
              </Button>
            </>
          ) : (
            /* Utilisateur non connecté */
            <div className="flex items-center space-x-3">
              <Button
                onClick={() => router.push('/login')}
                variant="outline"
                size="sm"
                className="border-gray-300 hover:bg-gray-50 hover:border-gray-400 font-medium px-4 py-2 shadow-sm hover:shadow-md transition-all duration-200"
              >
                Connexion
              </Button>
              <Button
                onClick={() => router.push('/signup')}
                size="sm"
                className="bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 text-white font-medium px-4 py-2 shadow-md hover:shadow-lg transition-all duration-200"
              >
                Inscription
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
