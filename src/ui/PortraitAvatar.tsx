import { useState } from 'react';
import type { JSX } from 'react';
import type { Character } from '../campaign/characters';
import { Portrait } from './Portrait';
import { portraitSources } from './portraitSources';

interface PortraitAvatarProps {
  character: Character;
  size?: number;
  dimmed?: boolean;
  speaking?: boolean;
  className?: string;
}

export function PortraitAvatar({
  character,
  size = 96,
  dimmed = false,
  speaking = false,
  className = '',
}: PortraitAvatarProps): JSX.Element {
  const sources = portraitSources(character.id);
  const [failedSource, setFailedSource] = useState<{ id: Character['id']; next: number }>();
  const source = failedSource?.id === character.id ? failedSource.next : 0;
  const hasImage = source < sources.length;

  return (
    <figure
      className={`portrait-avatar is-${character.faction} ${dimmed ? 'is-dimmed' : ''} ${speaking ? 'is-speaking' : ''} ${className}`.trim()}
      style={{ width: size, height: size }}
      data-character={character.id}
    >
      <span className="portrait-avatar-frame" aria-hidden="true" />
      {hasImage ? (
        <img
          key={character.id}
          className="portrait-avatar-image"
          src={sources[source]}
          alt={`Retrato de ${character.name}`}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => {
            setFailedSource({ id: character.id, next: source + 1 });
          }}
        />
      ) : (
        <span className="portrait-avatar-fallback">
          <Portrait character={character} size={size} />
        </span>
      )}
      <span className="portrait-avatar-vignette" aria-hidden="true" />
    </figure>
  );
}
