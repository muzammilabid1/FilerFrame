import { createClient, getAccessToken } from "@base44/sdk";
import { getAppParams } from "@/lib/app-params";

let client;
function getClient() {
  if (typeof window === "undefined")
    throw new Error("The browser SDK must only be called from effects, queries, or event handlers.");
  if (!client) {
    const params = getAppParams();
    if (!params.appId) throw new Error("Set NEXT_PUBLIC_BASE44_APP_ID in .env.local, then restart Next.js.");
    if (new URLSearchParams(window.location.search).get("clear_access_token") === "true") {
      window.localStorage.removeItem("base44_access_token");
      window.localStorage.removeItem("token");
    }
    client = createClient({
      ...params,
      token: getAccessToken() || undefined,
      serverUrl: "https://base44.app",
      // Capability-link URLs must not enter automatic SDK analytics events.
      analytics: { enabled: false },
    });
  }
  return client;
}

// Delay SDK creation until a method runs after hydration. Importing entity
// adapters during SSR must not read browser storage or share a visitor session.
function lazyModule(keys = []) {
  return new Proxy(function () {}, {
    get(_, key) {
      return key === "then" ? undefined : lazyModule([...keys, key]);
    },
    apply(_, _receiver, args) {
      let owner = getClient();
      for (const key of keys.slice(0, -1)) owner = owner[key];
      return Reflect.apply(owner[keys.at(-1)], owner, args);
    },
  });
}
export const base44 = lazyModule();
