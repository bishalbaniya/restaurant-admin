import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { mount, Field, Button, Save, Load } from "./components/ui";
import type { Portfolio, BusinessProfile } from "./types/api";
import { api } from "./api/core/client";
const path = "platform/restaurants/";
type Detail = {
  profile: BusinessProfile;
  staff: {
    user__username: string;
    role: string;
    branch__name: string | null;
  }[];
  branches: { name: string; phone: string; address: string }[];
  activity: { timestamp: string; actor__username: string; action: string }[];
};
function TenantDetail({ id }: { id: number }) {
  const resource = path + id + "/";
  const query = useQuery({
    queryKey: ["profile", id],
    queryFn: () => api<Detail>(resource),
  });
  return (
    <Load query={query}>
      {(d) => (
        <div className="stack">
          {["logo", "cover", "payment_qr"].map(
            (k) =>
              d.profile[k] && (
                <img className="preview" key={k} src={d.profile[k]} alt={k} />
              ),
          )}
          {d.profile.gallery.map((row) => (
            <img key={row.id} className="preview" src={row.url} alt="Gallery" />
          ))}
          <Save
            path={resource}
            label="Apply correction"
            values={{ confirm: "correct" }}
            confirmText="Apply and audit these profile corrections?"
          >
            {[
              "name",
              "legal_name",
              "pan",
              "vat",
              "description",
              "address",
              "phone",
              "email",
            ].map((k) => (
              <Field
                key={k}
                name={k}
                defaultValue={d.profile[k]}
                required={k === "name"}
              />
            ))}
            <Field name="reason" title="Reason for correction" />
          </Save>
          <h3>Branches</h3>
          {d.branches.map((b, i) => (
            <p key={i}>
              {b.name} · {b.address} {b.phone}
            </p>
          ))}
          <h3>Staff</h3>
          {d.staff.map((u) => (
            <p key={u.user__username}>
              {u.user__username} · {u.role} · {u.branch__name || "Restaurant"}
            </p>
          ))}
          <h3>Recent activity</h3>
          {d.activity.map((a, i) => (
            <small key={i}>
              {new Date(a.timestamp).toLocaleString()} · {a.actor__username} ·{" "}
              {a.action}
            </small>
          ))}
        </div>
      )}
    </Load>
  );
}
function PortfolioView({ audit = false }) {
  const [detail, show] = useState<number>();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["portfolio", page],
    queryFn: () => api<Portfolio>(path + "?page=" + page),
  });
  return (
    <Load query={query}>
      {(data) =>
        audit ? (
          <div className="card overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Operator</th>
                  <th>Action</th>
                  <th>Restaurant ID</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((l, i) => (
                  <tr key={i}>
                    <td>{new Date(l.timestamp).toLocaleString()}</td>
                    <td>{l.actor__username}</td>
                    <td>{l.action}</td>
                    <td>{l.target_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="row">
              <strong>{data.count} restaurants</strong> Page {page} of{" "}
              {data.pages}
              <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button
                disabled={page >= data.pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
            <div className="grid-cards">
              {data.results.map((r) => (
                <article className="stack card" key={r.id}>
                  <div className="row">
                    <h2>{r.name}</h2>
                    <span className="badge">{r.status}</span>
                  </div>
                  <Button
                    onClick={() => show(detail === r.id ? undefined : r.id)}
                  >
                    {detail === r.id ? "Close details" : "Restaurant details"}
                  </Button>
                  {detail === r.id && <TenantDetail id={r.id} />}
                  <p>
                    {r.legal_name} {r.phone}
                  </p>
                  <small>
                    {r.setup ? "Setup complete" : "Awaiting setup"} •{" "}
                    {r.orders_today} orders today • {r.staff} staff •{" "}
                    {r.branches.join(", ")}
                  </small>
                  <small>
                    Last sign in{" "}
                    {r.latest ? new Date(r.latest).toLocaleString() : "never"}
                  </small>
                  <div className="row">
                    {(["ACTIVE", "SUSPENDED"] as const)
                      .filter((s) => s !== r.status)
                      .map((action) => (
                        <Save
                          key={action}
                          path={path}
                          values={{ tenant: r.id, action }}
                          label={action === "ACTIVE" ? "Activate" : "Suspend"}
                          confirmText={"Set " + r.name + " to " + action + "?"}
                        />
                      ))}
                  </div>
                  <details>
                    <summary>Administrators ({r.owners.length})</summary>
                    {r.owners.map((o) => (
                      <section key={o.id} className="stack card">
                        <strong>
                          {o.username} {o.change && " • Password change due"}
                        </strong>
                        <Save
                          path={path}
                          label="Reset password"
                          values={{
                            tenant: r.id,
                            owner: o.id,
                            action: "reset",
                          }}
                        >
                          <Field
                            type="password"
                            minLength={12}
                            name="password"
                            title="Temporary password"
                            autoComplete="new-password"
                          />
                        </Save>
                        <Save
                          path={path}
                          label={o.active ? "Revoke sessions" : "Unlock"}
                          confirmText={"Update access for " + o.username + "?"}
                          values={{
                            tenant: r.id,
                            owner: o.id,
                            action: o.active ? "revoke" : "unlock",
                          }}
                        />
                      </section>
                    ))}
                  </details>
                  <details>
                    <summary>Devices ({r.devices.length})</summary>
                    {r.devices.map((d) => (
                      <div className="row" key={d.id}>
                        {d.label}
                        {d.revoked ? (
                          " • Revoked"
                        ) : (
                          <Save
                            path={path}
                            label="Revoke"
                            confirmText="Revoke this device?"
                            values={{
                              tenant: r.id,
                              device: d.id,
                              action: "revoke_device",
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </details>
                </article>
              ))}
            </div>
          </>
        )
      }
    </Load>
  );
}
function Health() {
  const query = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ ready: boolean }>(path + "?health=1"),
    refetchInterval: 15000,
  });
  return (
    <article className="card stack">
      <h2>API readiness</h2>
      <Load query={query}>
        {(data) => (
          <p>
            {data.ready
              ? "Database and cache are reachable"
              : "Service unavailable"}
          </p>
        )}
      </Load>
      <small>Checks every 15 seconds</small>
    </article>
  );
}
mount({
  pages: () => ({
    Restaurants: <PortfolioView />,
    Provision: (
      <section className="card">
        <Save
          path={path}
          values={{ action: "create" }}
          label="Create restaurant"
          done={() => location.assign("/restaurants")}
        >
          <Field title="Restaurant name" name="name" />
          <Field title="Owner username" name="username" />
          <Field
            title="Temporary password"
            name="password"
            minLength={12}
            type="password"
            autoComplete="new-password"
          />
        </Save>
      </section>
    ),
    Health: <Health />,
    Audit: <PortfolioView audit />,
  }),
});
