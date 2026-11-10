import { Link2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthLayout } from "@/features/auth/auth-layout";
import { categoryMeta } from "@/features/vault/categories";
import { SecretFields } from "@/features/vault/secret-fields";
import { ApiError, api } from "@/lib/api";
import { decryptShareLink, readShareLinkKey } from "@/lib/crypto/share-link";
import type { SecretCategory, SecretPayload, ShareLinkClaimResponse } from "@/types/api";

type ViewState =
  | { status: "loading" }
  | {
      status: "ready";
      title: string;
      category: SecretCategory;
      payload: SecretPayload;
    }
  | { status: "error"; message: string };

/**
 * Public recipient page for a one-time encrypted share link. The server hands
 * over the ciphertext once; the key lives only in the URL fragment and the
 * payload is decrypted here, in the recipient's browser.
 */
export default function ShareLinkPage() {
  const { id } = useParams<{ id: string }>();
  const claimed = useRef(false);
  const [state, setState] = useState<ViewState>({ status: "loading" });

  useEffect(() => {
    if (!id || claimed.current) return;
    claimed.current = true;

    const key = readShareLinkKey(window.location.hash);
    if (!key) {
      setState({
        status: "error",
        message: "This link is missing its decryption key. Open the full link again.",
      });
      return;
    }

    void (async () => {
      try {
        const { link } = await api.get<ShareLinkClaimResponse>(
          `/share-links/${encodeURIComponent(id)}`,
        );
        const payload = await decryptShareLink<SecretPayload>(link, key);
        setState({ status: "ready", title: link.title, category: link.category, payload });
      } catch (error) {
        setState({
          status: "error",
          message: error instanceof ApiError ? error.message : "This link could not be opened.",
        });
      }
    })();
  }, [id]);

  return (
    <AuthLayout
      title="One-time share"
      description="Encrypted in the sender's browser. The decryption key lives only in this link and never reached the server."
    >
      {state.status === "loading" ? (
        <p className="text-[13px] text-fg-muted">Opening the link…</p>
      ) : null}

      {state.status === "error" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-[var(--radius-control)] border border-danger/40 bg-danger-soft px-3 py-3 text-[13px] text-fg">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger" />
            <p>{state.message}</p>
          </div>
          <Link to="/" className="text-[13px] font-medium text-primary hover:underline">
            Go to CipherNest
          </Link>
        </div>
      ) : null}

      {state.status === "ready" ? (
        <div className="flex flex-col gap-4">
          {(() => {
            const meta = categoryMeta(state.category);
            return (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2.5">
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border ${meta.accent}`}
                    >
                      <meta.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{state.title}</span>
                    <Badge variant="warning" size="sm">
                      Opened once
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SecretFields category={state.category} payload={state.payload} />
                </CardContent>
              </Card>
            );
          })()}
          <p className="flex items-start gap-2 text-xs leading-5 text-fg-subtle">
            <Link2 className="mt-0.5 size-3.5 shrink-0" />
            This link is used up and will not open again. Copy what you need before closing this
            page.
          </p>
        </div>
      ) : null}
    </AuthLayout>
  );
}
