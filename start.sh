#!/usr/bin/env bash

# ========================================
# 🚀 Script intelligent de démarrage Next.js + Supabase CLI
# ========================================

export DEVELOPPER=$(whoami)
ROOT_DIR=$(pwd)

# ==============================
# 🧠 DÉTECTION DU PROJET FRONTEND
# ==============================
echo "🔍 Détection du projet Next.js..."

if [ -f "${ROOT_DIR}/package.json" ]; then
  FRONT_DIR="."
  echo "✅ Projet Next.js détecté à la racine (${ROOT_DIR})"
elif [ -f "${ROOT_DIR}/frontend/package.json" ]; then
  FRONT_DIR="frontend"
  echo "✅ Projet Next.js détecté dans /frontend"
elif [ -f "${ROOT_DIR}/fitness_qa_front/package.json" ]; then
  FRONT_DIR="fitness_qa_front"
  echo "✅ Projet Next.js détecté dans /fitness_qa_front"
else
  echo "❌ ERREUR : Aucun package.json trouvé. Veuillez placer votre code Next.js dans ce dossier ou un sous-dossier."
  exit 1
fi

# ==============================
# 🔧 PERMISSIONS
# ==============================
echo "🛠️  Mise à jour des permissions..."
sudo chown -R ${DEVELOPPER}:${DEVELOPPER} ${ROOT_DIR}
setfacl -Rm user:${DEVELOPPER}:rwx ${ROOT_DIR} 2>/dev/null
setfacl -dRm user:${DEVELOPPER}:rwx ${ROOT_DIR} 2>/dev/null

# ==============================
# ⚙️ MISE À JOUR DYNAMIQUE DU docker-compose.yml
# ==============================
echo "⚙️  Mise à jour du docker-compose.yml..."

cat > "${ROOT_DIR}/docker-compose.yml" <<EOL
version: "3.9"

services:
  web-fitness_qa:
    image: node:20-alpine
    container_name: web-fitness_qa
    working_dir: /app
    command: sh -c "npm install && npm run dev"
    ports:
      - "8044:3000"
    volumes:
      - ./${FRONT_DIR}:/app
    environment:
      - NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
      - NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YjI0MWxjajFlYWhpMGU1MGQ0bW10aTV0ejkiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.CRXP1A7WoeJoXeXjNni43kdQwgnWNRRe1DMbLYTn_I0
    networks:
      - fitness_qa_net

networks:
  fitness_qa_net:
    driver: bridge
EOL

echo "✅ docker-compose.yml configuré avec le dossier : ${FRONT_DIR}"

# ==============================
# 🧩 ENV FRONTEND
# ==============================
if [ ! -f "${ROOT_DIR}/${FRONT_DIR}/.env.local" ]; then
  echo "⚙️  Création du fichier .env.local pour le frontend..."
  cat <<EOF > ${ROOT_DIR}/${FRONT_DIR}/.env.local
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YjI0MWxjajFlYWhpMGU1MGQ0bW10aTV0ejkiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.CRXP1A7WoeJoXeXjNni43kdQwgnWNRRe1DMbLYTn_I0
EOF
  echo "✅ .env.local créé."
else
  echo "ℹ️  .env.local déjà présent."
fi

# ==============================
# 🧹 ARRÊT ET NETTOYAGE
# ==============================
echo "🧹 Arrêt et suppression d’anciens conteneurs..."
docker compose down -v 2>/dev/null || true

# ==============================
# 🚀 LANCEMENT DU FRONTEND
# ==============================
echo "🚀 Lancement du frontend (Next.js)..."
docker compose up --build
