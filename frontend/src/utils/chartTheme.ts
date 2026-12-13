/**
 * Centralized Light/Dark chart colour tokens for Recharts visualizations.
 * Ensures accessible contrast (>= 3:1) and semantic consistency across all charts.
 */
export function getChartPalette(resolvedTheme: 'light' | 'dark') {
  const isDark = resolvedTheme === 'dark';
  return {
    grid: isDark ? '#26364C' : '#E9EDF2',
    axisText: isDark ? '#C0CBD9' : '#526176',
    tooltipBg: isDark ? '#1D2C43' : '#FFFFFF',
    tooltipBorder: isDark ? '#304158' : '#DFE5EC',
    tooltipText: isDark ? '#F1F5F9' : '#17243A',
    // Semantic series colours
    allocated: isDark ? '#42C99A' : '#087F5B',
    supply: isDark ? '#4CCB8A' : '#168653',
    demand: isDark ? '#80A9D6' : '#315B88',
    unmet: isDark ? '#FF7379' : '#C43D43',
    warning: isDark ? '#F2B84B' : '#A96808',
    info: isDark ? '#78B5F0' : '#2563A6',
  };
}
