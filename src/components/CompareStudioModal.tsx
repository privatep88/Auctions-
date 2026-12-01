import React from 'react';
import { Scale, Trash2, X } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { calculateFeeBreakdown, formatAED, formatNumber, selectApplicableFeeRule } from '../shared/money';
import { LOT_STATUS_LABELS, t } from '../shared/i18n';
import { VehicleImage } from './VehicleImage';

export const CompareStudioModal: React.FC = () => {
  const {
    lang,
    compareOpen,
    setCompareOpen,
    compareLotIds,
    toggleCompareLot,
    clearCompare,
    lots,
    feeRules,
    setSelectedLotId,
  } = useAuction();

  if (!compareOpen) return null;

  const selectedLots = compareLotIds
    .map((id) => lots.find((l) => l.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17243A]/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-[#DCE4EC] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#20599E]" />
            <h2 className="text-lg font-bold text-[#17243A]">{t(lang, 'compareStudio')}</h2>
          </div>
          <div className="flex items-center gap-3">
            {selectedLots.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="text-xs font-semibold text-[#982C37] hover:underline inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'clearCompare')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompareOpen(false)}
              className="p-1.5 text-[#5A6B82] hover:text-[#17243A]"
              aria-label={t(lang, 'close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-6">
          {selectedLots.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#5A6B82]">
              {lang === 'ar'
                ? 'اختر مركبتين أو أكثر من المعرض لمقارنة المواصفات والتكلفة التقديرية جنباً إلى جنب.'
                : 'Select 2 to 4 vehicles from the showcase to compare specifications and estimated total cost side by side.'}
            </div>
          ) : (
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#DCE4EC]">
                  <th className="py-3 px-3 text-start text-[#5A6B82] font-semibold w-44">
                    {lang === 'ar' ? 'معيار المقارنة' : 'Comparison Metric'}
                  </th>
                  {selectedLots.map((lot) => (
                    <th key={lot.id} className="py-3 px-3 text-start align-top min-w-[200px]">
                      <div className="aspect-[16/10] rounded-lg overflow-hidden mb-2 border border-[#DCE4EC]">
                        <VehicleImage src={lot.vehicle.media[0]?.url || ''} alt={lot.vehicle.model} />
                      </div>
                      <div className="font-bold text-[#17243A]">
                        {lot.vehicle.year} {lot.vehicle.make} {lot.vehicle.model}
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] font-numeric text-[#5A6B82]">{lot.vehicle.lotNumber}</span>
                        <button
                          type="button"
                          onClick={() => toggleCompareLot(lot.id)}
                          className="text-[11px] text-[#982C37] hover:underline"
                        >
                          {lang === 'ar' ? 'إزالة' : 'Remove'}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{t(lang, 'currentBid')}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3 font-numeric font-bold text-[#20599E]">
                      {formatAED(l.currentBidFils)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{t(lang, 'estimatedLandedTotal')}</td>
                  {selectedLots.map((l) => {
                    const rule = selectApplicableFeeRule(feeRules, l.vehicle.categorySlug, l.auctionType);
                    const total = calculateFeeBreakdown(l.nextMinimumBidFils, rule, false).buyerTotalFils;
                    return (
                      <td key={l.id} className="py-3 px-3 font-numeric font-semibold text-[#17243A]">
                        {formatAED(total, true)}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{lang === 'ar' ? 'الحالة' : 'Status'}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3 font-medium">
                      {LOT_STATUS_LABELS[l.status][lang]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{t(lang, 'odometer')}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3 font-numeric">
                      {formatNumber(l.vehicle.odometerKm)} {t(lang, 'km')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{t(lang, 'condition')}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3 font-semibold">
                      {lang === 'ar' ? `الدرجة ${l.vehicle.inspection.overallGrade}` : `Grade ${l.vehicle.inspection.overallGrade}`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{t(lang, 'location')}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3">{l.vehicle.emirate[lang]}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[#5A6B82]">{lang === 'ar' ? 'المزاد' : 'Auction'}</td>
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3 font-numeric text-xs">{l.auctionCode}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3" />
                  {selectedLots.map((l) => (
                    <td key={l.id} className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCompareOpen(false);
                          setSelectedLotId(l.id);
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg"
                      >
                        {t(lang, 'viewDetails')}
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
