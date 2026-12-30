import workerUrl from "./worker.ts?worker&url";

interface Policy {
  createScriptURL(url: string): string;
}
interface Factory {
  createPolicy(name: string, rules: Policy): Policy;
}

// The page forbids turning text into code. This is the only exception, and it accepts a single address.
const factory = (window as { trustedTypes?: Factory }).trustedTypes;
const policy = factory?.createPolicy("reader", {
  createScriptURL(url) {
    if (url !== workerUrl) throw new TypeError("not the reader");
    return url;
  },
});

/** Starts the script that reads the history. The server's policy for it allows no network access. */
export const startReader = (): Worker =>
  new Worker(policy ? policy.createScriptURL(workerUrl) : workerUrl, { type: "module" });
