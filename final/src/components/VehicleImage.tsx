import { useState } from 'react';
import { Bike, Car } from 'lucide-react';
import type { VehicleCategory } from '../types';

interface VehicleImageProps {
  src?: string;
  alt: string;
  category: VehicleCategory;
  className?: string;
}

export function VehicleImage({ src, alt, category, className = '' }: VehicleImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        {category === 'car' ? (
          <Car className="w-10 h-10 stroke-[1.5]" />
        ) : (
          <Bike className="w-10 h-10 stroke-[1.5]" />
        )}
        <span className="mt-2 text-xs font-medium text-slate-500 px-3 text-center truncate max-w-full">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-100 ${className}`}
    />
  );
}
