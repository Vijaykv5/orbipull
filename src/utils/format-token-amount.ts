const wholeTokenFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
  useGrouping: true,
});

type FormattedTokenAmount = {
  accessibilityLabel: string;
  display: string;
};

export function formatWholeTokenAmount(value: number | null | undefined): FormattedTokenAmount {
  if (value == null || !Number.isFinite(value)) {
    return { accessibilityLabel: 'no prize data', display: '--' };
  }

  const normalized = Object.is(value, -0) ? 0 : value;
  const display = wholeTokenFormatter.format(normalized);

  return {
    accessibilityLabel: `${display} SKR`,
    display,
  };
}
