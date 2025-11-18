-- Fonctions pour récupérer les questions du trainee selon leur statut

-- Questions répondues : questions avec au moins une réponse et une conversation, mais sans messages
CREATE OR REPLACE FUNCTION get_answered_questions_for_trainee(user_id UUID)
RETURNS TABLE (
  question_id BIGINT,
  title TEXT,
  question_content TEXT,
  question_created_at TIMESTAMP WITH TIME ZONE,
  answer_id BIGINT,
  answer_content TEXT,
  answer_author_id UUID,
  conversation_id BIGINT,
  question_author_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    q.id AS question_id,
    q.title,
    q.content AS question_content,
    q.created_at AS question_created_at,
    a.id AS answer_id,
    a.content AS answer_content,
    a.expert_id AS answer_author_id,
    c.id AS conversation_id,
    p.name AS question_author_name
  FROM public.questions q
  JOIN public.profiles p ON q.user_id = p.id
  -- La question doit avoir au moins une réponse
  JOIN public.answers a ON a.question_id = q.id
  -- La question doit avoir au moins une conversation
  JOIN public.conversations c ON c.question_id = q.id
  -- On vérifie qu'il n'y a aucun message
  LEFT JOIN public.messages m ON m.chat_id = c.id
  WHERE
    m.id IS NULL       -- aucune message
    AND q.user_id = get_answered_questions_for_trainee.user_id  -- utilisateur connecté
  ORDER BY q.created_at DESC, a.created_at DESC;
END;
$$;

-- Questions en discussion : questions avec des messages
CREATE OR REPLACE FUNCTION get_chat_questions_for_trainee(user_id UUID)
RETURNS TABLE (
  question_id BIGINT,
  title TEXT,
  question_content TEXT,
  question_created_at TIMESTAMP WITH TIME ZONE,
  answer_id BIGINT,
  answer_content TEXT,
  answer_author_id UUID,
  conversation_id BIGINT,
  question_author_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT
    q.id AS question_id,
    q.title,
    q.content AS question_content,
    q.created_at AS question_created_at,
    a.id AS answer_id,
    a.content AS answer_content,
    a.expert_id AS answer_author_id,
    c.id AS conversation_id,
    p.name AS question_author_name
  FROM public.questions q
  JOIN public.profiles p ON q.user_id = p.id
  -- La question doit avoir au moins une réponse
  JOIN public.answers a ON a.question_id = q.id
  -- La question doit avoir au moins une conversation
  JOIN public.conversations c ON c.question_id = q.id
  -- La question doit avoir au moins un message
  JOIN public.messages m ON m.chat_id = c.id
  WHERE
    q.user_id = get_chat_questions_for_trainee.user_id  -- utilisateur connecté
  ORDER BY q.created_at DESC, a.created_at DESC;
END;
$$;

-- Questions en attente : questions sans réponse
CREATE OR REPLACE FUNCTION get_pending_questions_for_trainee(user_id UUID)
RETURNS TABLE (
  question_id BIGINT,
  title TEXT,
  question_content TEXT,
  question_created_at TIMESTAMP WITH TIME ZONE,
  answer_id BIGINT,
  answer_content TEXT,
  answer_author_id UUID,
  conversation_id BIGINT,
  question_author_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    q.id AS question_id,
    q.title,
    q.content AS question_content,
    q.created_at AS question_created_at,
    NULL::BIGINT AS answer_id,
    NULL::TEXT AS answer_content,
    NULL::UUID AS answer_author_id,
    NULL::BIGINT AS conversation_id,
    p.name AS question_author_name
  FROM public.questions q
  JOIN public.profiles p ON q.user_id = p.id
  -- La question ne doit avoir aucune réponse
  LEFT JOIN public.answers a ON a.question_id = q.id
  WHERE
    a.id IS NULL       -- aucune réponse
    AND q.user_id = get_pending_questions_for_trainee.user_id  -- utilisateur connecté
  ORDER BY q.created_at DESC;
END;
$$;
