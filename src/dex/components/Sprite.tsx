import { use, useState } from 'react';
import { loadMeta, spriteUrl } from '../../data/client';
import styles from '../dex.module.css';

interface SpriteProps {
  /** The record's `Image` file name. */
  image: string;
  /** Empty for decorative sprites (the name is next to it). */
  alt?: string;
  size: number;
  className?: string;
}

/** A Book sprite on a circle; a plain circle if the image can't load. */
export function Sprite({ image, alt = '', size, className = '' }: SpriteProps) {
  const { datasetSha } = use(loadMeta());
  const [failedImage, setFailedImage] = useState<string | null>(null);
  if (failedImage === image) {
    return (
      <span
        className={`${styles.spriteMissing} ${className}`}
        style={{ width: size, height: size }}
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
      />
    );
  }
  return (
    <img
      className={`${styles.sprite} ${className}`}
      src={spriteUrl(datasetSha, image)}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailedImage(image)}
    />
  );
}
