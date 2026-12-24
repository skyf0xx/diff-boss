import type { Check } from "../../src/contract";
import { withCode } from "./Summary";

export function CheckNote({ check }: { check: Check }) {
  return (
    <div className={check.line === undefined ? "check" : "check check-on-line"} role="note">
      <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 2.2 16.4 15.4H1.6Z" />
        <path d="M9 7v4M9 13.2v.1" />
      </svg>
      <span>
        <span className="sr-only">Check: </span>
        {withCode(check.text)}
      </span>
    </div>
  );
}
