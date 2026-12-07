import { headers } from "next/headers";
import AdminBody from "./body";

// Читаем заголовки запроса на каждый запрос, без пререндера.
export const instant = false;

export default async function AdminPage() {
  const store = await headers();
  return (
    <AdminBody
      authorization={store.get("authorization")}
      cookie={store.get("cookie")}
    />
  );
}
