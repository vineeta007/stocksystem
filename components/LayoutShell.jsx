"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";

export default function LayoutShell({ children }) {
  const pathname = usePathname();
  const isLoginPage = pathname.startsWith("/login");
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;
    const load = () => {
      fetch("/api/products")
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          const list = (json.data || [])
            .filter((p) => {
              const qty = p.quantity ?? 0;
              return qty === 0 || qty <= (p.minStock ?? 0);
            })
            .map((p) => ({
              id: p._id,
              name: p.name,
              quantity: p.quantity ?? 0,
              minStock: p.minStock ?? 0,
              out: (p.quantity ?? 0) === 0,
            }));
          setAlerts(list);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isLoginPage]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const outCount = alerts.filter((a) => a.out).length;

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "#f5f5f5" }}>
      <Sidebar />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{
          height: 48,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          padding: "0 20px",
          background: "#f2efe8",
          borderBottom: "1px solid #ddd6c8",
          position: "relative",
          zIndex: 40,
        }}>
          <button
            onClick={() => setOpen((v) => !v)}
            title="Stock alerts"
            style={{
              position: "relative",
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "1px solid #ddd6c8",
              background: open ? "#e9e4d9" : "#ffffff",
              cursor: "pointer",
              fontSize: 17,
              lineHeight: 1,
            }}
          >
            🔔
            {alerts.length > 0 && (
              <span style={{
                position: "absolute",
                top: -4,
                right: -4,
                minWidth: 18,
                height: 18,
                padding: "0 4px",
                borderRadius: 9,
                background: outCount > 0 ? "#CC2020" : "#d97706",
                color: "#fff",
                fontSize: 10,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}>
                {alerts.length}
              </span>
            )}
          </button>

          {open && (
            <>
              <div
                onClick={() => setOpen(false)}
                style={{ position: "fixed", inset: 0, zIndex: 40 }}
              />
              <div style={{
                position: "absolute",
                top: 46,
                right: 16,
                width: 330,
                maxHeight: 420,
                overflowY: "auto",
                background: "#ffffff",
                border: "1px solid #ddd6c8",
                borderRadius: 10,
                boxShadow: "0 12px 32px rgba(0,0,0,0.14)",
                zIndex: 41,
              }}>
                <div style={{
                  padding: "12px 16px",
                  borderBottom: "1px solid #eee",
                  fontSize: 11,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#6b675e",
                  fontWeight: 700,
                }}>
                  Stock alerts · {alerts.length}
                </div>
                {alerts.length === 0 ? (
                  <div style={{ padding: 20, fontSize: 13, color: "#6b675e" }}>
                    All stock levels are fine.
                  </div>
                ) : (
                  alerts.slice(0, 30).map((a) => (
                    <div key={a.id} style={{
                      padding: "10px 16px",
                      borderBottom: "1px solid #f2f2f2",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "center",
                    }}>
                      <div style={{ fontSize: 13, color: "#2b2b28" }}>{a.name}</div>
                      <div style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        padding: "3px 8px",
                        borderRadius: 4,
                        whiteSpace: "nowrap",
                        background: a.out ? "rgba(204,32,32,0.08)" : "rgba(217,119,6,0.08)",
                        color: a.out ? "#CC2020" : "#d97706",
                      }}>
                        {a.out ? "OUT" : `LOW · ${a.quantity}`}
                      </div>
                    </div>
                  ))
                )}
                <Link
                  href="/products"
                  onClick={() => setOpen(false)}
                  style={{
                    display: "block",
                    padding: "12px 16px",
                    textAlign: "center",
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#CC2020",
                    textDecoration: "none",
                  }}
                >
                  Open products
                </Link>
              </div>
            </>
          )}
        </div>
        <main style={{
          flex: 1,
          minWidth: 0,
          overflowY: "auto",
          background: "#f5f5f5",
        }}>
          {children}
        </main>
      </div>
    </div>
  );
}
