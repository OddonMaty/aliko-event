"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const t = useT();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.success(t("Lien copié", "Link copied"));
        } catch {
          toast.error(t("Copie impossible", "Could not copy"));
        }
      }}
    >
      <Copy /> {label ?? t("Copier", "Copy")}
    </Button>
  );
}
