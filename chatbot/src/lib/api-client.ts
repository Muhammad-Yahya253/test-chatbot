// API Client for Gemini Chatbot

export interface Conversation {
  id: number;
  title: string;
  createdAt: string;
}

export interface Message {
  id: number;
  conversationId: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

const API_BASE = "/api";

// Conversations API
export const conversationsAPI = {
  list: async (): Promise<Conversation[]> => {
    const res = await fetch(`${API_BASE}/gemini/conversations`);
    if (!res.ok) throw new Error("Failed to fetch conversations");
    return res.json();
  },

  create: async (title: string): Promise<Conversation> => {
    const res = await fetch(`${API_BASE}/gemini/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error("Failed to create conversation");
    return res.json();
  },

  get: async (id: number): Promise<ConversationWithMessages> => {
    const res = await fetch(`${API_BASE}/gemini/conversations/${id}`);
    if (!res.ok) throw new Error("Failed to fetch conversation");
    return res.json();
  },

  delete: async (id: number): Promise<void> => {
    const res = await fetch(`${API_BASE}/gemini/conversations/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete conversation");
  },
};

// Messages API
export const messagesAPI = {
  list: async (conversationId: number): Promise<Message[]> => {
    const res = await fetch(
      `${API_BASE}/gemini/conversations/${conversationId}/messages`
    );
    if (!res.ok) throw new Error("Failed to fetch messages");
    return res.json();
  },
};
