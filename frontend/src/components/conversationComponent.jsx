import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSession } from "../services/sessionService";
import { startConversation } from "../services/messageService";

export default function Conversation({ animalId, animalName }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const session = getSession();
  const role = session?.user.role;

  // Staff and admins don't start conversations. They reply to adopters.
  if (role && role !== "adopter") return null;

  const handleClick = async () => {
    if (!session) {
      navigate("/login");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const { conversationId } = await startConversation({ animalId });
      navigate(`/messages?c=${conversationId}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn btn--ghost" onClick={handleClick} disabled={busy}>
        {busy ? "Opening..." : `Ask about ${animalName}`}
      </button>

      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
    </>
  );
}