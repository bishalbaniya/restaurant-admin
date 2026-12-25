import "./style.css";
import {
  useEffect,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
  useMutation,
} from "@tanstack/react-query";
import {
  RouterProvider,
  createRouter,
  createRootRoute,
  createRoute,
  Link,
  useLocation,
} from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, connect } from "../../api/core/client";
import type { Session } from "../../types/api";

export function Field({ title, ...props }: ComponentProps<"input">) {
  return (
    <label>
      {title || props.name?.replaceAll("_", " ")}
      <input required {...props} />
    </label>
  );
}
export function Button(props: ComponentProps<"button">) {
  return <button className="btn-primary" {...props} />;
}
export function Notice({ error }: { error?: Error | null }) {
  return error ? (
    <div role="alert" className="notice error">
      {error.message}
    </div>
  ) : null;
}
export function Load<T>({
  query,
  children,
}: {
  query: { data: T | undefined; error: Error | null };
  children: (data: T) => ReactNode;
}) {
  return query.error ? (
    <Notice error={query.error} />
  ) : query.data === undefined ? (
    <p role="status">Loading…</p>
  ) : (
    children(query.data)
  );
}
export function Save({
  path,
  values = {},
  children,
  label,
  done,
  confirmText,
}: {
  path: string;
  values?: object;
  children?: ReactNode;
  label: string;
  done?: (result: unknown) => void;
  confirmText?: string;
}) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const data = new FormData(form);
      for (const [k, v] of Object.entries(values)) data.set(k, String(v));
      for (const [k, v] of data)
        if (v instanceof File && !v.size) data.delete(k);
      const result = await api(path, data);
      form.reset();
      done?.(result);
      await client.invalidateQueries();
    },
  });
  return (
    <form
      className={children ? "stack" : "row"}
      onChange={() => {
        if (!mutation.isPending) mutation.reset();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!mutation.isPending && (!confirmText || confirm(confirmText)))
          mutation.mutate(e.currentTarget);
      }}
    >
      {children}
      <Notice error={mutation.error} />
      <Button disabled={mutation.isPending}>
        {mutation.isPending ? "Saving…" : label}
      </Button>
      {mutation.isSuccess && children && <small role="status">Saved</small>}
    </form>
  );
}
function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 36 36"
        width="36"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <path d="M3 26h30M5 22a13 13 0 0 1 26 0H5ZM16 5h4M18 5v4M9 30h18" />
      </svg>
      Baresto
    </div>
  );
}
function Login() {
  const schema = z.object({
    username: z.string().trim().min(1),
    password: z.string().min(1),
    code: z.string().regex(/^\d{6}$/),
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <form
      className="login stack card"
      onSubmit={handleSubmit(async (values) => {
        try {
          await api("browser/session/", {
            ...values,
            action: "login",
            portal: "admin",
          });
          location.replace("/");
        } catch (error) {
          setError("root", { message: String(error) });
        }
      })}
    >
      <Brand />
      <h1>Platform administration</h1>
      <Field
        title="Username"
        autoComplete="username"
        {...register("username")}
      />
      <Field
        title="Password"
        type="password"
        autoComplete="current-password"
        {...register("password")}
      />
      {
        <Field
          title="Authenticator code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          {...register("code")}
        />
      }
      {Object.keys(errors).length > 0 && (
        <div role="alert" className="notice error">
          {errors.root?.message || "Check your credentials."}
        </div>
      )}
      <Button disabled={isSubmitting}>Sign in</Button>
    </form>
  );
}
export function Password() {
  return (
    <Save
      path="browser/session/"
      values={{ action: "password" }}
      label="Change password"
      done={() => location.replace("/")}
    >
      <Field title="Current password" type="password" name="old_password" />
      <Field title="New password" type="password" name="new_password1" />
      <Field title="Repeat new password" type="password" name="new_password2" />
    </Save>
  );
}
type Portal = {
  pages: (user: Session) => Record<string, ReactNode>;
};
function Workspace({ user, pages }: Portal & { user: Session }) {
  const client = useQueryClient();
  const route = useLocation().pathname.slice(1);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (user.role === "platform")
      return connect(
        "platform",
        () =>
          void client.invalidateQueries({
            predicate: (q) =>
              ["portfolio", "profile"].includes(String(q.queryKey[0])),
          }),
        setLive,
      );
  }, [user.branch, user.role, client]);
  if (!user.role)
    return (
      <>
        <Login />
      </>
    );
  const sections: Record<string, ReactNode> =
    user.role !== "platform"
      ? { "Wrong portal": <p>Sign out and use the correct portal.</p> }
      : user.change
        ? { "Change password": <Password /> }
        : pages(user);
  const names = Object.keys(sections);
  const current = names.find((n) => n.toLowerCase() === route) || names[0];
  return (
    <>
      <header className="topbar">
        <div className="shell">
          {user.logo ? (
            <div className="brand">
              <img src={user.logo} width="36" alt="" />
              {user.restaurant}
            </div>
          ) : (
            <Brand />
          )}
          <div className="identity">
            <div>
              {user.username}
              <small>
                {user.location || user.role}{" "}
                {user.branch && (live ? " • Live" : " • Reconnecting")}
              </small>
            </div>
            <Save
              label="Sign out"
              path="browser/session/"
              values={{ action: "logout" }}
              done={() => location.replace("/")}
            />
          </div>
          {names.length > 1 && (
            <nav>
              {names.map((n) => (
                <Link
                  key={n}
                  to={"/" + n.toLowerCase()}
                  aria-current={n === current ? "page" : undefined}
                >
                  {n}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main className="workspace shell stack">
        <small>{user.restaurant || "Platform administration"}</small>
        <h1>{current}</h1>
        {sections[current]}
      </main>
    </>
  );
}
export function mount(props: Portal) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchInterval: 30000 },
      mutations: { retry: false, networkMode: "always" },
    },
  });
  function App() {
    const session = useQuery({
      queryKey: ["session"],
      queryFn: async () => {
        const state = await api<Session>("browser/session/");
        const before = client.getQueryData<Session>(["session"]);
        if (
          before &&
          ["username", "role", "employee", "branch"].some(
            (k) => before[k as keyof Session] !== state[k as keyof Session],
          )
        ) {
          client.removeQueries({
            predicate: (q) => q.queryKey[0] !== "session",
          });
        }
        return state;
      },
    });
    return (
      <Load query={session}>
        {(user) => (
          <Workspace
            key={[user.username, user.employee, user.branch, user.role].join(
              "-",
            )}
            {...props}
            user={user}
          />
        )}
      </Load>
    );
  }
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: "$",
    component: App,
  });
  const router = createRouter({ routeTree: root.addChildren([route]) });
  createRoot(document.getElementById("root")!).render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
