import { useState } from 'react';

interface AvatarProps {
  src: string;
  name: string;
  identityKey: string | number;
}

export function Avatar({ src, name, identityKey }: AvatarProps) {
  return (
    <AvatarImage
      key={`${identityKey}\u0000${src}\u0000${name}`}
      src={src}
      name={name}
      identityKey={identityKey}
    />
  );
}

function AvatarImage({ src, name }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  if (failed) {
    return (
      <span className="avatar avatar--fallback" role="img" aria-label={name}>
        {initials || '?'}
      </span>
    );
  }

  return (
    <img
      className="avatar"
      src={src}
      alt={name}
      width={80}
      height={80}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
