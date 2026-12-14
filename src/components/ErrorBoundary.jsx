import { Component } from 'react';
import ErrorFallback from './ErrorFallback';

/**
 * Catches rendering errors so one broken page shows a friendly message
 * instead of a blank screen. Resets when the route changes (`resetKey`).
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, resetKey: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    // A real deployment would report this to an error-tracking service.
    console.error(error, info.componentStack);
  }

  render() {
    return this.state.error ? <ErrorFallback /> : this.props.children;
  }
}

export default ErrorBoundary;
