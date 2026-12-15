import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faFlag, faBan, faTriangleExclamation, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Button, Field, Modal, Select, Skeleton, Textarea, useToast } from '../../ui';
import { getConversation, getConversations, sendMessage } from '../../api/messages';
import { blockConversation, reportConversation, unblockConversation } from '../../api/safety';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { detectRisks } from '@aupair/shared/safetyCheck';
import { cx } from '../../ui/cx';
import { formatTimestampDate } from '@aupair/shared/currency';
import { useSession } from '../../features/session/sessionContext';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import styles from './Messages.module.css';

const MAX_LENGTH = 2000;
const REASONS = ['money', 'documents', 'offPlatform', 'harassment', 'fake', 'other'];
const profilePath = (person) => (person.id ? `/${person.role === 'aupair' ? 'au-pairs' : 'families'}/${person.id}` : null);
const avatarName = (name) => name.replace(/^The /, '').replace(/\(.*\)/, '').trim();

/** The other member's name, or "Former member" once their account is deleted. */
const useNameOf = () => {
  const { t } = useTranslation('account');
  return (person) => person.name ?? t('messages.formerMember');
};

// Member text is in whatever language they wrote: never marked as English.
const MessageText = ({ message }) => {
  const { t } = useTranslation('account');
  return message.erased ? <p className={styles.muted}>{t('messages.erased')}</p> : <p>{message.text}</p>;
};

const ConversationList = ({ conversations, error, onRetry, activeId }) => {
  const { t } = useTranslation('account');
  const nameOf = useNameOf();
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
              <Avatar name={avatarName(nameOf(c.with))} />
              <span className={styles.itemText}>
                <strong>{nameOf(c.with)}</strong>
                <span className={styles.preview}>
                  {last?.from === 'me' ? `${t('messages.you')}: ` : ''}{last?.erased ? t('messages.erased') : last?.text}
                </span>
              </span>
              {c.unread > 0 && <span className={styles.unread}>{c.unread}<span className="visually-hidden"> {t('messages.unreadBadge', { count: c.unread })}</span></span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

/** Report, then offer to block: reporting alone doesn't block. */
const ReportDialog = ({ open, onOpenChange, name, onReport, onOfferBlock }) => {
  const { t } = useTranslation('account');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const close = (next) => {
    if (!next) {
      setReason('');
      setDetails('');
      setError(null);
      setSent(false);
    }
    onOpenChange(next);
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!reason) return setError('messages.report.needReason');
    setBusy(true);
    try {
      await onReport({ reason, details: details.trim() || undefined });
      setSent(true);
    } catch {
      setError('messages.report.failed');
    }
    setBusy(false);
    return undefined;
  };

  return (
    <Modal open={open} onOpenChange={close} title={t('messages.report.title', { name })} description={sent ? undefined : t('messages.report.text')} closeLabel={t('messages.report.cancel')}>
      {sent ? (
        <div className={styles.dialogBody}>
          <p role="status">{t('messages.report.sent')}</p>
          <p>{t('messages.report.offerBlock')}</p>
          <div className={styles.dialogActions}>
            <Button variant="secondary" onClick={() => close(false)}>{t('messages.report.cancel')}</Button>
            <Button variant="danger" onClick={() => { close(false); onOfferBlock(); }}>{t('messages.actions.block')}</Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className={styles.dialogBody}>
          <Field label={t('messages.report.reason')} error={error === 'messages.report.needReason' ? t(error) : undefined}>
            <Select value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }}>
              <option value="">{t('messages.report.chooseReason')}</option>
              {REASONS.map((r) => <option key={r} value={r}>{t(`messages.report.reasons.${r}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('messages.report.details')}>
            <Textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </Field>
          {error === 'messages.report.failed' && <p className={styles.composeWarning} role="alert">{t(error)}</p>}
          <div className={styles.dialogActions}>
            <Button variant="secondary" onClick={() => close(false)}>{t('messages.report.cancel')}</Button>
            <Button type="submit" loading={busy}>{t('messages.report.submit')}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

const Thread = ({ id, onChange }) => {
  const { t, i18n } = useTranslation(['account', 'common']);
  const lang = i18n.resolvedLanguage;
  const toast = useToast();
  const nameOf = useNameOf();
  const { user } = useSession();
  const [sentCount, setSentCount] = useState(0);
  const { data: convo, error, reload } = useApi((signal) => getConversation(id, { userId: user.id, signal }), [id, sentCount]);
  const [older, setOlder] = useState({ messages: [], cursor: undefined, loading: false });
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [acting, setActing] = useState(false);
  // One id per message, made when it is first sent and kept for a retry: the server keeps one.
  const clientId = useRef(null);
  // State updates too late to stop a second Enter, and requestSubmit ignores a disabled button.
  const sending = useRef(false);
  const endRef = useRef(null);
  // Prepending older messages mustn't move what is on screen.
  const keepScroll = useRef(null);
  const loaded = Boolean(convo);

  // Opening marks it read, so the list's unread counts are out of date.
  useEffect(() => { if (loaded) onChange(); }, [loaded, onChange]);
  useEffect(() => { if (convo?.messages.length) endRef.current?.scrollIntoView({ block: 'end' }); }, [convo?.messages.length]);
  useLayoutEffect(() => {
    if (keepScroll.current == null) return;
    window.scrollBy(0, document.documentElement.scrollHeight - keepScroll.current);
    keepScroll.current = null;
  }, [older.messages.length]);

  if (error?.status === 404) return <p className={styles.muted}>{t('common:notFound.text')}</p>;
  if (error && !convo) return <LoadError onRetry={reload} />;
  if (!convo) return <Skeleton shape="rect" height="16rem" />;

  const name = nameOf(convo.with);
  const shown = new Set(convo.messages.map((m) => m.id));
  const messages = [...older.messages.filter((m) => !shown.has(m.id)), ...convo.messages];
  const cursor = older.cursor === undefined ? convo.olderCursor : older.cursor;
  // The server's flags, on every message the other member sent, not just those loaded.
  const risks = convo.risks ?? [];
  const draftRisks = detectRisks(draft).filter((r) => r !== 'offPlatform');
  const path = profilePath(convo.with);

  const loadOlder = async () => {
    setOlder((o) => ({ ...o, loading: true }));
    try {
      const page = await getConversation(id, { userId: user.id, before: cursor });
      keepScroll.current = document.documentElement.scrollHeight;
      setOlder((o) => ({ messages: [...page.messages, ...o.messages], cursor: page.olderCursor ?? null, loading: false }));
    } catch {
      setOlder((o) => ({ ...o, loading: false }));
      toast({ title: t('messages.block.failed'), tone: 'danger' });
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (sending.current || !text || text.length > MAX_LENGTH) return;
    sending.current = true;
    setBusy(true);
    setFailed(false);
    clientId.current ??= crypto.randomUUID();
    try {
      await sendMessage(id, text, { userId: user.id, clientId: clientId.current });
      clientId.current = null;
      // Keep anything typed while it was sending.
      setDraft((current) => (current === draft ? '' : current));
      setSentCount((n) => n + 1);
      onChange();
    } catch (sendError) {
      setFailed(true);
      // Blocked or no longer possible: reload to show why there is no composer.
      if (sendError?.status === 403) reload();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const setBlock = async (blocked) => {
    setActing(true);
    try {
      await (blocked ? blockConversation : unblockConversation)(id, { userId: user.id });
      toast({ title: t(blocked ? 'messages.block.done' : 'messages.block.undone'), tone: 'success' });
      setDialog(null);
      reload();
      onChange();
    } catch {
      toast({ title: t('messages.block.failed'), tone: 'danger' });
    }
    setActing(false);
  };

  return (
    <section className={styles.thread} aria-labelledby="thread-heading">
      <header className={styles.threadHead}>
        <Link to="/messages" className={styles.back}><FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> {t('messages.back')}</Link>
        <Avatar name={avatarName(name)} />
        <div className={styles.threadTitle}>
          <h2 id="thread-heading">{name}</h2>
          {path ? <Link to={path}>{t('messages.viewProfile')}</Link> : <span className={styles.muted}>{t('messages.unknownSender')}</span>}
        </div>
        {convo.with.name && (
          <div className={styles.threadActions}>
            <Button variant="ghost" size="sm" onClick={() => setDialog('report')}><FontAwesomeIcon icon={faFlag} aria-hidden="true" /> {t('messages.actions.report')}</Button>
            <Button variant="ghost" size="sm" onClick={() => setDialog(convo.blockedByMe ? 'unblock' : 'block')}>
              <FontAwesomeIcon icon={faBan} aria-hidden="true" /> {t(convo.blockedByMe ? 'messages.actions.unblock' : 'messages.actions.block')}
            </Button>
          </div>
        )}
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

      {cursor && (
        <Button variant="ghost" size="sm" className={styles.older} loading={older.loading} onClick={loadOlder}>{t('messages.loadOlder')}</Button>
      )}
      <ol className={styles.messages}>
        {messages.map((m) => (
          <li key={m.id} className={cx(styles.message, m.from === 'me' ? styles.mine : styles.theirs)}>
            <span className="visually-hidden">{m.from === 'me' ? t('messages.you') : name}: </span>
            <MessageText message={m} />
            <time dateTime={m.at}>{formatTimestampDate(m.at, lang)}</time>
          </li>
        ))}
      </ol>
      <div ref={endRef} />

      {convo.canSend ? (
        <form className={styles.composer} onSubmit={handleSend}>
          {draftRisks.length > 0 && <p className={styles.composeWarning} role="status">{t('messages.safety.composing')}</p>}
          {failed && <p className={styles.composeWarning} role="alert">{t('messages.composer.failed')}</p>}
          {error && <LoadError onRetry={reload} />}
          {draft.length > MAX_LENGTH && <p className={styles.composeWarning} role="status">{t('messages.composer.tooLong', { max: MAX_LENGTH })}</p>}
          <div className={styles.composeRow}>
            <label htmlFor="message-draft" className="visually-hidden">{t('messages.composer.label')}</label>
            <textarea
              id="message-draft" rows={2} value={draft} placeholder={t('messages.composer.placeholder')}
              // An edited message is a new message: it gets a new id when sent.
              onChange={(e) => { setDraft(e.target.value); clientId.current = null; }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }}
            />
            <Button type="submit" loading={busy} disabled={!draft.trim() || draft.length > MAX_LENGTH}>
              <FontAwesomeIcon icon={faPaperPlane} aria-hidden="true" /> {t('messages.composer.send')}
            </Button>
          </div>
        </form>
      ) : (
        <p className={styles.cannotSend}>{t('messages.cannotSend')}</p>
      )}

      <ReportDialog
        open={dialog === 'report'}
        onOpenChange={(open) => setDialog(open ? 'report' : null)}
        name={name}
        onReport={(report) => reportConversation(id, report, { userId: user.id })}
        onOfferBlock={() => setDialog(convo.blockedByMe ? null : 'block')}
      />
      <Modal
        open={dialog === 'block' || dialog === 'unblock'}
        onOpenChange={(open) => { if (!open) setDialog(null); }}
        title={t(dialog === 'unblock' ? 'messages.block.unblockTitle' : 'messages.block.title', { name })}
        description={t(dialog === 'unblock' ? 'messages.block.unblockText' : 'messages.block.text')}
        closeLabel={t('messages.report.cancel')}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>{t('messages.report.cancel')}</Button>
            <Button variant={dialog === 'unblock' ? 'primary' : 'danger'} loading={acting} onClick={() => setBlock(dialog === 'block')}>
              {t(dialog === 'unblock' ? 'messages.block.unblockConfirm' : 'messages.block.confirm')}
            </Button>
          </>
        )}
      />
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
  const { data: conversations, error, reload } = useApi((signal) => getConversations({}, { signal }), [id, version]);

  return (
    <>
      <PageHeader eyebrow={t('messages.eyebrow')} title={t('messages.heading')} intro={t('messages.intro')} />
      <div className={`container ${styles.page}`}>
        <div className={cx(styles.layout, id && styles.hasThread)}>
          <nav className={styles.sidebar} aria-label={t('messages.listLabel')}>
            <ConversationList conversations={conversations?.items} error={error} onRetry={reload} activeId={id} />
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
