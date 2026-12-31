import { useState } from "react";
import { inviteLink } from "./api.ts";

export interface Invite {
  code: string;
  name: string;
}

/** A new invitation, ready to send. Its code can't be shown again. */
export function SendInvitation({ invite }: { invite: Invite }) {
  const [copied, setCopied] = useState(false);
  const send = async () => {
    const text = `Grow a tree with me on FitGrove! Open this link to join: ${inviteLink(location.origin, invite.code)}`;
    if (navigator.share) return navigator.share({ text }).catch(() => {}); // Closing the share sheet also rejects.
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };
  return (
    <div className="invite" role="status">
      <p>Send {invite.name} this invitation. The link joins for them. It works once, within 2 days, and won't be shown again.</p>
      <output>{invite.code}</output>
      <button onClick={send}>{copied ? "Copied" : "Send invitation"}</button>
    </div>
  );
}
