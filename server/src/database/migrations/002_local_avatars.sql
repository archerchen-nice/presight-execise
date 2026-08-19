UPDATE users
SET avatar_url = '/avatars/avatar-' || (((id * 37 + 11) % 5) + 1) || '.jpg'
WHERE avatar_url = 'https://example.com/avatars/' || id || '.png';
