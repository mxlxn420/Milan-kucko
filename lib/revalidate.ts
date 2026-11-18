import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { submitToIndexNow } from "@/lib/indexnow";

// A főoldal és a galéria statikusan, CDN-ről szolgálódik ki –
// minden admin mentés után frissíteni kell őket, hogy a változás azonnal látszódjon.
export function revalidatePublicPages() {
  revalidatePath("/");
  revalidatePath("/galeria");

  // A válasz elküldése után értesítjük a keresőket (IndexNow) a frissült oldalakról.
  after(async () => {
    await submitToIndexNow(["/", "/galeria"]);
  });
}
