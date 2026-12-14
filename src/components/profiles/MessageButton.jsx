import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faComment } from '@fortawesome/free-solid-svg-icons';
import { Button, Modal, ModalClose } from '../../ui';

/** "Message" opens a dialog explaining messaging arrives with accounts. */
const MessageButton = ({ name, registerRole }) => {
  const { t } = useTranslation('browse');
  return (
    <Modal
      trigger={(
        <Button fullWidth>
          <FontAwesomeIcon icon={faComment} aria-hidden="true" /> {t('profile.message')}
        </Button>
      )}
      title={t('messageModal.title')}
      description={t('messageModal.text', { name })}
      closeLabel={t('messageModal.close')}
      footer={(
        <>
          <ModalClose asChild><Button variant="ghost">{t('messageModal.close')}</Button></ModalClose>
          <Button as={Link} to={`/register?role=${registerRole}`}>{t('messageModal.register')}</Button>
        </>
      )}
    />
  );
};

export default MessageButton;
