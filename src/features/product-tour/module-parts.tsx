import { STATUS_CHIP, STATUS_LABEL, type ModuleStatus } from "./data";

export function StatusChip({ status }: { status: ModuleStatus }) {
  return <span className={`chip ${STATUS_CHIP[status]}`}>{STATUS_LABEL[status]}</span>;
}
