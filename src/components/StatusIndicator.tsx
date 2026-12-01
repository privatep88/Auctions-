import React from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Gavel,
  Hourglass,
  Radio,
  XCircle,
} from 'lucide-react';
import type { Language, LotStatus } from '../shared/types';
import { LOT_STATUS_LABELS } from '../shared/i18n';

/**
 * Accessible status indicator — never relies on hue alone; always pairs semantic icon + explicit bilingual text.
 */
export const LotStatusIndicator: React.FC<{
  status: LotStatus;
  lang: Language;
  inverted?: boolean;
}> = ({ status, lang, inverted = false }) => {
  const label = LOT_STATUS_LABELS[status][lang];

  const styleMap: Record<LotStatus, { text: string; invertedText: string; icon: React.ReactNode }> = {
    live: {
      text: 'text-[#20599E]',
      invertedText: 'text-white',
      icon: <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    ending_soon: {
      text: 'text-[#982C37]',
      invertedText: 'text-[#FFD6D9]',
      icon: <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    starting_soon: {
      text: 'text-[#168DC2]',
      invertedText: 'text-[#BEE8FA]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    pending_approval: {
      text: 'text-[#B45309]',
      invertedText: 'text-[#FDE68A]',
      icon: <Hourglass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    sold: {
      text: 'text-[#15803D]',
      invertedText: 'text-[#BBF7D0]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    unsold: {
      text: 'text-[#5A6B82]',
      invertedText: 'text-slate-300',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    ended: {
      text: 'text-[#42458A]',
      invertedText: 'text-slate-200',
      icon: <Gavel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
  };

  const cfg = styleMap[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
        inverted ? cfg.invertedText : cfg.text
      }`}
    >
      {cfg.icon}
      <span>{label}</span>
    </span>
  );
};
