// app/routes/webhooks.app.uninstalled.tsx
//
// Shopify → Remix when the merchant uninstalls the app.
// 1. Deletes the stored offline session so a stale access token
//    isn't reused if the merchant later reinstalls.
// 2. Tells the tdc backend (signed with X-API-KEY): the brand's store
//    connection is marked disconnected and tdc stops creating codes
//    for this shop. If that call fails we return 500 so Shopify retries
//    (the backend side is idempotent; the session is already gone).
import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate, sessionStorage } from "../shopify.server";
import { notifyUninstalledToBackend } from "../services/partner.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`[webhooks.app.uninstalled] ${topic} for ${shop}`);

  if (session) {
    try {
      await sessionStorage.deleteSession(session.id);
      console.log(
        `[webhooks.app.uninstalled] deleted session ${session.id} for ${shop}`
      );
    } catch (err) {
      console.error(
        `[webhooks.app.uninstalled] failed to delete session for ${shop}:`,
        (err as Error).message
      );
    }
  } else {
    console.warn(
      `[webhooks.app.uninstalled] no session found for ${shop} (already cleaned up?)`
    );
  }

  try {
    await notifyUninstalledToBackend({ shop });
  } catch (err) {
    console.error(
      `[webhooks.app.uninstalled] backend notice failed for ${shop}:`,
      (err as Error).message
    );
    return new Response("Backend notice failed", { status: 500 });
  }

  return new Response(null, { status: 200 });
};
