import { useEffect, useId, useRef } from 'react';

import { Avatar } from '../../shared/Avatar';
import type { DirectoryUser } from '../directory/api/types';

interface UserDetailDialogProps {
  user: DirectoryUser;
  open: boolean;
  onClose: () => void;
}

export function UserDetailDialog({
  user,
  open,
  onClose,
}: UserDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const name = `${user.firstName} ${user.lastName}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      closeRef.current?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="detail-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          event.preventDefault();
          closeRef.current?.focus();
        }
      }}
    >
      <div className="detail-dialog__panel">
        <div className="detail-dialog__header">
          <div>
            <p className="eyebrow">User details</p>
            <h2 id={titleId}>{name}</h2>
          </div>
          <button
            ref={closeRef}
            className="detail-dialog__close"
            type="button"
            aria-label="Close details"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="detail-dialog__identity">
          <Avatar src={user.avatar} name={name} identityKey={user.id} />
          <dl className="detail-dialog__facts">
            <div>
              <dt>User ID</dt>
              <dd>{user.id}</dd>
            </div>
            <div>
              <dt>First name</dt>
              <dd>{user.firstName}</dd>
            </div>
            <div>
              <dt>Last name</dt>
              <dd>{user.lastName}</dd>
            </div>
            <div>
              <dt>Age</dt>
              <dd>{user.age} years old</dd>
            </div>
            <div>
              <dt>Nationality</dt>
              <dd>{user.nationality}</dd>
            </div>
          </dl>
        </div>

        <section aria-labelledby={`${titleId}-hobbies`}>
          <h3 id={`${titleId}-hobbies`}>Hobbies</h3>
          {user.hobbies.length > 0 ? (
            <ul className="detail-dialog__hobbies">
              {user.hobbies.map((hobby, index) => (
                <li className="hobby-tag" key={`${hobby}-${index}`}>
                  {hobby}
                </li>
              ))}
            </ul>
          ) : (
            <p>No hobbies listed.</p>
          )}
        </section>
      </div>
    </dialog>
  );
}
