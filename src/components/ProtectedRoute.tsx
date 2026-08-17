import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface ProtectedRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
  clientOnly?: boolean;
}

export function ProtectedRoute({ children, adminOnly = false, clientOnly = false }: ProtectedRouteProps) {
  const { user, isAdmin, isClient, loading, isPending, isBlocked, isRejected, isInactive } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-brand-orange border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // If not logged in and trying to access admin or sensitive areas
  if (!user) {
    if (adminOnly) return <Navigate to="/admin" replace />; 
    return <Navigate to="/login" replace />;
  }

  // Admin access
  if (adminOnly && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  // Client access (logged in but check status)
  if (clientOnly && !isClient && !isAdmin) {
    if (isPending || isBlocked || isRejected || isInactive) {
        return <Navigate to="/login" replace />;
    }
    // Fallback: qualquer status não-active também bloqueia
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
