import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { conversationsKey, messagesKey } from "./use-api";

export function useGeminiStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const queryClient = useQueryClient();
  const abortControllerRef = useRef<AbortController | null>(null);

  const streamMessage = useCallback(
    async (conversationId: number, message: string, imageBase64?: string, imageMimeType?: string) => {
      setIsStreaming(true);
      setIsThinking(true);
      setStreamContent("");

      abortControllerRef.current = new AbortController();

      try {
        const body: Record<string, unknown> = { content: message };
        if (imageBase64 && imageMimeType) {
          body.imageBase64 = imageBase64;
          body.imageMimeType = imageMimeType;
        }

        const response = await fetch(`/api/gemini/conversations/${conversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        if (!reader) throw new Error("No reader");

        let done = false;
        let firstChunk = true;

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;

          if (value) {
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const raw = trimmed.slice(5).trim();
              if (!raw || raw === "[DONE]") continue;

              try {
                const parsed = JSON.parse(raw);
                if (parsed.content) {
                  if (firstChunk) {
                    setIsThinking(false);
                    firstChunk = false;
                  }
                  setStreamContent((prev) => prev + parsed.content);
                }
                if (parsed.done) {
                  done = true;
                }
                if (parsed.error) {
                  console.error("AI error:", parsed.error);
                  done = true;
                }
              } catch {
                // skip malformed lines
              }
            }
          }
        }

        // Refetch messages first, THEN clear stream content so there's no blank flash
        await queryClient.invalidateQueries({ queryKey: messagesKey(conversationId) });
        await queryClient.invalidateQueries({ queryKey: conversationsKey });

      } catch (error: unknown) {
        if ((error as Error).name !== "AbortError") {
          console.error("Streaming error:", error);
        }
      } finally {
        setIsStreaming(false);
        setIsThinking(false);
        // Small delay before clearing so the refetched messages render first
        setTimeout(() => setStreamContent(""), 100);
      }
    },
    [queryClient]
  );

  const abortStream = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { streamMessage, isStreaming, streamContent, isThinking, abortStream };
}
