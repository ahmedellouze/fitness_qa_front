"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Users, UserCheck, MessageSquare, LogOut, Shield } from "lucide-react";

type User = {
  id: string;
  name: string;
  role: string;
  verified: boolean;
  created_at: string;
};

export default function AdminDashboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [stats, setStats] = useState({
    totalUsers: 0,
    verifiedExperts: 0,
    pendingExperts: 0,
    totalQuestions: 0,
  });
  const router = useRouter();

  useEffect(() => {
    checkAccess();
  }, []);

  async function checkAccess() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();

      if (!authUser) {
        router.push('/login');
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role, verified")
        .eq("id", authUser.id)
        .single();

      if (error || !data) {
        router.push('/login');
        return;
      }

      if (!data.verified) {
        router.push('/login');
        return;
      }

      if (data.role !== 'admin') {
        router.push('/');
        return;
      }

      setAuthorized(true);
      loadDashboardData();
    } catch (error) {
      console.error('Erreur vérification accès:', error);
      router.push('/login');
    }
  }

  async function loadDashboardData() {
    try {
      // Load users and questions in parallel
      const [usersResult, questionsResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("questions")
          .select("id", { count: "exact" })
      ]);

      if (usersResult.error) {
        console.error("Erreur chargement utilisateurs:", usersResult.error);
      }

      if (questionsResult.error) {
        console.error("Erreur chargement questions:", questionsResult.error);
      }

      const usersData = usersResult.data || [];
      const totalQuestions = questionsResult.count || 0;

      setUsers(usersData);
      setStats({
        totalUsers: usersData.length,
        verifiedExperts: usersData.filter(u => u.role === "expert" && u.verified).length,
        pendingExperts: usersData.filter(u => u.role === "expert" && !u.verified).length,
        totalQuestions: totalQuestions,
      });
    } catch (error) {
      console.error("Erreur chargement dashboard:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement du tableau de bord...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Utilisateurs Totaux</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Experts Vérifiés</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.verifiedExperts}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Experts en Attente</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pendingExperts}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Questions Totales</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalQuestions}</div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Gestion des Experts</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4">
                Valider les demandes d'experts et gérer les certifications
              </p>
              <Link href="/admin/experts">
                <Button className="w-full">
                  Gérer les Experts
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gestion des Utilisateurs</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4">
                Voir tous les utilisateurs et gérer les comptes
              </p>
              <Link href="/admin/demandeurs">
                <Button variant="outline" className="w-full">
                  Gérer les Utilisateurs
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

      </main>
    </div>
  );
}
