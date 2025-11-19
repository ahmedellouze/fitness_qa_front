-- Script d'export complet pour migrer vers Supabase Cloud
-- À exécuter dans votre instance Supabase locale

-- 1. Exporter la structure des tables
-- (Les commandes suivantes doivent être exécutées dans le terminal)

-- 2. Script SQL pour recréer la structure dans Supabase Cloud
-- Copiez-collez ce script dans Supabase Cloud > SQL Editor

-- TABLES UTILISATEURS ET PROFILS
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name TEXT,
  role TEXT CHECK (role IN ('requester', 'expert', 'admin')) DEFAULT 'requester',
  verified BOOLEAN DEFAULT FALSE,
  avatar_url TEXT,
  proof_path TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- TABLE QUESTIONS
CREATE TABLE IF NOT EXISTS questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT CHECK (status IN ('open', 'answered', 'resolved')) DEFAULT 'open',
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- TABLE RÉPONSES
CREATE TABLE IF NOT EXISTS answers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  expert_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  rating INTEGER CHECK (rating IN (-1, 0, 1)),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- TABLE CONVERSATIONS
CREATE TABLE IF NOT EXISTS conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  requester_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  expert_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  answer_id UUID REFERENCES answers(id) ON DELETE CASCADE NOT NULL,
  status TEXT CHECK (status IN ('ACTIVE', 'CLOSED')) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- TABLE MESSAGES
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  chat_id UUID REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- TABLE PIÈCES JOINTES
CREATE TABLE IF NOT EXISTS attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  type TEXT NOT NULL,
  path TEXT NOT NULL,
  url TEXT NOT NULL,
  uploaded_by UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
  answer_id UUID REFERENCES answers(id) ON DELETE CASCADE,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- INDEX POUR LES PERFORMANCES
CREATE INDEX IF NOT EXISTS idx_questions_user_id ON questions(user_id);
CREATE INDEX IF NOT EXISTS idx_answers_question_id ON answers(question_id);
CREATE INDEX IF NOT EXISTS idx_answers_expert_id ON answers(expert_id);
CREATE INDEX IF NOT EXISTS idx_conversations_question_id ON conversations(question_id);
CREATE INDEX IF NOT EXISTS idx_conversations_answer_id ON conversations(answer_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_attachments_question_id ON attachments(question_id);
CREATE INDEX IF NOT EXISTS idx_attachments_answer_id ON attachments(answer_id);
CREATE INDEX IF NOT EXISTS idx_attachments_message_id ON attachments(message_id);

-- POLITIQUES RLS (Row Level Security)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;

-- Politiques pour profiles
CREATE POLICY "Users can view their own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert their own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Politiques pour questions
CREATE POLICY "Anyone can view questions" ON questions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create questions" ON questions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own questions" ON questions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all questions" ON questions FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Politiques pour answers
CREATE POLICY "Anyone can view answers" ON answers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Experts can create answers" ON answers FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'expert' AND verified = true)
);
CREATE POLICY "Experts can update their own answers" ON answers FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'expert')
);
CREATE POLICY "Admins can manage all answers" ON answers FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Politiques pour conversations
CREATE POLICY "Users can view conversations they participate in" ON conversations FOR SELECT USING (
  auth.uid() = requester_id OR auth.uid() = expert_id
);
CREATE POLICY "System can create conversations" ON conversations FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins can manage all conversations" ON conversations FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Politiques pour messages
CREATE POLICY "Users can view messages in their conversations" ON messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM conversations WHERE id = chat_id AND (requester_id = auth.uid() OR expert_id = auth.uid()))
);
CREATE POLICY "Users can send messages in their conversations" ON messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM conversations WHERE id = chat_id AND (requester_id = auth.uid() OR expert_id = auth.uid()))
);
CREATE POLICY "Admins can manage all messages" ON messages FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Politiques pour attachments
CREATE POLICY "Users can view attachments they uploaded" ON attachments FOR SELECT USING (auth.uid() = uploaded_by);
CREATE POLICY "Users can view attachments in their conversations" ON attachments FOR SELECT USING (
  message_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM messages m
    JOIN conversations c ON m.chat_id = c.id
    WHERE m.id = attachments.message_id
    AND (c.requester_id = auth.uid() OR c.expert_id = auth.uid())
  )
);
-- NOUVELLE POLITIQUE : Users can view attachments in questions/answers of their conversations
CREATE POLICY "Users can view attachments in questions/answers of conversations they participate in" ON attachments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM questions q
    LEFT JOIN answers a ON a.question_id = q.id
    LEFT JOIN conversations c ON c.question_id = q.id
    WHERE (
      -- Fichier attaché à une question que je possède OU à une réponse/à ma propre réponse
      (attachments.question_id = q.id AND q.user_id = auth.uid()) OR
      -- Fichier attaché à une réponse dans une conversation où je participe
      (attachments.answer_id = a.id AND (
        a.expert_id = auth.uid() OR
        EXISTS (SELECT 1 FROM conversations WHERE question_id = q.id AND (requester_id = auth.uid() OR expert_id = auth.uid()))
      ))
    )
  )
);
CREATE POLICY "Users can upload attachments" ON attachments FOR INSERT WITH CHECK (auth.uid() = uploaded_by);
CREATE POLICY "Users can delete their own attachments" ON attachments FOR DELETE USING (auth.uid() = uploaded_by);
CREATE POLICY "Admins can manage all attachments" ON attachments FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- TRIGGERS POUR METTRE À JOUR updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_questions_updated_at BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_answers_updated_at BEFORE UPDATE ON answers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_attachments_updated_at BEFORE UPDATE ON attachments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- TRIGGER POUR CRÉER LE PROFIL UTILISATEUR
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'requester')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- FONCTIONS UTILES
CREATE OR REPLACE FUNCTION get_conversation_messages(conversation_id UUID)
RETURNS TABLE (
  id UUID,
  content TEXT,
  created_at TIMESTAMPTZ,
  sender_id UUID,
  sender_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.content,
    m.created_at,
    m.sender_id,
    p.name as sender_name
  FROM messages m
  LEFT JOIN profiles p ON m.sender_id = p.id
  WHERE m.chat_id = conversation_id
  ORDER BY m.created_at ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
