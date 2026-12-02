import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      counter.current += 1;
      const id = counter.current;
      setToasts((list) => [...list.slice(-2), { id, text, tone }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3200);
    },
    [dismiss],
  );

  return { toasts, notify, dismiss };
}

export function Toaster({ toasts }: { toasts: ToastMessage[] }) {
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 sm:bottom-8">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: ToastMessage }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const Icon = toast.tone === 'success' ? CircleCheck : toast.tone === 'error' ? TriangleAlert : Info;
  const iconColor = toast.tone === 'success' ? 'text-emerald-400' : toast.tone === 'error' ? 'text-rose-400' : 'text-indigo-400';
  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={`flex max-w-[90vw] items-center gap-2 rounded-xl border border-slate-700/70 bg-[#1A1F2C]/95 px-3.5 py-2 text-sm text-slate-200 shadow-xl shadow-black/40 backdrop-blur transition-all duration-300 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
      }`}
    >
      <Icon size={15} className={`shrink-0 ${iconColor}`} />
      {toast.text}
    </div>
  );
}
