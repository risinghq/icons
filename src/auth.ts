interface Environment {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB: {
    prepare(sql: string): {
      bind(...values: (string | number)[]): {
        first(): Promise<unknown>;
        run(): Promise<unknown>;
      };
    };
  };
  LOGIN_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const lifetime = 7 * 24 * 3600;
const cookie = "__Host-icons";

export async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).toHex();
}

function respond(body: string, status: number, extra: Record<string, string> = {}) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy":
        "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
}

function redirect(path: string, token: string) {
  return respond("", 303, {
    Location: path,
    "Set-Cookie":
      cookie +
      "=" +
      token +
      "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
      (token ? lifetime : 0),
  });
}

async function login(request: Request, env: Environment, form: string) {
  const attempt = await env.LOGIN_LIMIT.limit({
    key: request.headers.get("cf-connecting-ip") ?? "local",
  });
  if (!attempt.success)
    return respond(form.replace("<!--error-->", "Too many attempts. Try again in a minute."), 429);
  if (
    !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
    Number(request.headers.get("content-length") ?? Infinity) > 2048
  )
    return respond("Invalid form", 400);

  const data = new URLSearchParams(await request.text());
  const username = data.get("username")?.trim() ?? "";
  const password = data.get("password") ?? "";
  const account = await env.DB.prepare(
    "SELECT username FROM accounts WHERE username=? AND verifier=?",
  )
    .bind(username, await digest(password))
    .first();
  if (!account || !password)
    return respond(
      form.replace("<!--error-->", "Check your username and password and try again."),
      401,
    );

  const token = crypto.getRandomValues(new Uint8Array(32)).toHex();
  const now = Date.now();
  await env.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(now).run();
  await env.DB.prepare("INSERT INTO sessions(digest,username,expires) VALUES (?,?,?)")
    .bind(await digest(token), username, now + lifetime * 1000)
    .run();
  return redirect("/", token);
}

export async function serve(
  request: Request,
  env: Environment,
  pages: { login: string; studio: string },
) {
  const url = new URL(request.url);
  const path = url.pathname;
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return respond("Forbidden", 403);
    if (path === "/login") return login(request, env, pages.login);
    if (path === "/logout") {
      if (token)
        await env.DB.prepare("DELETE FROM sessions WHERE digest=?")
          .bind(await digest(token))
          .run();
      return redirect("/login", "");
    }
  }

  const drawing = /^\/(?:drawings|proofs)\/\d+\.json$/.test(path);
  if (request.method !== "GET" || (!drawing && path !== "/" && path !== "/login"))
    return respond("Not found", 404);
  const signedIn =
    token &&
    (await env.DB.prepare("SELECT username FROM sessions WHERE digest=? AND expires>?")
      .bind(await digest(token), Date.now())
      .first());
  if (drawing) {
    if (!signedIn) return respond("Sign in again", 401);
    const asset = await env.ASSETS.fetch(request);
    if (!asset.ok) return respond("Drawing unavailable", 404);
    return new Response(asset.body, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  if (signedIn)
    return path === "/" ? respond(pages.studio, 200) : respond("", 303, { Location: "/" });
  return path === "/login" ? respond(pages.login, 200) : redirect("/login", "");
}
