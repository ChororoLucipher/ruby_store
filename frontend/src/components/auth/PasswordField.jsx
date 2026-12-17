import { useState } from 'react';
import { EyeIcon, EyeOffIcon, LockIcon } from '../ui/icons.jsx';
import TextField from './TextField.jsx';

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      icon={LockIcon}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="rounded-lg p-2 text-cocoa hover:bg-ruby-50 hover:text-ruby-700 focus-visible:ring-2 focus-visible:ring-ruby-600/40 focus-visible:outline-none"
        >
          {visible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      }
      {...props}
    />
  );
}
