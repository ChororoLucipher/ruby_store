import { AlertIcon, CheckCircleIcon } from './icons.jsx';

const STYLES = {
  error: { box: 'border-red-200 bg-red-50 text-red-800', Icon: AlertIcon, role: 'alert' },
  success: {
    box: 'border-green-200 bg-green-50 text-green-800',
    Icon: CheckCircleIcon,
    role: 'status',
  },
};

export default function Alert({ type = 'error', children }) {
  const { box, Icon, role } = STYLES[type];
  return (
    <div
      role={role}
      className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${box}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
