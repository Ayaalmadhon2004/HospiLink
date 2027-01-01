import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { FormModal } from '../Form';
import { inviteUserFields, type InviteUserFormValues } from '../../configs/inviteUserFields';
import { inviteUser, USERS_KEY } from '../../services/userService';

export const InviteUserModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const handleSubmit = async (values: InviteUserFormValues) => {
    await inviteUser(values);
    await queryClient.invalidateQueries({ queryKey: USERS_KEY });
  };

  return (
    <FormModal<InviteUserFormValues>
      isOpen={isOpen}
      onClose={onClose}
      title={t('users.invite.title')}
      titleIsComplete
      subtitle={t('users.invite.subtitle')}
      fields={inviteUserFields}
      onSubmit={handleSubmit}
      submitLabel={t('users.invite.submit')}
      submittingLabel={t('common.saving')}
    />
  );
};
