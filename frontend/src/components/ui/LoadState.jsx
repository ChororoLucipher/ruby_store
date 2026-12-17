import Alert from './Alert.jsx';
import Button from './Button.jsx';

// Loading / error block for a data fetch. While loading it shows the given
// skeleton (screen readers hear "Loading <what>…"); on error, the message and
// a retry button. Renders nothing when ready.
export default function LoadState({ status, error, what, onRetry, skeleton }) {
  if (status === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">Loading {what}…</span>
        <div aria-hidden="true">{skeleton}</div>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="space-y-3 py-4">
        <Alert>
          Couldn't load {what}: {error.message}
        </Alert>
        <Button variant="outline" fullWidth={false} onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  return null;
}
