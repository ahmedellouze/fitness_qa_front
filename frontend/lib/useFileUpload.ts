import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  path: string;
  uploaded_by: string;
  question_id?: string;
  answer_id?: string;
  message_id?: string;
  created_at: string;
}

export function useFileUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const uploadFiles = async (
    files: File[],
    questionId?: string,
    answerId?: string,
    messageId?: string
  ): Promise<UploadedFile[]> => {
    //console.log(`🔄 UPLOAD FILES DÉBUT:`, {
      //filesCount: files.length,
      //questionId,
      //answerId,
      //messageId
    //});

    if (files.length === 0) {
      //console.log('⚠️ AUCUN FICHIER À UPLOADER - RETOUR []');
      return [];
    }

    setUploading(true);
    setProgress(0);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('❌ UTILISATEUR NON AUTHENTIFIÉ');
        throw new Error('Utilisateur non authentifié');
      }

      //console.log(`👤 UTILISATEUR AUTHENTIFIÉ: ${user.id}`);

      const uploadedFiles: UploadedFile[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        //console.log(`📁 TRAITEMENT FICHIER ${i+1}/${files.length}: ${file.name} (${file.size} octets)`);

        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `uploads/${user.id}/${fileName}`;

        //console.log(`🏗️ CHEMIN FICHIER: ${filePath}`);

        // Upload vers Supabase Storage
        //console.log(`☁️ UPLOAD VERS STORAGE...`);
        const { error: uploadError } = await supabase.storage
          .from('attachments')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          //console.error('❌ ERREUR UPLOAD STORAGE:', uploadError);
          throw new Error(`Erreur lors de l'upload de ${file.name}`);
        }

        //console.log(`✅ UPLOAD STORAGE RÉUSSI`);

        // Obtenir l'URL publique
        const { data: { publicUrl } } = supabase.storage
          .from('attachments')
          .getPublicUrl(filePath);

        //console.log(`🔗 URL PUBLIQUE: ${publicUrl}`);

        // Sauvegarder les métadonnées en base
        const metadata = {
          name: file.name,
          size: file.size,
          type: file.type,
          path: filePath,
          url: publicUrl,
          uploaded_by: user.id,
          question_id: questionId,
          answer_id: answerId,
          message_id: messageId
        };

        //console.log(`💾 SAUVEGARDE MÉTADONNÉES EN BASE:`, metadata);

        const { data: fileData, error: dbError } = await supabase
          .from('attachments')
          .insert(metadata)
          .select()
          .single();

        if (dbError) {
          console.error('❌ ERREUR DB:', dbError);
          console.error('❌ DETAILS ERREUR DB:', JSON.stringify(dbError, null, 2));
          // Supprimer le fichier du storage si l'insertion DB échoue
          await supabase.storage.from('attachments').remove([filePath]);
          throw new Error(`Erreur lors de la sauvegarde des métadonnées de ${file.name}`);
        }

        //console.log(`✅ FICHIER SAUVEGARDÉ EN BASE:`, fileData);
        uploadedFiles.push(fileData);
        setProgress(((i + 1) / files.length) * 100);
      }

      //console.log(`🎉 UPLOAD TERMINÉ AVEC SUCCÈS: ${uploadedFiles.length} fichiers`);
      return uploadedFiles;
    } catch (error) {
      console.error('💥 ERREUR UPLOAD GLOBALE:', error);
      throw error;
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const deleteFile = async (fileId: string, filePath: string): Promise<void> => {
    try {
      // Supprimer de la base de données
      const { error: dbError } = await supabase
        .from('attachments')
        .delete()
        .eq('id', fileId);

      if (dbError) {
        console.error('Erreur suppression DB:', dbError);
        throw new Error('Erreur lors de la suppression du fichier');
      }

      // Supprimer du storage
      const { error: storageError } = await supabase.storage
        .from('attachments')
        .remove([filePath]);

      if (storageError) {
        console.error('Erreur suppression storage:', storageError);
        // Ne pas throw ici car le fichier DB est déjà supprimé
      }
    } catch (error) {
      console.error('Erreur delete file:', error);
      throw error;
    }
  };

  const getFilesForQuestion = async (questionId: string): Promise<UploadedFile[]> => {
    try {
      const { data, error } = await supabase
        .from('attachments')
        .select('*')
        .eq('question_id', questionId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Erreur récupération fichiers:', error);
        throw new Error('Erreur lors de la récupération des fichiers');
      }

      return data || [];
    } catch (error) {
      console.error('Erreur get files:', error);
      throw error;
    }
  };

  const getFilesForAnswer = async (answerId: string): Promise<UploadedFile[]> => {
    try {
      const { data, error } = await supabase
        .from('attachments')
        .select('*')
        .eq('answer_id', answerId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Erreur récupération fichiers:', error);
        throw new Error('Erreur lors de la récupération des fichiers');
      }

      return data || [];
    } catch (error) {
      console.error('Erreur get files:', error);
      throw error;
    }
  };

  const getFilesForMessage = async (messageId: string): Promise<UploadedFile[]> => {
    try {
      const { data, error } = await supabase
        .from('attachments')
        .select('*')
        .eq('message_id', messageId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Erreur récupération fichiers:', error);
        // Ne pas throw l'erreur, retourner un tableau vide pour éviter les crashes
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Erreur get files:', error);
      // Ne pas throw l'erreur, retourner un tableau vide pour éviter les crashes
      return [];
    }
  };

  return {
    uploadFiles,
    deleteFile,
    getFilesForQuestion,
    getFilesForAnswer,
    getFilesForMessage,
    uploading,
    progress
  };
}
