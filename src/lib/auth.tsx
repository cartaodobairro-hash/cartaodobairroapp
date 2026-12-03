import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AppRole =
  | "super_admin"
  | "admin"
  | "financeiro"
  | "partner"
  | "employee"
  | "seller"
  | "customer";

type AuthValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

const AuthContext = createContext<AuthValue>({ session: null, user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export function useRoles() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["roles", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user!.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as AppRole);
    },
  });
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useCustomer() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["customer", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("*, plans(*), cards(*)")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function usePartner() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-partner", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("partners")
        .select("*, categories(name, icon)")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Estabelecimento em que o usuário atua: como dono (partner) ou como
 * colaborador com login próprio (employee).
 */
export function useWorkplace() {
  const { user } = useAuth();
  const owner = usePartner();
  const employee = useQuery({
    queryKey: ["my-employee", user?.id],
    enabled: !!user && owner.isSuccess && !owner.data,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, name, status, can_validate, partner_id, partners(id, trade_name, status)")
        .eq("user_id", user!.id)
        .eq("status", "ativo")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const isLoading = owner.isLoading || (!owner.data && employee.isLoading);
  if (owner.data) return { isLoading, isOwner: true, partner: owner.data, employee: null };
  const emp = employee.data;
  return {
    isLoading,
    isOwner: false,
    partner: emp?.partners ? { id: emp.partner_id, trade_name: emp.partners.trade_name, status: emp.partners.status } : null,
    employee: emp ?? null,
  };
}

export function useSeller() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-seller", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sellers")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function isAdminRole(roles: AppRole[] | undefined) {
  return !!roles?.some((r) => r === "super_admin" || r === "admin" || r === "financeiro");
}
