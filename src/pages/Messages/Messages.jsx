import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faFlag, faBan, faTriangleExclamation, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Button, Skeleton, useToast } from '../../ui';
import { getConversation, getConversations, sendMessage } from '../../api/messages';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { conversationRisks, detectRisks } from '../../features/messages/safetyCheck';
import { cx } from '../../ui/cx';
import { formatTimestampDate } from '../../utils/currency';
import { useSession } from '../../features/session/sessionContext';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import styles from './Messages.module.css';

const MAX_LENGTH = 2000;
const profilePath = (person) => (person.id ? `/${person.role === 'aupair' ? 'au-pairs' : 'families'}/${person.id}` : null);
const avatarName = (name) => name.replace(/^The /, '').replace(/\(.*\)/, '').trim();

const ConversationList = ({ conversations, error, onRetry, activeId }) => {
  const { t } = useTranslation('account');
  if (error) return <LoadError onRetry={onRetry} />;
  if (!conversations) return <Skeleton shape="rect" height="10rem" />;
  if (conversations.length === 0) return <p className={styles.muted}>{t('messages.empty')}</p>;
  return (
    <ul className={styles.list}>
      {conversations.map((c) => {
        const last = c.messages[c.messages.length - 1];
        return (
          <li key={c.id}>
            <Link
              to={`/messages/${c.id}`}
              className={cx(styles.item, c.id === activeId && styles.active)}
              aria-current={c.id === activeId ? 'page' : undefined}
            >
              <Avatar name={avatarName(c.with.name)} />
              <span className={styles.itemText}>
                <strong>{c.with.name}</strong>
                <span className={styles.preview} lang="en">{last?.from === 'me' ? `${t('messages.you')}: ` : ''}{last?.text}</span>
              </span>
              {c.unread > 0 && <span className={styles.unread}>{c.unread}<span className="visually-hidden"> {t('messages.unreadBadge', { count: c.unread })}</span></span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

const Thread = ({ id, onChange }) => {
  const { t, i18n } = useTranslation(['account', 'common']);
  const lang = i18n.resolvedLanguage;
  const toast = useToast();
  const { user } = useSession();
  const [sentCount, setSentCount] = useState(0);
  const { data: convo, error, reload } = useApi((signal) => getConversation(id, { signal }), [id, sentCount]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // State updates too late to stop a second Enter, and requestSubmit ignores a disabled button.
  const sending = useRef(false);
  const endRef = useRef(null);
  const loaded = Boolean(convo);

  // Opening marks it read, so the list's unread counts are out of date.
  useEffect(() => { if (loaded) onChange(); }, [loaded, onChange]);
  useEffect(() => { if (convo?.messages.length) endRef.current?.scrollIntoView({ block: 'end' }); }, [convo?.messages.length]);

  if (error?.status === 404) return <p className={styles.muted}>{t('common:notFound.text')}</p>;
  if (error && !convo) return <LoadError onRetry={reload} />;
  if (!convo) return <Skeleton shape="rect" height="16rem" />;

  const risks = conversationRisks(convo.messages);
  const draftRisks = detectRisks(draft).filter((r) => r !== 'offPlatform');
  const path = profilePath(convo.with);
  const comingSoon = () => toast({ title: t('messages.actions.comingSoon') });

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (sending.current || !text || text.length > MAX_LENGTH) return;
    sending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await sendMessage(id, text, { userId: user.id });
      // Keep anything typed while it was sending.
      setDraft((current) => (current === draft ? '' : current));
      setSentCount((n) => n + 1);
      onChange();
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <section className={styles.thread} aria-labelledby="thread-heading">
      <header className={styles.threadHead}>
        <Link to="/messages" className={styles.back}><FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> {t('messages.back')}</Link>
        <Avatar name={avatarName(convo.with.name)} />
        <div className={styles.threadTitle}>
          <h2 id="thread-heading">{convo.with.name}</h2>
          {path ? <Link to={path}>{t('messages.viewProfile')}</Link> : <span className={styles.muted}>{t('messages.unknownSender')}</span>}
        </div>
        {convo.isSample && <Badge>{t('messages.sample')}</Badge>}
        <div className={styles.threadActions}>
          <Button variant="ghost" size="sm" onClick={comingSoon}><FontAwesomeIcon icon={faFlag} aria-hidden="true" /> {t('messages.actions.report')}</Button>
          <Button variant="ghost" size="sm" onClick={comingSoon}><FontAwesomeIcon icon={faBan} aria-hidden="true" /> {t('messages.actions.block')}</Button>
        </div>
      </header>

      {risks.length > 0 && (
        <div className={styles.safety} role="alert">
          <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
          <div>
            <p className={styles.safetyTitle}>{t('messages.safety.title')}</p>
            <ul>{risks.map((r) => <li key={r}>{t(`messages.safety.${r}`)}</li>)}</ul>
            <Link to="/safety">{t('messages.safety.learn')}</Link>
          </div>
        </div>
      )}

      <ol className={styles.messages}>
        {convo.messages.map((m) => (
          <li key={m.id} className={cx(styles.message, m.from === 'me' ? styles.mine : styles.theirs)}>
            <span className="visually-hidden">{m.from === 'me' ? t('messages.you') : convo.with.name}: </span>
            <p lang="en">{m.text}</p>
            <time dateTime={m.at}>{formatTimestampDate(m.at, lang)}</time>
          </li>
        ))}
      </ol>
      <div ref={endRef} />

      <form className={styles.composer} onSubmit={handleSend}>
        {draftRisks.length > 0 && <p className={styles.composeWarning} role="status">{t('messages.safety.composing')}</p>}
        {failed && <p className={styles.composeWarning} role="alert">{t('messages.composer.failed')}</p>}
        {error && <LoadError onRetry={reload} />}
        {draft.length > MAX_LENGTH && <p className={styles.composeWarning} role="status">{t('messages.composer.tooLong', { max: MAX_LENGTH })}</p>}
        <div className={styles.composeRow}>
          <label htmlFor="message-draft" className="visually-hidden">{t('messages.composer.label')}</label>
          <textarea
            id="message-draft" rows={2} value={draft} placeholder={t('messages.composer.placeholder')}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }}
          />
          <Button type="submit" loading={busy} disabled={!draft.trim() || draft.length > MAX_LENGTH}>
            <FontAwesomeIcon icon={faPaperPlane} aria-hidden="true" /> {t('messages.composer.send')}
          </Button>
        </div>
      </form>
    </section>
  );
};

const Messages = () => {
  const { id } = useParams();
  const { t } = useTranslation('account');
  usePageMeta(t('messages.title'));
  // Bumped after opening or sending, so unread counts and ordering refresh.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const { data: conversations, error, reload } = useApi((signal) => getConversations({ signal }), [id, version]);

  return (
    <>
      <PageHeader eyebrow={t('messages.eyebrow')} title={t('messages.heading')} intro={t('messages.intro')} />
      <div className={`container ${styles.page}`}>
        <div className={cx(styles.layout, id && styles.hasThread)}>
          <nav className={styles.sidebar} aria-label={t('messages.listLabel')}>
            <ConversationList conversations={conversations} error={error} onRetry={reload} activeId={id} />
          </nav>
          <div className={styles.main}>
            {id ? <Thread key={id} id={id} onChange={refresh} /> : <p className={styles.choose}>{t('messages.choose')}</p>}
          </div>
        </div>
      </div>
    </>
  );
};

export default Messages;
