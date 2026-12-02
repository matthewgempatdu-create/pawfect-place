import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import ChatComponent from "../components/chatComponent";
import { getSession } from "../services/sessionService";
import {
  LIST_POLL_MS,
  THREAD_POLL_MS,
  fetchConversations,
  fetchMessages,
  markConversationRead,
  sendMessage,
  startConversation,
} from "../services/messageService";

function usePolling(callback, delay, active = true) {
  const saved = useRef(callback);

  useEffect(() => {
    saved.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!active) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") saved.current();
    }, delay);

    return () => clearInterval(timer);
  }, [delay, active]);
}

function listTime(value) {
  if (!value) return "";

  const date = new Date(value);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function MessagesPage() {
  const session = getSession();
  const isAdopter = session?.user.role === "adopter";
  const viewer = isAdopter ? "adopter" : "staff";

  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = Number(searchParams.get("c")) || null;
  const activeRef = useRef(activeId);

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [thread, setThread] = useState(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  const loadList = useCallback(async () => {
    try {
      const data = await fetchConversations();
      setConversations(data.conversations);
      setListError("");
    } catch (err) {
      setListError(err.message);
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadThread = useCallback(
    async (id) => {
      try {
        const data = await fetchMessages(id);
        if (activeRef.current !== id) return;

        setThread(data);
        setThreadError("");

        const hasUnread = data.messages.some(
          (message) => message.senderType !== viewer && !message.readAt
        );

        if (hasUnread) {
          await markConversationRead(id);
          loadList();
        }
      } catch (err) {
        if (activeRef.current === id) setThreadError(err.message);
      } finally {
        if (activeRef.current === id) setThreadLoading(false);
      }
    },
    [viewer, loadList]
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    setThread(null);
    setThreadError("");
    setSendError("");

    if (!activeId) {
      setThreadLoading(false);
      return;
    }

    setThreadLoading(true);
    loadThread(activeId);
  }, [activeId, loadThread]);

  usePolling(loadList, LIST_POLL_MS);
  usePolling(() => activeId && loadThread(activeId), THREAD_POLL_MS, Boolean(activeId));

  const selectConversation = (id) => setSearchParams({ c: String(id) });
  const closeConversation = () => setSearchParams({});

  const handleSend = async (text) => {
    setSending(true);
    setSendError("");

    try {
      const { message } = await sendMessage(activeId, text);

      setThread((prev) => {
        if (!prev || prev.messages.some((item) => item.id === message.id)) return prev;
        return { ...prev, messages: [...prev.messages, message] };
      });

      loadList();
      return true;
    } catch (err) {
      setSendError(err.message);
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleStart = async () => {
    setStarting(true);
    setListError("");

    try {
      const { conversationId } = await startConversation();
      await loadList();
      selectConversation(conversationId);
    } catch (err) {
      setListError(err.message);
    } finally {
      setStarting(false);
    }
  };

  const showLayout = !listLoading && conversations.length > 0;
  const showEmpty = !listLoading && !listError && conversations.length === 0;

  return (
    <section className="page-section messages-page">
      <h1 className="page-title">Messages</h1>
      <p className="page-subtitle">
        {isAdopter
          ? "Chat with the shelter team about animals, adoption requirements, or your application."
          : "Reply to adopters. Any staff member can answer any conversation."}
      </p>

      {listLoading && <p className="status-text">Loading conversations...</p>}

      {!listLoading && listError && (
        <div className="notice notice--error" role="alert">
          {listError}{" "}
          <button type="button" className="link-button" onClick={loadList}>
            Try again
          </button>
        </div>
      )}

      {showEmpty && (
        <div className="empty-state">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">No conversations yet</h2>
          <p className="empty-state__text">
            {isAdopter
              ? "Have a question? Start a conversation with our shelter team. You can also ask about a specific animal from its page."
              : "When an adopter sends a message, it will show up here."}
          </p>
          {isAdopter && (
            <button type="button" className="btn btn--primary" onClick={handleStart} disabled={starting}>
              {starting ? "Opening..." : "Start a conversation"}
            </button>
          )}
        </div>
      )}

      {showLayout && (
        <div className={`messages-layout ${activeId ? "has-active" : ""}`}>
          <aside className="conv-list" aria-label="Conversations">
            <div className="conv-list__head">
              <h2 className="conv-list__title">Conversations</h2>
              {isAdopter && (
                <button
                  type="button"
                  className="btn btn--primary btn--small"
                  onClick={handleStart}
                  disabled={starting}
                >
                  {starting ? "Opening..." : "New"}
                </button>
              )}
            </div>

            <ul className="conv-list__items">
              {conversations.map((conversation) => {
                const context = conversation.animalName
                  ? `About ${conversation.animalName}`
                  : "General question";
                const title = isAdopter ? context : conversation.adopterName;
                const preview = conversation.lastMessage
                  ? `${conversation.lastSenderType === viewer ? "You: " : ""}${conversation.lastMessage}`
                  : "No messages yet";

                return (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      className={`conv-item ${conversation.id === activeId ? "is-active" : ""} ${
                        conversation.unreadCount > 0 ? "is-unread" : ""
                      }`}
                      onClick={() => selectConversation(conversation.id)}
                      aria-current={conversation.id === activeId ? "true" : undefined}
                    >
                      <span className="conv-item__avatar" aria-hidden="true">
                        {(isAdopter ? "P" : conversation.adopterName || "?").charAt(0).toUpperCase()}
                      </span>

                      <span className="conv-item__body">
                        <span className="conv-item__top">
                          <span className="conv-item__name">{title}</span>
                          <span className="conv-item__time">{listTime(conversation.lastMessageAt)}</span>
                        </span>
                        {!isAdopter && <span className="conv-item__context">{context}</span>}
                        <span className="conv-item__preview">{preview}</span>
                      </span>

                      {conversation.unreadCount > 0 && (
                        <span
                          className="nav-badge"
                          aria-label={`${conversation.unreadCount} unread messages`}
                        >
                          {conversation.unreadCount > 9 ? "9+" : conversation.unreadCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="chat-pane">
            {activeId ? (
              <ChatComponent
                key={activeId}
                viewer={viewer}
                conversation={thread?.conversation}
                messages={thread?.messages || []}
                loading={threadLoading}
                error={threadError}
                sending={sending}
                sendError={sendError}
                onSend={handleSend}
                onBack={closeConversation}
              />
            ) : (
              <div className="chat chat--placeholder">
                <PawIcon className="empty-state__icon" />
                <p>Select a conversation to start chatting.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}