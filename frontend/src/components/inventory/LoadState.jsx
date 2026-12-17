import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';

// Loading / error block shared by the Inventory tabs. Renders nothing when ready.
export default function LoadState({ status, error, what, onRetry }) {
  if (status === 'loading') {
    return (
      <p role="status" className="py-12 text-center text-gray-600">
        Loading {what}…
      </p>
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
