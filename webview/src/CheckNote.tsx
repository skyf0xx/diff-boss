import type { Check } from "../../src/contract";
import { Icon } from "./Icon";
import { withCode } from "./Summary";

export function CheckNote({ check }: { check: Check }) {
  return (
    <div className={check.line === undefined ? "check" : "check check-on-line"} role="note">
      <Icon name="warning" />
      <span>
        <span className="sr-only">Check: </span>
        {withCode(check.text)}
      </span>
    </div>
  );
}
