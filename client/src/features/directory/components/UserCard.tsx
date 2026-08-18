import { Avatar } from '../../../shared/Avatar';
import type { DirectoryUser } from '../api/types';

interface UserCardProps {
  user: DirectoryUser;
}

export function UserCard({ user }: UserCardProps) {
  const name = `${user.firstName} ${user.lastName}`;
  const visibleHobbies = user.hobbies.slice(0, 2);
  const remainingHobbies = user.hobbies.length - visibleHobbies.length;

  return (
    <article className="user-card" data-testid={`user-card-${user.id}`}>
      <Avatar src={user.avatar} name={name} />
      <div className="user-card__content">
        <h2>{name}</h2>
        <dl className="user-card__facts">
          <div>
            <dt>Nationality</dt>
            <dd>{user.nationality}</dd>
          </div>
          <div>
            <dt>Age</dt>
            <dd>{user.age} years old</dd>
          </div>
        </dl>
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
    </article>
  );
}
