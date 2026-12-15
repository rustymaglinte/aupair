import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faComment } from '@fortawesome/free-solid-svg-icons';
import { Button, Modal, ModalClose, useToast } from '../../ui';
import { startConversation } from '../../api/messages';
import { useSession } from '../../features/session/sessionContext';

/**
 * Signed in: opens the conversation with this member, starting one if needed.
 * Signed out: asks people to sign in or sign up, then brings them back here.
 * `role` is the member's role; `isOwn` comes from the server: no button on your own profile.
 */
const MessageButton = ({ id, role, name, isOwn }) => {
  const { t } = useTranslation('browse');
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);

  const label = <><FontAwesomeIcon icon={faComment} aria-hidden="true" /> {t('profile.message')}</>;

  if (loading) return <Button fullWidth disabled>{label}</Button>;
  if (user && isOwn) return null;

  if (user) {
    const open = async () => {
      if (starting.current) return;
      starting.current = true;
      setBusy(true);
      try {
        const conversation = await startConversation({ id, role }, { userId: user.id });
        navigate(`/messages/${conversation.id}`);
      } catch {
        toast({ title: t('profile.messageError'), tone: 'danger' });
      } finally {
        starting.current = false;
        setBusy(false);
      }
    };
    return <Button fullWidth loading={busy} onClick={open}>{label}</Button>;
  }

  const next = encodeURIComponent(`${pathname}${search}`);
  const registerRole = role === 'family' ? 'aupair' : 'family';

  return (
    <Modal
      trigger={<Button fullWidth>{label}</Button>}
      title={t('messageModal.title')}
      description={t('messageModal.text', { name })}
      closeLabel={t('messageModal.close')}
      footer={(
        <>
          <ModalClose asChild><Button variant="ghost">{t('messageModal.close')}</Button></ModalClose>
          <Button as={Link} to={`/login?next=${next}`} variant="secondary">{t('messageModal.signIn')}</Button>
          <Button as={Link} to={`/register?role=${registerRole}&next=${next}`}>{t('messageModal.register')}</Button>
        </>
      )}
    />
  );
};

export default MessageButton;
