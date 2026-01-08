import { OTT_PLATFORMS } from '@/lib/utils/constants';
import type { OttPlatformKey } from '@/types';
import { cn } from '@/lib/utils/cn';

interface PlatformBadgeProps {
  platform: OttPlatformKey;
  availableSince?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function PlatformBadge({ platform, availableSince, size = 'md' }: PlatformBadgeProps) {
  const config = OTT_PLATFORMS[platform];
  if (!config) return null;

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-lg font-semibold text-white shadow-md transition-transform hover:scale-105',
          sizeClasses[size]
        )}
        style={{ backgroundColor: config.color }}
      >
        <span className="capitalize">{config.name}</span>
      </div>
      {availableSince && (
        <span className="text-xs text-slate-500 mt-1">
          Available since {new Date(availableSince).toLocaleDateString('en-IN', {
            month: 'short',
            year: 'numeric',
          })}
        </span>
      )}
    </div>
  );
}
