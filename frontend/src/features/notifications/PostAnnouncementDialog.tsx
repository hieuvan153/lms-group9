import React, { useEffect, useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { usePostAnnouncement } from './api';

interface PostAnnouncementDialogProps {
  open: boolean;
  classId: string;
  onClose: () => void;
}

const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 5000;

export const PostAnnouncementDialog: React.FC<PostAnnouncementDialogProps> = ({
  open,
  classId,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const postAnnouncement = usePostAnnouncement(classId);

  useEffect(() => {
    if (open) {
      setErrorMessage(null);
    }
  }, [open]);

  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const canSubmit =
    !postAnnouncement.isPending && trimmedTitle.length > 0 && trimmedBody.length > 0;

  const handleClose = () => {
    if (postAnnouncement.isPending) {
      return;
    }
    setTitle('');
    setBody('');
    setErrorMessage(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    setErrorMessage(null);
    try {
      await postAnnouncement.mutateAsync({
        title: trimmedTitle,
        body: trimmedBody,
      });
      setTitle('');
      setBody('');
      onClose();
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Unable to post announcement.'));
    }
  };

  return (
    <Dialog
      open={open}
      title="Post announcement"
      onClose={handleClose}
      width={540}
      isPending={postAnnouncement.isPending}
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <ErrorBanner message={errorMessage} />

        <FormField
          label="Title"
          hint={`${title.length} / ${MAX_TITLE_LENGTH}`}
        >
          <input
            type="text"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement headline"
            className="w-full"
          />
        </FormField>

        <FormField
          label="Message"
          hint={`${body.length.toLocaleString('en-US')} / 5,000`}
        >
          <textarea
            rows={5}
            value={body}
            maxLength={MAX_BODY_LENGTH}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the message for all active students in this class."
            className="w-full"
          />
        </FormField>

        <DialogActions
          onCancel={handleClose}
          cancelLabel="Cancel"
          submitLabel={postAnnouncement.isPending ? 'Posting…' : 'Post'}
          submitDisabled={!canSubmit}
        />
      </form>
    </Dialog>
  );
};
