import React, { useState } from 'react';
import Cookies from 'js-cookie';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { logLeadWhatsapp } from '../api/services';
import { apiMessage, DeskDialog } from './CrmDeskDialog';
import { crmCanWrite } from './crmAccess';
import type { CrmLeadRow } from './crmLeadRows';
import { greeting, sender, WHATSAPP_MESSAGES, whatsappLink, type WhatsAppMessage } from './whatsappMessages';

type Lead = Pick<CrmLeadRow, 'id' | 'name' | 'phone' | 'linkedProject' | 'viewOnly'>;

const WhatsAppDialog: React.FC<{ lead: Lead; onClose: () => void }> = ({ lead, onClose }) => {
  const queryClient = useQueryClient();
  const parts = { hi: greeting(lead.name), from: sender(Cookies.get('user_name')), project: lead.linkedProject };
  const [message, setMessage] = useState<WhatsAppMessage>('first_hello');
  const [text, setText] = useState(() => WHATSAPP_MESSAGES[0].text(parts));
  const [opened, setOpened] = useState(false);
  const chosen = WHATSAPP_MESSAGES.find((m) => m.value === message)!;
  const link = whatsappLink(lead.phone, text);
  const save = useMutation({
    mutationFn: () => logLeadWhatsapp(lead.id, { message, text: text.trim() || undefined }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads', 'activities', lead.id] });
      void queryClient.invalidateQueries({ queryKey: ['crm-my-day', 'me'] });
      onClose();
    },
  });

  // The CRM cannot see WhatsApp, so only the person can say whether it went.
  if (opened) {
    return (
      <DeskDialog
        title="Did you send it?"
        sub={`Yes adds it to the timeline of ${lead.name}. It does not count as a call.`}
        onClose={onClose}
        busy={save.isPending}
      >
        <div className="crm-dialog__body">
          {text.trim() ? <p className="crm-wa__sent">{text.trim()}</p> : null}
          {save.isError ? (
            <p className="crm-dialog__err" role="alert">
              {apiMessage(save.error, 'Could not save it. Try again.')}
            </p>
          ) : null}
          <footer className="crm-dialog__foot">
            <a className="crm-btn crm-btn--ghost crm-wa__again" href={link} target="_blank" rel="noreferrer">
              Open again
            </a>
            <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose} disabled={save.isPending}>
              Not sent
            </button>
            <button type="button" className="crm-btn" onClick={() => save.mutate()} disabled={save.isPending} autoFocus>
              {save.isPending ? 'Saving…' : 'Yes, sent'}
            </button>
          </footer>
        </div>
      </DeskDialog>
    );
  }

  return (
    <DeskDialog title={`WhatsApp ${lead.name}`} sub={`${lead.phone}. Opens in your own WhatsApp.`} onClose={onClose}>
      <div className="crm-dialog__body">
        <div className="crm-call-outcomes" role="radiogroup" aria-label="Message">
          {WHATSAPP_MESSAGES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={message === m.value}
              className={`crm-call-outcome${message === m.value ? ' is-on' : ''}`}
              onClick={() => {
                setMessage(m.value);
                setText(m.text(parts));
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
        {message === 'blank' ? (
          <p className="crm-dialog__note crm-wa__hint">The chat opens empty. Write your message in WhatsApp.</p>
        ) : (
          <label className="crm-form__field crm-wa__text">
            <span>Message</span>
            <textarea rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        {chosen.hint ? <p className="crm-dialog__note crm-wa__hint">{chosen.hint}</p> : null}
        <footer className="crm-dialog__foot">
          <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <a className="crm-btn" href={link} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>
            <WhatsAppIcon fontSize="small" aria-hidden="true" />
            Open WhatsApp
          </a>
        </footer>
      </div>
    </DeskDialog>
  );
};

/** The WhatsApp button on My Day, the lead list and the lead page. View-only people get the plain chat. */
const CrmWhatsAppButton: React.FC<{ lead: Lead; className: string }> = ({ lead, className }) => {
  const [open, setOpen] = useState(false);
  const label = (
    <>
      <WhatsAppIcon fontSize="small" aria-hidden="true" />
      WhatsApp
    </>
  );
  if (lead.viewOnly || !crmCanWrite('leads')) {
    return (
      <a className={className} href={whatsappLink(lead.phone)} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? <WhatsAppDialog lead={lead} onClose={() => setOpen(false)} /> : null}
    </>
  );
};

export default CrmWhatsAppButton;
