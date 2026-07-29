export const PRESET_TAG_COLORS = [
  { name: 'blue', red: 59, green: 130, blue: 246 },
  { name: 'green', red: 16, green: 185, blue: 129 },
  { name: 'red', red: 239, green: 68, blue: 68 },
  { name: 'amber', red: 245, green: 158, blue: 11 },
  { name: 'purple', red: 168, green: 85, blue: 247 },
  { name: 'teal', red: 20, green: 184, blue: 166 },
  { name: 'coral', red: 251, green: 113, blue: 133 },
  { name: 'gray', red: 107, green: 114, blue: 128 },
];

export function tagRgba(color, alphaOverride) {
  if (!color) return 'rgba(107,114,128,1)';
  const a = alphaOverride ?? (color.alpha ?? 255) / 255;
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${a})`;
}

export default function TagChip({ tag, size = 'sm', onClick, selected }) {
  const bg = tagRgba(tag.backgroundColor, 0.18);
  const border = tagRgba(tag.backgroundColor, 0.5);
  const dot = tagRgba(tag.backgroundColor, 1);
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      onClick={onClick}
      style={{ backgroundColor: bg, borderColor: border }}
      className={`inline-flex items-center gap-1 rounded-full border font-medium text-gray-800 dark:text-slate-100 ${sizeClass} ${
        onClick ? 'cursor-pointer' : ''
      } ${selected ? 'ring-2 ring-offset-1 ring-offset-transparent' : ''}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dot }} />
      {tag.name}
    </span>
  );
}
