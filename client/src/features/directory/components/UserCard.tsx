import { Avatar } from '../../../shared/Avatar';
import type { DirectoryUser } from '../api/types';

export function UserCard({ user }: { user: DirectoryUser }) {
  const name = `${user.firstName} ${user.lastName}`;
  const visibleHobbies = user.hobbies.slice(0, 2);
  const remainingHobbies = user.hobbies.length - visibleHobbies.length;

  return (
    <article className="user-card" data-testid={`user-card-${user.id}`}>
      <div className="user-card__layout">
        <Avatar src={user.avatar} name={name} identityKey={user.id} />
        <div className="user-card__content">
          <h2>{name}</h2>
          <p className="user-card__facts">
            {user.nationality} · {user.age} years old
          </p>
          {user.hobbies.length > 0 ? (
            <div className="hobby-list" aria-label="Hobbies">
              {visibleHobbies.map((hobby) => (
                <span className="hobby-tag" key={hobby}>
                  {hobby}
                </span>
              ))}
              {remainingHobbies > 0 ? (
                <span
                  className="hobby-tag hobby-tag--remaining"
                  aria-label={`${remainingHobbies} more hobbies`}
                >
                  +{remainingHobbies}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
