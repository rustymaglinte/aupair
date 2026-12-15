import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faQuoteLeft } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Card } from '../../ui';
import styles from './Stories.module.css';

/** A story teaser: quote, author and where they are. `countryName` is already translated. */
const StoryCard = ({ story, countryName, headingLevel = 2 }) => {
  const { t } = useTranslation('browse');
  const Heading = `h${headingLevel}`;
  const where = t(story.role === 'aupair' ? 'stories.auPairIn' : 'stories.familyIn', { country: countryName });

  return (
    <Card as="article" className={styles.card}>
      <FontAwesomeIcon icon={faQuoteLeft} className={styles.quoteIcon} aria-hidden="true" />
      <Heading className={styles.title}>
        <Link to={`/stories/${story.id}`} className={styles.titleLink} lang={story.lang}>{story.title}</Link>
      </Heading>
      <p className={styles.excerpt} lang={story.lang}>{story.excerpt}</p>
      <div className={styles.author}>
        <Avatar name={story.author.replace(/^The /, '')} />
        <span className={styles.authorText}>
          <strong>{story.author}</strong>
          <span>{story.from ? `${t('stories.fromPlace', { place: story.from })} · ` : ''}{where}</span>
        </span>
        {story.isSample !== false && <Badge>{t('profile:sample')}</Badge>}
      </div>
    </Card>
  );
};

export default StoryCard;
