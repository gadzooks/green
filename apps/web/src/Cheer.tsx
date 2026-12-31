import { useState } from "react";

export const Heart = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500C3 14 2.500 9.500 3.800 6.900 5.500 3.500 10 3.600 12 7.300c2-3.700 6.500-3.800 8.200-.400 1.300 2.600.800 7.100-8.200 13.600Z" /></svg>;

interface Props {
  name: string;
  cheered: boolean;
  /** Says who it is for, where nothing around it does. */
  full?: boolean;
  /** Resolves once it has been sent. */
  onCheer: () => Promise<void>;
}

export function CheerButton({ name, cheered, full, onCheer }: Props) {
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    await onCheer();
    setBusy(false);
  };
  return (
    <button className={full ? "cheer" : "secondary cheer"} disabled={busy || cheered} aria-label={cheered ? `You cheered for ${name} today` : `Cheer for ${name}`} onClick={send}>
      <Heart />{cheered ? "Cheered today" : full ? `Cheer for ${name}` : "Cheer"}
    </button>
  );
}
