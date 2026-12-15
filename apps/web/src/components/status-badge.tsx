import { COMPANY_STATUS_LABELS, type CompanyStatus } from "@job-hunt/shared";

const COLORS: Record<CompanyStatus, string> = {
  entry: "bg-canvas text-ink",
  document: "bg-canvas text-ink",
  aptitude: "bg-canvas text-ink",
  interview: "bg-brand-soft text-brand",
  offer: "bg-ok-soft text-ok",
  declined: "bg-line text-muted",
  rejected: "bg-line text-muted",
};

/** 選考状況のラベル */
export function StatusBadge({ status }: { status: CompanyStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${COLORS[status]}`}
    >
      {COMPANY_STATUS_LABELS[status]}
    </span>
  );
}
