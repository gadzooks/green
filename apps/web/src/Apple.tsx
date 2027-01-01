import { useEffect, useState } from "react";
import type { AppleProof, Client } from "./api.ts";
import { appCan, askApple } from "./native.ts";

/** Opens Apple's sheet, and hands over its answer. The logo is a letter that only Apple's own fonts have. */
export function AppleButton({ disabled = false, onProof, onProblem }: {
  disabled?: boolean;
  onProof: (proof: AppleProof) => void;
  onProblem: (problem: string | null) => void;
}) {
  const [asking, setAsking] = useState(false);
  const ask = async () => {
    setAsking(true);
    onProblem(null);
    const answer = await askApple();
    setAsking(false);
    // Closing the sheet is a choice, not a problem.
    if (!answer) return;
    if ("problem" in answer) return onProblem(answer.problem);
    onProof(answer);
  };
  return <button type="button" className="apple" disabled={disabled || asking} onClick={ask}><span aria-hidden="true">{"\uF8FF"}</span> Continue with Apple</button>;
}

/** For someone who joined by invitation: a way back in that needs nobody else. */
export function ProtectTree({ api }: { api: Client }) {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    api.me().then((me) => me.kind === "ok" && setLinked(me.data.apple));
  }, [api]);

  const link = async (proof: AppleProof) => {
    const result = await api.linkApple(proof);
    if (result.kind === "ok") return setLinked(true);
    setProblem(result.kind === "failed" ? result.message : "Your token no longer works");
  };

  if (linked === null) return null;
  if (linked) return <p role="status">Your tree is protected. On a new iPhone, install FitGrove and choose Continue with Apple to get it back.</p>;
  if (!appCan("apple")) return null;
  return (
    <>
      <h2>Protect your tree with Apple</h2>
      <p>If you lose this phone, your Apple Account can bring your tree back. FitGrove gets no name or email from Apple.</p>
      <p role="alert">{problem}</p>
      <AppleButton onProof={link} onProblem={setProblem} />
    </>
  );
}
