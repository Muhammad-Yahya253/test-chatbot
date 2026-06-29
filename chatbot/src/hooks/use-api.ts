import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { conversationsAPI, messagesAPI } from "@/lib/api-client";

export const conversationsKey = ["conversations"];
export const messagesKey = (id: number) => ["messages", id];

export function useListConversations() {
  return useQuery({
    queryKey: conversationsKey,
    queryFn: conversationsAPI.list,
    refetchOnWindowFocus: false,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => conversationsAPI.create(title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: conversationsKey });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => conversationsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: conversationsKey });
    },
  });
}

export function useListMessages(conversationId: number) {
  return useQuery({
    queryKey: messagesKey(conversationId),
    queryFn: () => messagesAPI.list(conversationId),
    enabled: conversationId > 0,
    refetchOnWindowFocus: false,
  });
}
