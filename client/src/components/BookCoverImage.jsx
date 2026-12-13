import { useEffect, useState } from 'react';
import { getBookCoverUrl } from '../utils/formatters';
import BookCoverPlaceholder from './BookCoverPlaceholder';

export default function BookCoverImage({
  coverImage,
  title,
  language,
  mini = false,
  className = 'w-full h-full object-cover',
}) {
  const coverUrl = getBookCoverUrl(coverImage);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [coverUrl]);

  if (!coverUrl || failed) {
    return <BookCoverPlaceholder title={title} language={language} mini={mini} />;
  }

  return (
    <img
      src={coverUrl}
      alt={title}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
