import { getPassword, CLOSED_MESSAGE } from "../../lib/admin-auth";
import { login } from "./actions";

// Показываем форму и ошибку по факту запроса, без пререндера.
export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ?? "/";
  const failed = params.error === "1";
  const password = getPassword();

  if (!password) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16">
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
          {CLOSED_MESSAGE}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16">
      <h1 className="text-2xl font-semibold">Вход в админку</h1>
      <p className="mt-2 text-sm text-zinc-600">
        Пароль один на всех, он живёт в переменной <code>ADMIN_PASSWORD</code>.
      </p>

      <form action={login} className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm">
          Пароль
          <input
            type="password"
            name="password"
            autoFocus
            required
            className="rounded-md border border-zinc-300 px-3 py-2 text-base"
          />
        </label>
        {failed && (
          <p role="alert" className="text-sm text-red-600">
            Пароль не подошёл.
          </p>
        )}
        <button
          type="submit"
          className="rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700"
        >
          Войти
        </button>
      </form>
    </main>
  );
}
