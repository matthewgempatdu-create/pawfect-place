import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./apiService";

// Polling intervals. Replace these with a WebSocket later by changing
// only this file and the polling hook in messagesPage.jsx.
export const THREAD_POLL_MS = 5000;
export const LIST_POLL_MS = 10000;
export const BADGE_POLL_MS = 15000;

const MESSAGES_CHANGED_EVENT = "pawfect-messages-changed";

export function fetchConversations() {
  return apiRequest("/messages/conversations");
}

export function startConversation({ animalId, applicationId } = {}) {
  return apiRequest("/messages/conversations", {
    method: "POST",
    body: { animalId, applicationId },
  });
}

export function fetchMessages(conversationId) {
  return apiRequest(`/messages/conversations/${conversationId}/messages`);
}

export function sendMessage(conversationId, body) {
  return apiRequest(`/messages/conversations/${conversationId}/messages`, {
    method: "POST",
    body: { body },
  });
}

export async function markConversationRead(conversationId) {
  const data = await apiRequest(`/messages/conversations/${conversationId}/read`, {
    method: "POST",
  });

  window.dispatchEvent(new Event(MESSAGES_CHANGED_EVENT));
  return data;
}

export function fetchUnreadCount() {
  return apiRequest("/messages/unread-count");
}

// Unread message count for the Messages navigation badge.
export function useUnreadMessages(enabled = true) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchUnreadCount();
      setCount(data.unreadCount);
    } catch (error) {
      // Keep the last known count if a poll fails.
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return undefined;
    }

    refresh();

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, BADGE_POLL_MS);

    window.addEventListener(MESSAGES_CHANGED_EVENT, refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener(MESSAGES_CHANGED_EVENT, refresh);
    };
  }, [enabled, refresh]);

  return count;
}