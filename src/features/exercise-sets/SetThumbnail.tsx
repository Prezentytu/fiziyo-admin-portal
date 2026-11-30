'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Dumbbell } from 'lucide-react';
import { getExerciseCardPreview } from '@/features/exercises/utils/exerciseCardPreview';

interface ExerciseMapping {
  exercise?: {
    thumbnailUrl?: string;
    imageUrl?: string;
    images?: string[];
    videoUrl?: string;
  };
}

interface SetThumbnailProps {
  exerciseMappings?: ExerciseMapping[];
  size?: 'sm' | 'md';
  className?: string;
}

function SetThumbnailCell({ src, iconSize }: Readonly<{ src: string | undefined; iconSize: string }>) {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  const showImage = Boolean(src) && !errored;

  return (
    <div className="relative overflow-hidden">
      {showImage ? (
        <Image src={src as string} alt="" fill className="object-cover" sizes="48px" onError={() => setErrored(true)} />
      ) : (
        <div className="h-full w-full bg-surface flex items-center justify-center">
          <Dumbbell className={`${iconSize} text-muted-foreground/40`} />
        </div>
      )}
    </div>
  );
}

export function SetThumbnail({ exerciseMappings, size = 'sm', className = '' }: Readonly<SetThumbnailProps>) {
  const images = exerciseMappings
    ?.slice(0, 4)
    // Bez zdjęcia klatka z filmu YouTube (ćwiczenia z samym filmem).
    .map((m) => (m.exercise ? getExerciseCardPreview(m.exercise).imageUrl : undefined))
    .filter(Boolean) as string[];

  const gridSize = size === 'sm' ? 'h-11 w-11' : 'h-16 w-16';
  const iconSize = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';

  if (!images || images.length === 0) {
    return (
      <div
        className={`${gridSize} flex items-center justify-center rounded-xl bg-gradient-to-br from-secondary/80 to-status-success-muted shadow-sm ${className}`}
      >
        <Dumbbell className="h-5 w-5 text-white" />
      </div>
    );
  }

  return (
    <div
      className={`${gridSize} grid grid-cols-2 gap-px rounded-xl overflow-hidden bg-surface-light shrink-0 ${className}`}
    >
      {[0, 1, 2, 3].map((i) => (
        <SetThumbnailCell key={i} src={images[i]} iconSize={iconSize} />
      ))}
    </div>
  );
}
