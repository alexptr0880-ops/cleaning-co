"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { useState, type ReactNode } from "react";

/**
 * Провайдер Convex. Пока переменная с адресом базы пуста, приложение
 * рисуется обычным серверным приложением и работает без Convex.
 * Клиент создаётся лениво и только в браузере: конструктор вызывает
 * Math.random(), который нельзя вычислять при пререндере.
 */
export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const [client] = useState<ConvexReactClient | null>(() =>
    url && typeof window !== "undefined" ? new ConvexReactClient(url) : null,
  );

  if (!client) return <>{children}</>;
  return <ConvexProvider client={client}>{children}</ConvexProvider>;
}
