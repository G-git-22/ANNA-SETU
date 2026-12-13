import React from 'react';

interface StatusBadgeProps {
  status: string;
}

const STYLES: Record<string, string> = {
  active:
    'bg-[#E5F5EE] text-[#168653] ring-[#168653]/25 dark:bg-[#183D35] dark:text-[#4CCB8A] dark:ring-[#4CCB8A]/30',
  surplus:
    'bg-[#E5F5EE] text-[#168653] ring-[#168653]/25 dark:bg-[#183D35] dark:text-[#4CCB8A] dark:ring-[#4CCB8A]/30',
  received:
    'bg-[#E5F5EE] text-[#168653] ring-[#168653]/25 dark:bg-[#183D35] dark:text-[#4CCB8A] dark:ring-[#4CCB8A]/30',
  approved:
    'bg-[#EBF3FC] text-[#2563A6] ring-[#2563A6]/25 dark:bg-[#162B45] dark:text-[#78B5F0] dark:ring-[#78B5F0]/30',
  proposed:
    'bg-[#FEF6E6] text-[#A96808] ring-[#A96808]/25 dark:bg-[#382913] dark:text-[#F2B84B] dark:ring-[#F2B84B]/30',
  moderate:
    'bg-[#FEF6E6] text-[#A96808] ring-[#A96808]/25 dark:bg-[#382913] dark:text-[#F2B84B] dark:ring-[#F2B84B]/30',
  rejected:
    'bg-[#FDF0F0] text-[#C43D43] ring-[#C43D43]/25 dark:bg-[#3B1B22] dark:text-[#FF7379] dark:ring-[#FF7379]/30',
  failed:
    'bg-[#FDF0F0] text-[#C43D43] ring-[#C43D43]/25 dark:bg-[#3B1B22] dark:text-[#FF7379] dark:ring-[#FF7379]/30',
  cancelled:
    'bg-[#F1F5F9] text-[#526176] ring-[#526176]/20 dark:bg-[#1D2C43] dark:text-[#C0CBD9] dark:ring-[#304158]',
  stable:
    'bg-[#E5F5EE] text-[#168653] ring-[#168653]/25 dark:bg-[#183D35] dark:text-[#4CCB8A] dark:ring-[#4CCB8A]/30',
  verified:
    'bg-[#E5F5EE] text-[#168653] ring-[#168653]/25 dark:bg-[#183D35] dark:text-[#4CCB8A] dark:ring-[#4CCB8A]/30',
  dispatched:
    'bg-[#EBF3FC] text-[#2563A6] ring-[#2563A6]/25 dark:bg-[#162B45] dark:text-[#78B5F0] dark:ring-[#78B5F0]/30',
  critical:
    'bg-[#FDF0F0] text-[#C43D43] ring-[#C43D43]/25 dark:bg-[#3B1B22] dark:text-[#FF7379] dark:ring-[#FF7379]/30',
  high:
    'bg-[#FDF0F0] text-[#C43D43] ring-[#C43D43]/25 dark:bg-[#3B1B22] dark:text-[#FF7379] dark:ring-[#FF7379]/30',
  medium:
    'bg-[#FEF6E6] text-[#A96808] ring-[#A96808]/25 dark:bg-[#382913] dark:text-[#F2B84B] dark:ring-[#F2B84B]/30',
  pending:
    'bg-[#FEF6E6] text-[#A96808] ring-[#A96808]/25 dark:bg-[#382913] dark:text-[#F2B84B] dark:ring-[#F2B84B]/30',
  standby:
    'bg-[#F1F5F9] text-[#526176] ring-[#526176]/20 dark:bg-[#1D2C43] dark:text-[#C0CBD9] dark:ring-[#304158]',
  standard:
    'bg-[#F1F5F9] text-[#526176] ring-[#526176]/20 dark:bg-[#1D2C43] dark:text-[#C0CBD9] dark:ring-[#304158]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const key = status.toLowerCase();
  const cls =
    STYLES[key] ??
    'bg-[#F1F5F9] text-[#526176] ring-[#526176]/20 dark:bg-[#1D2C43] dark:text-[#C0CBD9] dark:ring-[#304158]';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${cls}`}
    >
      {status}
    </span>
  );
};
