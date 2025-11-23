"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, File, Image, FileText, Trash2, Paperclip } from "lucide-react";
import { UploadedFile, useFileUpload } from "@/lib/useFileUpload";
import { supabase } from "@/lib/supabaseClient";

interface FileAttachmentsProps {
  files: UploadedFile[];
  onDelete?: (fileId: string) => void;
  canDelete?: boolean;
  className?: string;
  compact?: boolean; // Mode compact pour intégration dans les messages
}

export function FileAttachments({
  files,
  onDelete,
  canDelete = false,
  className = "",
  compact = false
}: FileAttachmentsProps) {
  const { deleteFile } = useFileUpload();
  const [deleting, setDeleting] = useState<string | null>(null);

  const getFileIcon = (file: UploadedFile) => {
    if (file.type.startsWith('image/')) {
      return <Image className="h-3 w-3" />;
    }
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      return <FileText className="h-3 w-3" />;
    }
    return <File className="h-3 w-3" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownload = async (file: UploadedFile) => {
    try {
      // Utiliser l'API Supabase Storage pour obtenir une URL signée
      const { data, error } = await supabase.storage
        .from('attachments')
        .download(file.path);

      if (error) {
        console.error('Erreur téléchargement:', error);
        alert('Erreur lors du téléchargement du fichier');
        return;
      }

      // Créer un blob URL et déclencher le téléchargement
      const blob = new Blob([data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Erreur téléchargement:', error);
      alert('Erreur lors du téléchargement du fichier');
    }
  };

  const handleDelete = async (file: UploadedFile) => {
    if (!onDelete) return;

    if (!confirm(`Êtes-vous sûr de vouloir supprimer "${file.name}" ?`)) {
      return;
    }

    setDeleting(file.id);
    try {
      await deleteFile(file.id, file.path);
      onDelete(file.id);
    } catch (error) {
      console.error('Erreur suppression:', error);
      alert('Erreur lors de la suppression du fichier');
    } finally {
      setDeleting(null);
    }
  };

  if (files.length === 0) {
    return null;
  }

  // Mode compact pour intégration dans les messages (toujours utilisé si compact=true)
  if (compact) {
    return (
      <div className={`space-y-1 mt-2 ${className}`}>
        {files.map((file, index) => (
          <div key={file.id} className="flex items-center space-x-2">
            {index === 0 && <Paperclip className="h-3 w-3 text-gray-400" />}
            <div className="flex items-center space-x-2 flex-1 min-w-0">
              {getFileIcon(file)}
              <span className="text-xs text-gray-600 truncate flex-1">
                {file.name} - {formatFileSize(file.size)}
              </span>
            </div>
            <div className="flex items-center space-x-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleDownload(file)}
                className="h-6 w-6 p-0 text-blue-600 bg-blue-50 hover:text-blue-800 hover:bg-blue-100"
                title="Télécharger"
              >
                <Download className="h-3 w-3" />
              </Button>
              {canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(file)}
                  disabled={deleting === file.id}
                  className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                  title="Supprimer"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Mode normal pour les affichages détaillés
  return (
    <div className={`space-y-2 ${className}`}>
      <h4 className="text-sm font-medium text-gray-700">
        Pièces jointes ({files.length})
      </h4>
      <div className="space-y-2">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
          >
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              {getFileIcon(file)}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {file.name}
                </p>
                <p className="text-xs text-gray-500">
                  {formatFileSize(file.size)} • {new Date(file.created_at).toLocaleDateString('fr-FR')}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleDownload(file)}
                className="text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                title="Télécharger"
              >
                <Download className="h-4 w-4" />
              </Button>
              {canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(file)}
                  disabled={deleting === file.id}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  title="Supprimer"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
