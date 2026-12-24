import { describe, expect, it } from "vitest";
import { summaryFault, warningFault } from "./sentences";

describe("summaryFault", () => {
  it.each([
    "Adds discount codes to checkout.",
    "Retries failed saves to survive deploys.",
    "Checkout now accepts discount codes.",
    "`parse(a, b)` now returns `null`.",
    "Moves `old` to `src/old.ts`.",
    "Raises the limit to 1.5 seconds.",
    "Removes a read-only flag.",
  ])("accepts %s", (text) => expect(summaryFault(text)).toBeUndefined());

  it.each([
    ["Adds codes, so checkout is cheaper.", /remove ","/],
    ["Adds codes - checkout is cheaper.", /remove "-"/],
    ["Adds codes \u2014 checkout is cheaper.", /remove "\u2014"/],
    ["Adds codes: cheaper checkout.", /remove ":"/],
    ["Adds codes (cheaper checkout).", /remove "\("/],
    ["Adds codes because checkout is dear.", /remove "because"/],
    ["Adds codes. Checkout is cheaper.", /one sentence/],
    ["Adds codes.\nCheckout now works.", /one sentence/],
    ["Adds codes to checkout", /full stop/],
    ["adds codes to checkout.", /capital letter/],
    ["This now adds codes.", /name the thing/],
    ["Stops the crash when the list is empty.", /remove "when"/],
    ["Checkout is updated now to codes.", /active voice/],
    ["Minor update to arithmetic.", /"Verb object\."/],
    ["Adds one two three four five six seven eight nine ten eleven twelve thirteen fourteen.", /15 words, the limit is 14/],
  ])("rejects %s", (text, reason) => expect(summaryFault(text)).toMatch(reason));
});

describe("warningFault", () => {
  it.each([
    "`subtract` will return a negative number.",
    "Checkout will fail if the code is empty.",
    "The line will render as a table row without a blank line above.",
    "Save will no longer retry.",
    "`old` will return `undefined` instead of `null`.",
    "The total will be negative.",
  ])("accepts %s", (text) => expect(warningFault(text)).toBeUndefined());

  it.each([
    ["The line follows the table with no blank line, so Markdown renders it as a table row.", /remove ","/],
    ["`cart.code` is optional - checkout will fail without a code.", /remove "-"/],
    ["Checkout may fail if the code is empty.", /"Object will effect\."/],
    ["Checkout fails if the code is empty.", /"Object will effect\."/],
    ["Checkout will fail when the code is empty.", /"Object will effect\."/],
    ["Checkout will fail if the code is empty without a total.", /"Object will effect\."/],
    ["If empty the code will fail.", /"Object will effect\."/],
    ["It will fail if the code is empty.", /name the thing/],
    ["The line will need a blank line above.", /not how to fix it/],
    ["The code will be ignored.", /active voice/],
  ])("rejects %s", (text, reason) => expect(warningFault(text)).toMatch(reason));
});
