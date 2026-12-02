import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const MAX_LENGTH = 2000;

function formatTime(value) {
  return new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function dayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (dayKey(date) === dayKey(today)) return "Today";
  if (dayKey(date) === dayKey(yesterday)) return "Yesterday";

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ChatComponent({
  viewer,
  conversation,
  messages,
  loading,
  error,
  sending,
  sendError,
  onSend,
  onBack,
}) {
  const [text, setText] = useState("");
  const listRef = useRef(null);
  const lastId = messages.length ? messages[messages.length - 1].id : null;
  const isStaff = viewer === "staff";

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [lastId, loading]);

  const submit = async (event) => {
    if (event) event.preventDefault();

    const value = text.trim();
    if (!value || sending) return;

    const sent = await onSend(value);
    if (sent) setText("");
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const contextText = conversation?.animalName
    ? `About ${conversation.animalName}`
    : "General question";

  const animalLink = conversation?.animalId
    ? isStaff
      ? `/admin/animals/${conversation.animalId}/edit`
      : `/animals/${conversation.animalId}`
    : null;

  const applicationLink = conversation?.applicationId
    ? isStaff
      ? `/admin/applications/${conversation.applicationId}`
      : "/my-applications"
    : null;

  return (
    <section className="chat" aria-label="Conversation">
      <header className="chat__header">
        <button type="button" className="btn btn--ghost btn--small chat__back" onClick={onBack}>
          ← Back
        </button>

        <div className="chat__who">
          <h2 className="chat__title">
            {!conversation
              ? "Conversation"
              : isStaff
                ? conversation.adopter?.name
                : "Pawfect Place staff"}
          </h2>

          {conversation && (
            <p className="chat__sub">
              {contextText}
              {conversation.applicationStatus ? ` · Application ${conversation.applicationStatus}` : ""}
            </p>
          )}

          {conversation && isStaff && conversation.adopter && (
            <p className="chat__sub">
              {conversation.adopter.email}
              {conversation.adopter.phone ? ` · ${conversation.adopter.phone}` : ""}
            </p>
          )}
        </div>

        {conversation && (animalLink || applicationLink) && (
          <div className="chat__links">
            {animalLink && (
              <Link to={animalLink} className="btn btn--ghost btn--small">
                {isStaff ? "Animal profile" : "View animal"}
              </Link>
            )}
            {applicationLink && (
              <Link to={applicationLink} className="btn btn--ghost btn--small">
                {isStaff ? "Application" : "My applications"}
              </Link>
            )}
          </div>
        )}
      </header>

      <div className="chat__messages" ref={listRef} role="log" aria-live="polite">
        {loading && <p className="chat__status">Loading messages...</p>}

        {!loading && error && (
          <div className="notice notice--error" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && messages.length === 0 && (
          <p className="chat__status">
            {isStaff
              ? "No messages yet."
              : "Say hello! Ask about an animal, the adoption requirements, or your application."}
          </p>
        )}

        {messages.map((message, index) => {
          const sent = message.senderType === viewer;
          const showDay = index === 0 || dayKey(messages[index - 1].sentAt) !== dayKey(message.sentAt);

          return (
            <div key={message.id} className="chat__row">
              {showDay && <div className="chat__day">{dayLabel(message.sentAt)}</div>}

              <div className={`chat-msg ${sent ? "chat-msg--sent" : "chat-msg--received"}`}>
                <p className="chat-msg__text">{message.body}</p>
                <span className="chat-msg__meta">
                  {message.senderType === "staff" && message.senderName
                    ? `${message.senderName} · `
                    : ""}
                  {formatTime(message.sentAt)}
                  {sent ? ` · ${message.readAt ? "Read" : "Sent"}` : ""}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form className="chat__form" onSubmit={submit}>
        <div className="chat__input">
          <label htmlFor="chat-input" className="visually-hidden">
            Write a message
          </label>
          <textarea
            id="chat-input"
            rows={1}
            value={text}
            maxLength={MAX_LENGTH}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            disabled={Boolean(error) && !conversation}
          />
          {text.length > MAX_LENGTH - 200 && (
            <span className="chat__count">
              {text.length}/{MAX_LENGTH}
            </span>
          )}
        </div>

        <button
          type="submit"
          className="btn btn--dark"
          disabled={sending || !text.trim() || !conversation}
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>

      {sendError && (
        <div className="notice notice--error chat__error" role="alert">
          {sendError}
        </div>
      )}
    </section>
  );
}