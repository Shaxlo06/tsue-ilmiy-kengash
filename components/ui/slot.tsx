import { cloneElement, isValidElement } from "react";
import { cn } from "@/lib/utils";

/** Minimal Slot: props'ni yagona child elementga o'tkazadi (asChild uchun). */
export function Slot({ children, className, ...props }: React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }) {
  if (!isValidElement<{ className?: string }>(children)) return null;
  return cloneElement(children, { ...props, className: cn(className, children.props.className) } as Record<string, unknown>);
}
