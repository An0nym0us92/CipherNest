import { Check, Copy, Link2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AnimatedDialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateShareLink } from "@/features/sharing/share-link-queries";
import { ApiError } from "@/lib/api";
import { buildShareLinkUrl } from "@/lib/crypto/share-link";
import type { SecretPayload } from "@/types/api";

interface ShareLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  category: string;
  payload: SecretPayload;
}

export function ShareLinkDialog({
  open,
  onOpenChange,
  title,
  category,
  payload,
}: ShareLinkDialogProps) {
  const [expiresInHours, setExpiresInHours] = useState("24");
  const [created, setCreated] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const createLink = useCreateShareLink();

  function reset() {
    setCreated(null);
    setCopied(false);
    setExpiresInHours("24");
  }

  function handleCreate() {
    createLink.mutate(
      { title, category, payload, expiresInHours: Number(expiresInHours) },
      {
        onSuccess: ({ shareLink, key }) =>
          setCreated({ url: buildShareLinkUrl(shareLink.id, key), expiresAt: shareLink.expiresAt }),
        onError: (error) =>
          toast.error("Could not create the share link", {
            description: error instanceof ApiError ? error.message : undefined,
          }),
      },
    );
  }

  async function handleCopy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.url);
      setCopied(true);
      toast.success("Link copied");
    } catch {
      toast.error("Your browser blocked clipboard access");
    }
  }

  return (
    <AnimatedDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent
        title={`One-time link for “${title}”`}
        description="The item is encrypted in your browser with a random key. The key stays in the link fragment and never reaches the server."
        footer={
          created ? (
            <Button
              onClick={() => {
                onOpenChange(false);
                reset();
              }}
            >
              Done
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button loading={createLink.isPending} onClick={handleCreate}>
                <Link2 />
                Create one-time link
              </Button>
            </>
          )
        }
      >
        {created ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="share-link-url">Share this link</Label>
              <div className="flex gap-2">
                <Input
                  id="share-link-url"
                  readOnly
                  value={created.url}
                  onFocus={(event) => event.target.select()}
                />
                <Button type="button" variant="secondary" onClick={() => void handleCopy()}>
                  {copied ? <Check /> : <Copy />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
            <p className="rounded-[var(--radius-control)] border border-warning/40 bg-warning-soft px-3 py-2.5 text-xs leading-5 text-fg">
              This link opens the item once and then stops working. It expires{" "}
              {new Date(created.expiresAt).toLocaleString()}. File attachments are not included.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="share-link-expiry">Link expires</Label>
              <Select value={expiresInHours} onValueChange={setExpiresInHours}>
                <SelectTrigger id="share-link-expiry">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">After 1 hour</SelectItem>
                  <SelectItem value="24">After 24 hours</SelectItem>
                  <SelectItem value="168">After 7 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs leading-5 text-fg-subtle">
              Anyone with the full link can read the decrypted item once. Send it through a channel
              you trust.
            </p>
          </div>
        )}
      </DialogContent>
    </AnimatedDialog>
  );
}
