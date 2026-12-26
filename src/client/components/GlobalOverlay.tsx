import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clientStore, useAutopilotStore } from '../store.ts';
import { CreateTaskModal } from './CreateTaskModal.tsx';
import { CompassIcon, SendIcon, XIcon } from './Icons.tsx';

export function GlobalOverlay() {
  const quickOpen = useAutopilotStore((s) => s.quickCaptureOpen);
  const createOpen = useAutopilotStore((s) => s.createModalOpen);
  const undoToast = useAutopilotStore((s) => s.undoToast);

  const [quickText, setQuickText] = useState('');
  const [sending, setSending] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        clientStore.setQuickCaptureOpen(!clientStore.getSnapshot().quickCaptureOpen);
        return;
      }
      if (e.key === 'Escape') {
        const st = clientStore.getSnapshot();
        if (st.quickCaptureOpen) {
          clientStore.setQuickCaptureOpen(false);
        } else if (st.createModalOpen) {
          clientStore.setCreateModalOpen(false);
        } else if (st.selectedScheduleId) {
          clientStore.openScheduleDrawer(null);
        } else if (st.selectedTaskId) {
          clientStore.openTaskDrawer(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!quickOpen) return;
    setQuickText('');
    setQuickError(null);
    const timer = window.setTimeout(() => quickInputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [quickOpen]);

  const submitQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickText.trim();
    if (!text || sending) return;
    setSending(true);
    setQuickError(null);
    try {
      await clientStore.sendMasterMessage(text);
      clientStore.setQuickCaptureOpen(false);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  if (!quickOpen && !createOpen && !undoToast) {
    return null;
  }

  const overlay = (
    <>
      {quickOpen && (
        <div
          className="ap-modal-backdrop"
          data-autopilot-quick-capture=""
          onClick={(e) => {
            if (e.target === e.currentTarget) clientStore.setQuickCaptureOpen(false);
          }}
        >
          <form className="ap-modal ap-quick-modal" onSubmit={(e) => void submitQuick(e)}>
            <div className="ap-modal-head">
              <div className="ap-modal-title">
                <CompassIcon size={15} />
                <span>随口一丢给总管</span>
                <kbd className="ap-kbd">Alt+K</kbd>
              </div>
              <button
                type="button"
                className="ap-icon-btn"
                aria-label="关闭"
                onClick={() => clientStore.setQuickCaptureOpen(false)}
              >
                <XIcon size={14} />
              </button>
            </div>
            <div className="ap-quick-row">
              <input
                ref={quickInputRef}
                className="ap-input"
                style={{ flex: 1 }}
                placeholder="输入想法、待办或口头指定模型/工作区，回车直达总管…"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
              />
              <button
                type="submit"
                className="ap-btn ap-btn-primary"
                disabled={sending || !quickText.trim()}
              >
                <SendIcon size={13} />
                <span>{sending ? '投递中…' : '发送'}</span>
              </button>
            </div>
            {quickError && <div className="ap-card-error-text">{quickError}</div>}
          </form>
        </div>
      )}

      {createOpen && <CreateTaskModal />}

      {undoToast && (
        <div className="ap-toast" role="status" data-autopilot-undo-toast="">
          <span>{undoToast.message}</span>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-primary"
            disabled={undoToast.busy}
            onClick={() => void clientStore.triggerUndo()}
          >
            {undoToast.busy ? '撤销中…' : '撤销'}
          </button>
          <button
            type="button"
            className="ap-icon-btn"
            aria-label="关闭提示"
            onClick={() => clientStore.dismissUndoToast()}
          >
            <XIcon size={13} />
          </button>
        </div>
      )}
    </>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(overlay, document.body);
  }
  return overlay;
}
