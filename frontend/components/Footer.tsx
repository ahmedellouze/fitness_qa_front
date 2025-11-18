"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();

  // Ne pas afficher le footer sur les pages login et auth
  if (pathname === '/login' || pathname === '/auth') {
    return null;
  }

  return (
    <footer className="bg-gray-50 border-t border-gray-200 px-6 py-8 mt-auto">
      <div className="max-w-7xl mx-auto">
        <div className="text-center">
          <p className="text-sm text-gray-600">
            © 2025 Fitness Q&A. Plateforme de questions-réponses sur le fitness.
          </p>
          <p className="text-xs text-gray-500 mt-2">
            Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
}
