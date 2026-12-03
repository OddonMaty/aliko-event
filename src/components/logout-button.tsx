"use client";

import { LogOut } from "lucide-react";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const t = useT();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
      }}
    >
      <LogOut /> {t("Déconnexion", "Sign out")}
    </Button>
  );
}
