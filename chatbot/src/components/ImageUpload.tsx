"use client";

import { useRef, useCallback } from "react";
import { X } from "lucide-react";
import { motion } from "framer-motion";

export interface AttachedImage {
  base64: string;
  mimeType: string;
  name: string;
  preview: string;
}

interface ImageUploadProps {
  onImageSelect: (image: AttachedImage) => void;
}

interface ImagePreviewProps {
  image: AttachedImage;
  onRemove: () => void;
}

export function ImageUploadButton({ onImageSelect }: ImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) return;
      if (file.size > 10 * 1024 * 1024) {
        alert("Image must be under 10MB");
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(",")[1];
        onImageSelect({
          base64,
          mimeType: file.type,
          name: file.name,
          preview: result,
        });
      };
      reader.readAsDataURL(file);
      // Reset so same file can be re-selected
      e.target.value = "";
    },
    [onImageSelect]
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
        data-testid="input-file-upload"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-full transition-colors"
        data-testid="button-attach-image"
        title="Attach image"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
        </svg>
      </button>
    </>
  );
}

export function ImagePreview({ image, onRemove }: ImagePreviewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="relative inline-block mr-2 mb-2"
    >
      <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-border shadow-sm">
        <img
          src={image.preview}
          alt={image.name}
          className="w-full h-full object-cover"
        />
        <button
          onClick={onRemove}
          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-background border border-border rounded-full flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground transition-colors shadow-sm"
          data-testid="button-remove-image"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </motion.div>
  );
}
