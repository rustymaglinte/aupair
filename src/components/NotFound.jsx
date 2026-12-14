import { Link } from 'react-router';
import styles from './NotFound.module.css';

const NotFound = () => {
    return (
        <div className={`page container ${styles.notFound}`}>
            <h1>Page not found</h1>
            <p className={styles.text}>The page you are looking for does not exist or has moved.</p>
            <Link to="/" className={styles.button}>Back to Home</Link>
        </div>
    )
}

export default NotFound;
