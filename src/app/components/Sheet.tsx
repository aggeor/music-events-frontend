import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";

type Props = {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
};

export default function Sheet({
  title,
  open,
  onOpenChange,
  children,
  className = "",
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  const drag = useRef<{
    id: number;
    y: number;
    start: number;
    distance: number;
  } | null>(null);
  useEffect(() => {
    const el = ref.current!;
    if (open) {
      el.showModal();
      setMounted(true);
      el.style.transform = "";
      el.classList.remove("leaving");
      return;
    }
    if (!el.open) return;
    el.style.transform = "";
    el.classList.add("leaving");
    const timer = setTimeout(
      () => {
        el.close();
        setMounted(false);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200,
    );
    return () => clearTimeout(timer);
  }, [open]);
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary || !open) return;
    const target = e.target as HTMLElement;
    if (
      !target.closest(".sheet-grip") &&
      (target.closest("button,a,summary,.showtimes") ||
        ref.current!.querySelector(".sheet-scroll")!.scrollTop > 0)
    )
      return;
    drag.current = {
      id: e.pointerId,
      y: e.clientY,
      start: e.timeStamp,
      distance: 0,
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const distance = e.clientY - d.y;
    if (!d.distance && distance < 5) return;
    e.currentTarget.setPointerCapture(d.id);
    d.distance = Math.max(0, distance);
    ref.current!.classList.add("dragging");
    ref.current!.style.transform = "translateY(" + d.distance + "px)";
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const el = ref.current!;
    el.classList.remove("dragging");
    const speed = d.distance / Math.max(1, e.timeStamp - d.start);
    if (
      e.type === "pointerup" &&
      (d.distance > Math.min(140, el.offsetHeight * 0.26) ||
        (d.distance > 45 && speed > 0.65))
    )
      onOpenChange(false);
    else el.style.transform = "";
  }
  return (
    <dialog
      ref={ref}
      className={"sheet " + className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) onOpenChange(false);
      }}
    >
      <div
        className="sheet-body"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-scroll">{mounted && children}</div>
      </div>
    </dialog>
  );
}
