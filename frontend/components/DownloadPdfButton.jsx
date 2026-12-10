"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// The PDF library is large (~500 KB), so it's only downloaded when someone
// is about to use it (hovering or focusing the button), and the PDF is only
// built when they click, instead of on every recipe page view.
const loadPdfTools = () =>
  Promise.all([import("@react-pdf/renderer"), import("@/components/RecipePDF")]);

export default function DownloadPdfButton({ recipe, includeProContent }) {
  const [preparing, setPreparing] = useState(false);

  const handleDownload = async () => {
    setPreparing(true);
    try {
      const [{ pdf }, { RecipePDF }] = await loadPdfTools();
      const blob = await pdf(
        <RecipePDF recipe={recipe} includeProContent={includeProContent} />
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${recipe.title.replace(/\s+/g, "-").toLowerCase()}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error("PDF download failed:", error);
      toast.error("Couldn't create the PDF. Please try again.");
    } finally {
      setPreparing(false);
    }
  };

  return (
    <Button
      variant="outline"
      className="border-2 border-brand-500 bg-transparent text-brand-700 hover:bg-brand-50 hover:text-brand-800 gap-2"
      disabled={preparing}
      onClick={handleDownload}
      onPointerEnter={loadPdfTools}
      onFocus={loadPdfTools}
    >
      {preparing ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      {preparing ? "Preparing PDF..." : "Download PDF"}
    </Button>
  );
}
