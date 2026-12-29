"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { ReactNode, useEffect, useRef } from "react";
import { useShopping } from "../shopping-provider";
// shadcn-style Sheet composition backed by Radix Dialog; behavior stays in the primitive.
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  trigger,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  trigger?: ReactNode;
  children: ReactNode;
}) {
  const { registerOverlay } = useShopping();
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    registerOverlay(1);
    return () => registerOverlay(-1);
  }, [open, registerOverlay]);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content
          className="sheet-content"
          onCloseAutoFocus={(e) => {
            if (document.querySelector('[role="dialog"][data-state="open"]')) {
              e.preventDefault();
              return;
            }
            if (!trigger && previousFocus.current?.isConnected) {
              e.preventDefault();
              previousFocus.current.focus();
            }
          }}
        >
          <div className="sheet-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="sheet-close" aria-label="Close panel">
              ×
            </Dialog.Close>
          </div>
          <Dialog.Description className="muted">
            {description}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
