import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useMutation,
} from "@tanstack/react-query";
import type { paths } from "./types/api/v2";
import "./components/ui/style.css";
type Routes = paths["/api/v2/platform/restaurants"];
type Portfolio = Routes["get"]["responses"][200]["content"]["application/json"];
type Detail =
  paths["/api/v2/platform/restaurants/{id}"]["get"]["responses"][200]["content"]["application/json"];
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const configuredStaffOrigin =
  import.meta.env.VITE_RESTAURANT_ORIGIN ||
  (import.meta.env.DEV ? "http://127.0.0.1:5173" : "");
const staffOrigin = (() => {
  if (!import.meta.env.DEV || !configuredStaffOrigin)
    return configuredStaffOrigin;
  const url = new URL(configuredStaffOrigin);
  if (
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
    !["localhost", "127.0.0.1"].includes(location.hostname)
  )
    url.hostname = location.hostname;
  return url.origin;
})();
const panel = "bg-white border border-slate-900/10 rounded-xl p-5 grid gap-4";
const primary =
  "rounded-lg bg-blue-700 text-white px-4 py-3 disabled:opacity-50";
const field = "block w-full bg-white p-3 rounded-lg border border-slate-900/25";
async function request<T>(
  path: string,
  body?: object,
  method = body ? "POST" : "GET",
): Promise<T> {
  const res = await fetch("/api/v2/platform/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      res.status === 401
        ? "Sign in with your administrator username and password."
        : res.status === 429
          ? "Too many attempts. Try again in a minute."
          : res.status === 409
            ? await res.text()
            : res.status === 400
              ? "Check the form fields."
              : "Request failed. Refresh before retrying.",
    );
  return res.json();
}
function Input({
  name,
  label,
  type = "text",
  value,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string;
}) {
  return (
    <label>
      {label}
      <input
        className={field}
        name={name}
        type={type}
        required
        defaultValue={value}
        autoComplete={
          label === "Username"
            ? "username"
            : label === "Password"
              ? "current-password"
              : type === "password"
                ? "new-password"
                : "off"
        }
        minLength={
          name === "password" && label.startsWith("Temporary") ? 12 : 1
        }
        pattern={name === "slug" ? "[a-z0-9]+(-[a-z0-9]+)*" : undefined}
      />
    </label>
  );
}
function App() {
  const [q, search] = useState(""),
    [status, filter] = useState(""),
    [offset, page] = useState(0),
    [id, select] = useState(""),
    [action, choose] = useState("");
  const params = new URLSearchParams({
    q,
    offset: String(offset),
    ...(status ? { status } : {}),
  });
  const list = useQuery({
    queryKey: ["restaurants", q, status, offset],
    placeholderData: (prev) => prev,
    queryFn: () => request<Portfolio>("restaurants?" + params),
    refetchInterval: 60000,
  });
  type Activity =
    paths["/api/v2/platform/activity"]["get"]["responses"][200]["content"]["application/json"];
  const activity = useQuery({
    queryKey: ["activity"],
    queryFn: () => request<Activity>("activity"),
    enabled: list.isSuccess,
    refetchInterval: 60000,
  });
  const detail = useQuery({
    queryKey: ["restaurant", id],
    enabled: !!id && list.isSuccess,
    queryFn: () => request<Detail>("restaurants/" + id),
  });
  const save = useMutation({
    mutationFn: ({
      path,
      data,
      method,
    }: {
      path: string;
      data?: object;
      method?: string;
    }) => request<{ id?: string }>(path, data, method),
    onSuccess: async (result, input) => {
      choose("");
      if (input.path === "session") {
        select("");
        search("");
        filter("");
        page(0);
        window.location.reload();
        return;
      }
      if (result.id) {
        select(result.id);
        search("");
        filter("");
        page(0);
      }
      await client.invalidateQueries();
    },
  });
  function submit(path: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.currentTarget));
      if (path.startsWith("restaurants/")) {
        if (["ACTIVE", "SUSPENDED"].includes(action)) {
          data.action = "status";
          data.status = action;
        } else data.action = action;
      }
      save.mutate({ path, data });
    };
  }
  const expired = [list.error, detail.error, save.error].some((e) =>
    e?.message.startsWith("Sign in"),
  );
  const error = save.error || detail.error || list.error;
  const message = error && (
    <p role="alert" className="text-red-800">
      {error.message}
    </p>
  );
  const p = detail.data?.profile;
  return (
    <main className="shell workspace grid gap-5 platform">
      <header className="flex items-center justify-between border-b border-gray-200 pb-5">
        <strong className="admin-brand">Restaurant administration</strong>
        {list.data && !expired && (
          <button
            disabled={save.isPending}
            onClick={() => save.mutate({ path: "session", method: "DELETE" })}
          >
            Sign out
          </button>
        )}
      </header>
      {expired ? (
        <form
          className={panel + " admin-login max-w-sm mx-auto w-full mt-12"}
          onSubmit={submit("session")}
        >
          <h1>Admin sign in</h1>
          <Input name="username" label="Username" />
          <Input name="password" label="Password" type="password" />
          {save.error && message}
          <button className={primary} disabled={save.isPending}>
            Sign in
          </button>
        </form>
      ) : (
        <>
          {message}
          {error && (
            <button
              onClick={() => {
                save.reset();
                void client.invalidateQueries();
              }}
            >
              Refresh
            </button>
          )}
          {!list.data && !error && <p>Loading restaurants…</p>}
          {list.data && (
            <>
              <div className="flex justify-between items-center flex-wrap gap-3">
                <h1>Restaurants</h1>
                <button
                  className={primary}
                  onClick={() => {
                    select("");
                    choose("create");
                    save.reset();
                  }}
                >
                  Add restaurant
                </button>
              </div>
              {activity.data && (
                <details className={panel}>
                  <summary className="cursor-pointer">
                    Activity · {activity.data.usage.sessions} sessions ·{" "}
                    {activity.data.usage.employees} staff
                  </summary>
                  {activity.data.events.map((e) => (
                    <p key={e.id} className="py-2 border-b border-gray-200">
                      {new Date(e.created).toLocaleString()} · {e.username} ·{" "}
                      {e.slug ?? "Platform"} · {e.action} {e.reason}
                    </p>
                  ))}
                </details>
              )}
              {activity.isError && (
                <button onClick={() => activity.refetch()}>
                  Activity unavailable. Retry
                </button>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 overflow-hidden rounded-xl bg-white border border-gray-200">
                {Object.entries(list.data.counts).map(([key, n]) => (
                  <button
                    key={key}
                    aria-pressed={
                      status === (key === "total" ? "" : key.toUpperCase())
                    }
                    className="grid text-left capitalize p-5 gap-1 border-r border-gray-100"
                    onClick={() => {
                      filter(key === "total" ? "" : key.toUpperCase());
                      page(0);
                    }}
                  >
                    {key}
                    <strong className="text-2xl">{n}</strong>
                  </button>
                ))}
              </div>
              {action === "create" && (
                <form className={panel} onSubmit={submit("restaurants")}>
                  <h2>New pending restaurant</h2>
                  <Input name="name" label="Restaurant name" />
                  <Input name="slug" label="Identifier (e.g. mountain-cafe)" />
                  <Input name="username" label="Administrator username" />
                  <Input
                    name="password"
                    label="Temporary password · 12 characters minimum"
                    type="password"
                  />
                  <button disabled={save.isPending} className={primary}>
                    Create restaurant
                  </button>
                  <button type="button" onClick={() => choose("")}>
                    Cancel
                  </button>
                </form>
              )}
              <div
                className={
                  id
                    ? "grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-5 items-start"
                    : "grid gap-5"
                }
              >
                <section className={panel}>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                    <input
                      aria-label="Find restaurants"
                      className={field}
                      placeholder="Search name or identifier"
                      value={q}
                      maxLength={100}
                      onChange={(e) => {
                        search(e.target.value);
                        page(0);
                      }}
                    />
                    <select
                      className={field}
                      aria-label="Status"
                      value={status}
                      onChange={(e) => {
                        filter(e.target.value);
                        page(0);
                      }}
                    >
                      <option value="">All statuses</option>
                      {["ACTIVE", "PENDING", "SUSPENDED"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </div>
                  {!list.data.rows.length && <p>No matching restaurants</p>}
                  {list.data.rows.map((r) => (
                    <button
                      key={r.id}
                      className={
                        "grid gap-1 text-left border-b border-gray-200 py-3 px-2 rounded-lg hover:bg-gray-50 " +
                        (id === r.id ? "bg-blue-50" : "")
                      }
                      onClick={() => {
                        select(r.id);
                        choose("");
                        save.reset();
                      }}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <strong>{r.name}</strong>
                        <span className="status-tag" data-status={r.status}>
                          {r.status}
                        </span>
                      </span>
                      <span className="text-sm text-gray-600">
                        {r.slug} · {r.branches} branches · {r.staff} staff
                      </span>
                    </button>
                  ))}
                  <div className="flex justify-between">
                    <button
                      disabled={!offset}
                      onClick={() => page(offset - 25)}
                    >
                      Previous
                    </button>
                    <button
                      disabled={!list.data.more}
                      onClick={() => page(offset + 25)}
                    >
                      Next
                    </button>
                  </div>
                </section>
                {p && detail.data && (
                  <section className={panel} key={id}>
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-2xl">{p.name}</h2>
                      <button
                        onClick={() => {
                          select("");
                          choose("");
                        }}
                      >
                        Close
                      </button>
                    </div>
                    {staffOrigin && (
                      <a
                        className="text-blue-700 underline underline-offset-4"
                        target="_blank"
                        rel="noreferrer"
                        href={staffOrigin}
                      >
                        Open staff sign-in
                      </a>
                    )}
                    <p>
                      {p.slug} · {p.status} ·{" "}
                      {p.setup ? "Setup complete" : "Setup pending"}
                    </p>
                    <p>
                      {[p.legal_name, p.pan, p.address, p.email, p.phone]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <details>
                      <summary>
                        Branches · {detail.data.branches.length}
                      </summary>
                      {detail.data.branches.map((b) => (
                        <p key={b.id}>{b.name}</p>
                      ))}
                    </details>
                    <details>
                      <summary>Staff · {detail.data.staff.length}</summary>
                      {detail.data.staff.map((s) => (
                        <p key={s.id}>
                          {s.username} · {s.role} · {s.branch || "All branches"}
                        </p>
                      ))}
                    </details>
                    <select
                      aria-label="Manage restaurant"
                      className={field}
                      value={action}
                      onChange={(e) => {
                        choose(e.target.value);
                        save.reset();
                      }}
                    >
                      <option value="">Manage restaurant…</option>
                      {p.status !== "ACTIVE" && (
                        <option value="ACTIVE">Activate</option>
                      )}
                      {p.status !== "SUSPENDED" && (
                        <option value="SUSPENDED">Suspend</option>
                      )}
                      <option value="revoke">Revoke all staff sessions</option>
                      <option value="correct">Correct name</option>
                      <option value="reset">
                        Reset administrator password
                      </option>
                    </select>
                    {action && (
                      <form
                        key={action}
                        className="grid gap-3"
                        onSubmit={submit("restaurants/" + id)}
                      >
                        {action === "correct" && (
                          <Input
                            name="name"
                            label="Restaurant name"
                            value={p.name}
                          />
                        )}
                        {action === "reset" && (
                          <>
                            <select
                              className={field}
                              name="employee"
                              required
                              aria-label="Administrator"
                            >
                              {detail.data.staff
                                .filter((s) => s.role === "admin")
                                .map((s) => (
                                  <option value={s.id} key={s.id}>
                                    {s.username}
                                  </option>
                                ))}
                            </select>
                            <Input
                              type="password"
                              name="password"
                              label="Temporary password · 12 characters minimum"
                            />
                          </>
                        )}
                        <Input name="reason" label="Reason for audit log" />
                        <button disabled={save.isPending} className={primary}>
                          Confirm change
                        </button>
                      </form>
                    )}
                    <strong>Recent activity</strong>
                    {detail.data.audit.map((a, i) => (
                      <p key={i}>
                        {a.username} · {a.action} ·{" "}
                        {new Date(a.created).toLocaleString()}
                        <br />
                        {a.reason}
                      </p>
                    ))}
                  </section>
                )}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
);
