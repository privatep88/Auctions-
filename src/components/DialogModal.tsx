import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { t } from '../shared/i18n';

export const DialogModal: React.FC = () => {
  const { dialog, setDialog, lang } = useAuction();
  if (!dialog) return null;

  const iconMap = {
    success: <CheckCircle2 className="w-6 h-6 text-[#15803D]" />,
    error: <XCircle className="w-6 h-6 text-[#982C37]" />,
    warning: <AlertTriangle className="w-6 h-6 text-[#B45309]" />,
    confirm: <HelpCircle className="w-6 h-6 text-[#20599E]" />,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17243A]/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#DCE4EC] rounded-xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="h-1 w-full saaed-ribbon-gradient" />
        <div className="p-6">
          <div className="flex items-start gap-3">
            <div className="shrink-0 mt-0.5">{iconMap[dialog.kind]}</div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-[#17243A]">{dialog.title}</h3>
              <p className="text-sm text-[#5A6B82] mt-1.5 leading-relaxed">{dialog.message}</p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            {dialog.kind === 'confirm' && (
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="px-4 py-2 text-xs font-semibold text-[#334660] bg-[#F5F7FA] hover:bg-[#DCE4EC]/60 border border-[#DCE4EC] rounded-lg"
              >
                {t(lang, 'cancel')}
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const cb = dialog.onConfirm;
                setDialog(null);
                if (cb) await cb();
              }}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg ${
                dialog.kind === 'error'
                  ? 'bg-[#982C37] hover:bg-[#7D222B]'
                  : 'bg-[#20599E] hover:bg-[#194882]'
              }`}
            >
              {dialog.kind === 'confirm' ? t(lang, 'confirm') : t(lang, 'close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
